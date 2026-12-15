package proxy

import (
	"context"
	"errors"
	"net/http"
	"sync"
	"time"

	"app/internal/entities"
)

// The directory pages need thousands of small GETs (per market: state, APY, tokens, price).
// Even when every one is a cache hit, a browser limited to six HTTP/1.1 connections spends tens of
// seconds on round trips. A batch answers many cached GETs in one round trip instead.
const (
	// BatchMaxItems caps one batch, so a single request cannot queue unbounded upstream work.
	BatchMaxItems = 500
	// batchParallel bounds how many items of one batch are resolved at the same time.
	batchParallel = 32
	// batchDeadline bounds the whole batch. Items still waiting on the upstream then answer
	// 504 and the client fetches them on its own.
	batchDeadline = 20 * time.Second
)

// HandleBatch serves several GET requests. Only cacheable requests are accepted: per-user and
// live data must keep going through the regular endpoint. Each item is answered like Handle would
// (cache first, collapsed upstream miss otherwise), so a batch never bypasses the upstream limiter.
func (s *Service) HandleBatch(ctx context.Context, reqs []entities.Request) []entities.BatchItem {
	out := make([]entities.BatchItem, len(reqs))
	ctx, cancel := context.WithTimeout(ctx, batchDeadline)
	defer cancel()

	sem := make(chan struct{}, batchParallel)
	var wg sync.WaitGroup
	for i, req := range reqs {
		if req.Method != http.MethodGet || !s.Cacheable(req) {
			out[i] = entities.BatchItem{Status: http.StatusBadRequest, Cache: entities.CacheBypass}
			continue
		}
		wg.Add(1)
		go func() {
			defer wg.Done()
			select {
			case sem <- struct{}{}:
				defer func() { <-sem }()
			case <-ctx.Done():
				out[i] = entities.BatchItem{Status: http.StatusGatewayTimeout, Cache: entities.CacheMiss}
				return
			}
			out[i] = s.batchItem(ctx, req)
		}()
	}
	wg.Wait()
	return out
}

func (s *Service) batchItem(ctx context.Context, req entities.Request) entities.BatchItem {
	type result struct {
		resp   entities.Response
		status entities.CacheStatus
		err    error
	}
	// Handle detaches the upstream call from ctx, so wait on it separately: the batch must
	// answer by its deadline even if one miss is still queued behind the rate limiter.
	done := make(chan result, 1)
	go func() {
		resp, status, err := s.Handle(ctx, req)
		done <- result{resp, status, err}
	}()

	select {
	case r := <-done:
		switch {
		case errors.Is(r.err, context.DeadlineExceeded), errors.Is(r.err, context.Canceled):
			return entities.BatchItem{Status: http.StatusGatewayTimeout, Cache: r.status}
		case r.err != nil:
			s.l.Debug("ProxyService - HandleBatch - %s: %v", req, r.err)
			return entities.BatchItem{Status: http.StatusBadGateway, Cache: r.status}
		default:
			return entities.BatchItem{Status: r.resp.Status, Response: r.resp, Cache: r.status}
		}
	case <-ctx.Done():
		return entities.BatchItem{Status: http.StatusGatewayTimeout, Cache: entities.CacheMiss}
	}
}
