// Package warmer refreshes the cache on a schedule so clients are always served warm data.
package warmer

import (
	"context"
	"errors"
	"fmt"
	"math/rand/v2"
	"net/http"
	"sort"
	"strings"
	"sync"
	"time"

	"golang.org/x/sync/errgroup"

	"app/internal/entities"
	"app/internal/repo"
	"app/internal/services"
	"app/pkg/logger"
)

type Service struct {
	proxy       services.Proxy
	cache       repo.ResponseCache
	interval    time.Duration
	keep        time.Duration
	concurrency int
	retries     int
	seed        bool
	onStart     bool
	l           logger.Interface

	runMu sync.Mutex // one refresh at a time
}

var _ services.Warmer = (*Service)(nil)

type Options struct {
	Interval    time.Duration
	TrackKeep   time.Duration
	Concurrency int
	// Retries is how many extra attempts a request gets on 429/5xx or a network error.
	Retries int
	Seed    bool
	OnStart bool
}

func New(p services.Proxy, c repo.ResponseCache, opts Options, l logger.Interface) *Service {
	if opts.Concurrency < 1 {
		opts.Concurrency = 1
	}
	return &Service{
		proxy: p, cache: c, l: l,
		interval: opts.Interval, keep: opts.TrackKeep, concurrency: opts.Concurrency,
		retries: opts.Retries, seed: opts.Seed, onStart: opts.OnStart,
	}
}

func (s *Service) Run(ctx context.Context) {
	if s.onStart {
		s.runLogged(ctx)
	}

	ticker := time.NewTicker(s.interval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.runLogged(ctx)
		}
	}
}

func (s *Service) runLogged(ctx context.Context) {
	if err := s.WarmOnce(ctx); err != nil && !errors.Is(err, context.Canceled) {
		s.l.Error(fmt.Errorf("WarmerService - Run: %w", err))
	}
}

// WarmOnce refreshes the seeded directory data and every key clients asked for recently.
func (s *Service) WarmOnce(ctx context.Context) error {
	s.runMu.Lock()
	defer s.runMu.Unlock()

	start := time.Now()
	done := &sync.Map{} // cache keys refreshed in this round
	stats := newStats()

	refresh := func(ctx context.Context, req entities.Request) ([]byte, error) {
		body, status, err := s.fetchWithRetry(ctx, req)
		done.Store(req.CacheKey(), struct{}{})
		stats.record(status, err)
		return body, err
	}

	var seeded int
	if s.seed {
		plan, err := Plan(ctx, refresh)
		if err != nil {
			// Directories are the backbone; without them there is nothing to derive, but the
			// tracked keys below can still be refreshed.
			s.l.Warn("WarmerService - WarmOnce - seed plan: %v", err)
		}
		seeded = len(plan)
		s.fanOut(ctx, plan, refresh)
	}

	tracked, err := s.cache.Tracked(ctx, start.Add(-s.keep))
	if err != nil {
		return fmt.Errorf("WarmerService - WarmOnce - cache.Tracked: %w", err)
	}
	pending := make([]entities.Request, 0, len(tracked))
	for _, key := range tracked {
		if _, already := done.Load(key); already {
			continue
		}
		pending = append(pending, requestFromKey(key))
	}
	s.fanOut(ctx, pending, refresh)

	if err := s.cache.Prune(ctx, start.Add(-s.keep)); err != nil {
		s.l.Warn("WarmerService - WarmOnce - cache.Prune: %v", err)
	}

	s.l.Info("WarmerService - refreshed seeded=%d tracked=%d failed=%d%s in %s",
		seeded, len(pending), stats.failed, stats.breakdown(), time.Since(start).Round(time.Millisecond))

	return ctx.Err()
}

func (s *Service) fanOut(ctx context.Context, reqs []entities.Request, refresh Fetcher) {
	g, gctx := errgroup.WithContext(ctx)
	g.SetLimit(s.concurrency)
	for _, req := range reqs {
		g.Go(func() error {
			if gctx.Err() != nil {
				return nil
			}
			if _, err := refresh(gctx, req); err != nil {
				s.l.Debug("WarmerService - refresh %s: %v", req, err)
			}
			return nil // one failing request must not stop the round
		})
	}
	_ = g.Wait()
}

// fetchWithRetry refreshes one request, retrying transient upstream failures (network errors,
// 429, 5xx) with exponential backoff. Other non-2xx answers (404, 400) are final.
func (s *Service) fetchWithRetry(ctx context.Context, req entities.Request) ([]byte, int, error) {
	var lastErr error
	for attempt := 0; attempt <= s.retries; attempt++ {
		if attempt > 0 {
			backoff := time.Duration(1<<uint(attempt-1)) * 500 * time.Millisecond
			backoff += time.Duration(rand.Int64N(int64(backoff / 2))) // jitter
			select {
			case <-ctx.Done():
				return nil, 0, ctx.Err()
			case <-time.After(backoff):
			}
		}

		req.Background = true
		resp, err := s.proxy.Refresh(ctx, req)
		switch {
		case err != nil:
			lastErr = err
		case resp.OK():
			return resp.Body, resp.Status, nil
		case resp.Status == http.StatusTooManyRequests || resp.Status >= 500:
			lastErr = fmt.Errorf("%s: upstream status %d", req, resp.Status)
		default:
			return nil, resp.Status, fmt.Errorf("%s: upstream status %d", req, resp.Status)
		}

		if ctx.Err() != nil {
			return nil, 0, ctx.Err()
		}
		if attempt == s.retries {
			status := 0
			if err == nil {
				status = resp.Status
			}
			return nil, status, lastErr
		}
	}
	return nil, 0, lastErr
}

// stats aggregates the outcome of one refresh round for the summary log line.
type stats struct {
	mu       sync.Mutex
	failed   int
	byStatus map[string]int
}

func newStats() *stats { return &stats{byStatus: map[string]int{}} }

func (st *stats) record(status int, err error) {
	if err == nil {
		return
	}
	st.mu.Lock()
	defer st.mu.Unlock()
	st.failed++
	switch {
	case errors.Is(err, context.Canceled), errors.Is(err, context.DeadlineExceeded):
		st.byStatus["cancelled"]++
	case status == 0:
		st.byStatus["network"]++
	default:
		st.byStatus[fmt.Sprint(status)]++
	}
}

func (st *stats) breakdown() string {
	st.mu.Lock()
	defer st.mu.Unlock()
	if len(st.byStatus) == 0 {
		return ""
	}
	keys := make([]string, 0, len(st.byStatus))
	for k := range st.byStatus {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	parts := make([]string, 0, len(keys))
	for _, k := range keys {
		parts = append(parts, fmt.Sprintf("%s:%d", k, st.byStatus[k]))
	}
	return " (" + strings.Join(parts, ", ") + ")"
}

// requestFromKey rebuilds a GET request from a cache key (path with sorted query).
func requestFromKey(key string) entities.Request {
	for i := 0; i < len(key); i++ {
		if key[i] == '?' {
			return entities.NewGet(key[:i], key[i+1:])
		}
	}
	return entities.NewGet(key, "")
}
