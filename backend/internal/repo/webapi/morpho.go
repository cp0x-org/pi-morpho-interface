// Package webapi contains clients for external HTTP APIs.
package webapi

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"golang.org/x/time/rate"

	"app/internal/entities"
)

// Morpho API responses are a few MB at most (1000 markets per page); cap reads defensively.
const maxBody = 64 << 20

// Options tune how gently the client treats the upstream.
type Options struct {
	UpstreamURL string
	APIKey      string
	Timeout     time.Duration
	// RPS/Burst feed a token bucket shared by every caller (refresher and client misses alike).
	RPS   float64
	Burst int
	// Cooldown is the pause after a 429; it doubles on consecutive 429s up to CooldownMax.
	Cooldown    time.Duration
	CooldownMax time.Duration
}

// Morpho is the upstream REST client. The private API key, when present, is attached here and only here.
type Morpho struct {
	base    *url.URL
	apiKey  string
	client  *http.Client
	limiter *rate.Limiter

	cooldown    time.Duration
	cooldownMax time.Duration

	mu          sync.Mutex
	pausedUntil time.Time
	strikes     int // consecutive 429s, reset by any non-429 answer
}

func NewMorpho(opts Options) (*Morpho, error) {
	base, err := url.Parse(opts.UpstreamURL)
	if err != nil || base.Scheme == "" || base.Host == "" {
		return nil, fmt.Errorf("webapi - NewMorpho - invalid upstream url %q", opts.UpstreamURL)
	}
	if opts.RPS <= 0 || opts.Burst < 1 {
		return nil, fmt.Errorf("webapi - NewMorpho - rps must be > 0 and burst >= 1")
	}
	if opts.Cooldown <= 0 {
		opts.Cooldown = time.Minute
	}
	if opts.CooldownMax < opts.Cooldown {
		opts.CooldownMax = opts.Cooldown
	}

	transport := http.DefaultTransport.(*http.Transport).Clone()
	transport.MaxIdleConnsPerHost = 64
	transport.MaxConnsPerHost = 128

	return &Morpho{
		base:        base,
		apiKey:      opts.APIKey,
		client:      &http.Client{Timeout: opts.Timeout, Transport: transport},
		limiter:     rate.NewLimiter(rate.Limit(opts.RPS), opts.Burst),
		cooldown:    opts.Cooldown,
		cooldownMax: opts.CooldownMax,
	}, nil
}

// Do performs the request. It first passes the cooldown gate (background callers wait, foreground
// callers get an immediate 429 so the browser is not stalled and the block is not extended), then
// the token bucket, then the real HTTP call.
func (m *Morpho) Do(ctx context.Context, req entities.Request) (entities.Response, error) {
	if wait := m.pauseLeft(); wait > 0 {
		if !req.Background {
			return m.syntheticTooMany(wait), nil
		}
		select {
		case <-ctx.Done():
			return entities.Response{}, ctx.Err()
		case <-time.After(wait):
		}
	}

	if err := m.limiter.Wait(ctx); err != nil {
		return entities.Response{}, fmt.Errorf("webapi - Morpho - Do - rate limiter: %w", err)
	}

	resp, err := m.do(ctx, req)
	if err != nil {
		return entities.Response{}, err
	}

	m.observe(resp.Status)
	return resp, nil
}

// PausedFor reports how long upstream calls are currently on hold (0 when open).
func (m *Morpho) PausedFor() time.Duration { return m.pauseLeft() }

func (m *Morpho) do(ctx context.Context, req entities.Request) (entities.Response, error) {
	target := *m.base
	target.Path = strings.TrimSuffix(m.base.Path, "/") + req.Path
	target.RawQuery = req.RawQuery

	var body io.Reader
	if len(req.Body) > 0 {
		body = bytes.NewReader(req.Body)
	}

	httpReq, err := http.NewRequestWithContext(ctx, req.Method, target.String(), body)
	if err != nil {
		return entities.Response{}, fmt.Errorf("webapi - Morpho - Do - new request: %w", err)
	}

	httpReq.Header.Set("Accept", "application/json")
	httpReq.Header.Set("User-Agent", "pi-morpho-proxy")
	if req.ContentType != "" {
		httpReq.Header.Set("Content-Type", req.ContentType)
	}
	if m.apiKey != "" {
		httpReq.Header.Set("x-api-key", m.apiKey)
	}

	resp, err := m.client.Do(httpReq)
	if err != nil {
		return entities.Response{}, fmt.Errorf("webapi - Morpho - Do - %s: %w", req, err)
	}
	defer resp.Body.Close()

	data, err := io.ReadAll(io.LimitReader(resp.Body, maxBody))
	if err != nil {
		return entities.Response{}, fmt.Errorf("webapi - Morpho - Do - read body %s: %w", req, err)
	}

	return entities.Response{
		Status:      resp.StatusCode,
		ContentType: resp.Header.Get("Content-Type"),
		Body:        data,
		FetchedAt:   time.Now(),
	}, nil
}

func (m *Morpho) pauseLeft() time.Duration {
	m.mu.Lock()
	defer m.mu.Unlock()
	if left := time.Until(m.pausedUntil); left > 0 {
		return left
	}
	return 0
}

// observe updates the cooldown gate from an upstream status code.
func (m *Morpho) observe(status int) {
	m.mu.Lock()
	defer m.mu.Unlock()

	if status != http.StatusTooManyRequests {
		m.strikes = 0
		return
	}

	pause := m.cooldown << uint(min(m.strikes, 10))
	if pause > m.cooldownMax {
		pause = m.cooldownMax
	}
	m.strikes++

	until := time.Now().Add(pause)
	if until.After(m.pausedUntil) {
		m.pausedUntil = until
	}
}

func (m *Morpho) syntheticTooMany(wait time.Duration) entities.Response {
	secs := int(wait.Seconds()) + 1
	return entities.Response{
		Status:      http.StatusTooManyRequests,
		ContentType: "application/json",
		Body: []byte(fmt.Sprintf(
			`{"statusCode":429,"message":"upstream rate limited, retry in %ds","retryAfter":%d}`, secs, secs)),
		FetchedAt: time.Now(),
	}
}
