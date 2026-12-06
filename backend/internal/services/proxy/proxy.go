// Package proxy serves client requests through the response cache.
package proxy

import (
	"context"
	"fmt"
	"net/http"
	"strings"
	"time"

	"golang.org/x/sync/singleflight"

	"app/internal/entities"
	"app/internal/repo"
	"app/pkg/logger"
)

type Service struct {
	cache    repo.ResponseCache
	upstream repo.Upstream
	ttl      time.Duration
	bypass   []string
	inflight singleflight.Group
	l        logger.Interface
}

func New(cache repo.ResponseCache, upstream repo.Upstream, ttl time.Duration, bypass []string, l logger.Interface) *Service {
	clean := make([]string, 0, len(bypass))
	for _, b := range bypass {
		if b = strings.TrimSpace(b); b != "" {
			clean = append(clean, b)
		}
	}
	return &Service{cache: cache, upstream: upstream, ttl: ttl, bypass: clean, l: l}
}

// Cacheable reports whether a request may be answered from the cache: GET and not per-user data.
func (s *Service) Cacheable(req entities.Request) bool {
	if req.Method != http.MethodGet {
		return false
	}
	for _, b := range s.bypass {
		if strings.Contains(req.Path, b) {
			return false
		}
	}
	return true
}

func (s *Service) Handle(ctx context.Context, req entities.Request) (entities.Response, entities.CacheStatus, error) {
	if !s.Cacheable(req) {
		resp, err := s.upstream.Do(ctx, req)
		if err != nil {
			return entities.Response{}, entities.CacheBypass, fmt.Errorf("ProxyService - Handle - upstream: %w", err)
		}
		return resp, entities.CacheBypass, nil
	}

	key := req.CacheKey()
	if err := s.cache.Track(ctx, key, time.Now()); err != nil {
		s.l.Warn("ProxyService - Handle - cache.Track %s: %v", key, err)
	}

	resp, ok, err := s.cache.Get(ctx, key)
	if err != nil {
		// Cache outage degrades latency, never correctness: fall through to the upstream.
		s.l.Warn("ProxyService - Handle - cache.Get %s: %v", key, err)
	}
	if ok {
		return resp, entities.CacheHit, nil
	}

	// Collapse concurrent misses for the same key into one upstream call. The shared call
	// must not die with the first caller's context, so it gets its own deadline.
	v, err, _ := s.inflight.Do(key, func() (any, error) {
		fetchCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 60*time.Second)
		defer cancel()
		return s.Refresh(fetchCtx, req)
	})
	if err != nil {
		return entities.Response{}, entities.CacheMiss, err
	}
	return v.(entities.Response), entities.CacheMiss, nil
}

func (s *Service) Refresh(ctx context.Context, req entities.Request) (entities.Response, error) {
	resp, err := s.upstream.Do(ctx, req)
	if err != nil {
		return entities.Response{}, fmt.Errorf("ProxyService - Refresh - upstream: %w", err)
	}

	// Only successful answers are kept: a 429/5xx during a refresh must not evict good data.
	if resp.OK() && s.Cacheable(req) {
		if err := s.cache.Set(ctx, req.CacheKey(), resp, s.ttl); err != nil {
			s.l.Warn("ProxyService - Refresh - cache.Set %s: %v", req.CacheKey(), err)
		}
	}
	return resp, nil
}
