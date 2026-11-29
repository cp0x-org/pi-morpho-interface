package webapi

import (
	"context"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"app/internal/entities"
)

func newServer(t *testing.T, status *atomic.Int32) (*httptest.Server, *atomic.Int64) {
	var hits atomic.Int64
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		if r.Header.Get("x-api-key") != "secret" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(int(status.Load()))
		_, _ = w.Write([]byte(`{"path":"` + r.URL.RequestURI() + `"}`))
	}))
	t.Cleanup(srv.Close)
	return srv, &hits
}

func newClient(t *testing.T, url string, rps float64, burst int, cooldown time.Duration) *Morpho {
	m, err := NewMorpho(Options{UpstreamURL: url, APIKey: "secret", Timeout: 5 * time.Second,
		RPS: rps, Burst: burst, Cooldown: cooldown, CooldownMax: 10 * cooldown})
	require.NoError(t, err)
	return m
}

func TestDoForwardsPathQueryAndKey(t *testing.T) {
	var status atomic.Int32
	status.Store(200)
	srv, _ := newServer(t, &status)
	m := newClient(t, srv.URL, 100, 10, time.Second)

	resp, err := m.Do(context.Background(), entities.NewGet("/v0/blue/markets", "listed=true&limit=1000"))
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Status)
	assert.Equal(t, "application/json", resp.ContentType)
	assert.Equal(t, `{"path":"/v0/blue/markets?listed=true&limit=1000"}`, string(resp.Body))
}

func TestDoIsRateLimited(t *testing.T) {
	var status atomic.Int32
	status.Store(200)
	srv, _ := newServer(t, &status)
	m := newClient(t, srv.URL, 20, 1, time.Second) // 1 immediately, then one every 50ms

	start := time.Now()
	for range 5 {
		_, err := m.Do(context.Background(), entities.NewGet("/v0/chains", ""))
		require.NoError(t, err)
	}
	assert.GreaterOrEqual(t, time.Since(start), 180*time.Millisecond, "4 waits of 50ms")
}

func TestCooldownAfter429(t *testing.T) {
	var status atomic.Int32
	status.Store(429)
	srv, hits := newServer(t, &status)
	m := newClient(t, srv.URL, 100, 10, 300*time.Millisecond)

	// the first 429 arms the gate
	resp, err := m.Do(context.Background(), entities.NewGet("/v0/chains", ""))
	require.NoError(t, err)
	assert.Equal(t, 429, resp.Status)
	assert.Greater(t, m.PausedFor(), time.Duration(0))

	// a foreground caller fails fast without touching the upstream
	before := hits.Load()
	start := time.Now()
	resp, err = m.Do(context.Background(), entities.NewGet("/v0/chains", ""))
	require.NoError(t, err)
	assert.Equal(t, 429, resp.Status)
	assert.Contains(t, string(resp.Body), "upstream rate limited")
	assert.Less(t, time.Since(start), 100*time.Millisecond)
	assert.Equal(t, before, hits.Load())

	// a background caller waits for the gate and then gets the real answer
	status.Store(200)
	req := entities.NewGet("/v0/chains", "")
	req.Background = true
	start = time.Now()
	resp, err = m.Do(context.Background(), req)
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Status)
	assert.GreaterOrEqual(t, time.Since(start), 200*time.Millisecond)
	assert.Equal(t, time.Duration(0), m.PausedFor(), "a good answer resets the gate")
}

func TestCooldownDoublesOnRepeated429(t *testing.T) {
	var status atomic.Int32
	status.Store(429)
	srv, _ := newServer(t, &status)
	m := newClient(t, srv.URL, 100, 10, 100*time.Millisecond)
	bg := entities.NewGet("/v0/chains", "")
	bg.Background = true

	_, _ = m.Do(context.Background(), bg) // strike 1 -> 100ms
	first := m.PausedFor()
	_, _ = m.Do(context.Background(), bg) // waits ~100ms, strike 2 -> 200ms
	second := m.PausedFor()

	assert.InDelta(t, 100, first.Milliseconds(), 30)
	assert.InDelta(t, 200, second.Milliseconds(), 30)
}

func TestBackgroundWaitRespectsContext(t *testing.T) {
	var status atomic.Int32
	status.Store(429)
	srv, _ := newServer(t, &status)
	m := newClient(t, srv.URL, 100, 10, 5*time.Second)
	bg := entities.NewGet("/v0/chains", "")
	bg.Background = true

	_, _ = m.Do(context.Background(), bg)

	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	_, err := m.Do(ctx, bg)
	require.ErrorIs(t, err, context.DeadlineExceeded)
}
