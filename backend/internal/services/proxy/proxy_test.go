package proxy

import (
	"context"
	"errors"
	"net/http"
	"sync/atomic"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"app/internal/entities"
	"app/internal/repo/cache"
)

type fakeUpstream struct {
	calls  atomic.Int64
	status int
	err    error
}

func (f *fakeUpstream) Do(_ context.Context, req entities.Request) (entities.Response, error) {
	f.calls.Add(1)
	if f.err != nil {
		return entities.Response{}, f.err
	}
	return entities.Response{Status: f.status, ContentType: "application/json", Body: []byte(`{"path":"` + req.Path + `"}`), FetchedAt: time.Now()}, nil
}

type nopLogger struct{}

func (nopLogger) Debug(string, ...any) {}
func (nopLogger) Info(string, ...any)  {}
func (nopLogger) Warn(string, ...any)  {}
func (nopLogger) Error(any, ...any)    {}
func (nopLogger) Fatal(any, ...any)    {}

func newSvc(up *fakeUpstream) (*Service, *cache.Memory) {
	mem := cache.NewMemory()
	return New(mem, up, time.Minute, []string{"/users/", "/positions", "/midnight/"}, nopLogger{}), mem
}

func TestHandleMissThenHit(t *testing.T) {
	up := &fakeUpstream{status: 200}
	svc, _ := newSvc(up)
	req := entities.NewGet("/v0/chains", "")

	resp, status, err := svc.Handle(context.Background(), req)
	require.NoError(t, err)
	assert.Equal(t, entities.CacheMiss, status)
	assert.Equal(t, `{"path":"/v0/chains"}`, string(resp.Body))

	_, status, err = svc.Handle(context.Background(), req)
	require.NoError(t, err)
	assert.Equal(t, entities.CacheHit, status)
	assert.EqualValues(t, 1, up.calls.Load())
}

func TestHandleBypassesUserData(t *testing.T) {
	up := &fakeUpstream{status: 200}
	svc, mem := newSvc(up)
	req := entities.NewGet("/v0/blue/users/0xabc/positions", "chain_ids=1")

	for range 2 {
		_, status, err := svc.Handle(context.Background(), req)
		require.NoError(t, err)
		assert.Equal(t, entities.CacheBypass, status)
	}
	assert.EqualValues(t, 2, up.calls.Load())
	entries, tracked := mem.Len()
	assert.Zero(t, entries)
	assert.Zero(t, tracked)
}

func TestHandleBypassesMidnight(t *testing.T) {
	// The fixed-rate order book and quotes must always be live, so the whole Midnight API is bypassed.
	up := &fakeUpstream{status: 200}
	svc, mem := newSvc(up)
	req := entities.NewGet("/v0/midnight/book", "chain_id=1&market_id=0xabc")

	for range 2 {
		_, status, err := svc.Handle(context.Background(), req)
		require.NoError(t, err)
		assert.Equal(t, entities.CacheBypass, status)
	}
	assert.EqualValues(t, 2, up.calls.Load())
	entries, tracked := mem.Len()
	assert.Zero(t, entries)
	assert.Zero(t, tracked)
}

func TestHandleDoesNotCacheNonGet(t *testing.T) {
	up := &fakeUpstream{status: 200}
	svc, mem := newSvc(up)
	req := entities.Request{Method: http.MethodPost, Path: "/v0/midnight/orders", Body: []byte(`{}`)}

	_, status, err := svc.Handle(context.Background(), req)
	require.NoError(t, err)
	assert.Equal(t, entities.CacheBypass, status)
	entries, _ := mem.Len()
	assert.Zero(t, entries)
}

func TestRefreshKeepsGoodDataOnUpstreamError(t *testing.T) {
	up := &fakeUpstream{status: 200}
	svc, _ := newSvc(up)
	req := entities.NewGet("/v0/blue/markets", "listed=true&limit=1000")

	_, err := svc.Refresh(context.Background(), req)
	require.NoError(t, err)

	up.status = 429
	resp, err := svc.Refresh(context.Background(), req)
	require.NoError(t, err)
	assert.Equal(t, 429, resp.Status) // the caller still sees the real answer

	cached, status, err := svc.Handle(context.Background(), req)
	require.NoError(t, err)
	assert.Equal(t, entities.CacheHit, status)
	assert.Equal(t, 200, cached.Status) // but the cache kept the good one
}

func TestHandlePassesUpstreamStatusThrough(t *testing.T) {
	up := &fakeUpstream{status: 404}
	svc, mem := newSvc(up)

	resp, status, err := svc.Handle(context.Background(), entities.NewGet("/v0/blue/markets/1:0xdead", ""))
	require.NoError(t, err)
	assert.Equal(t, entities.CacheMiss, status)
	assert.Equal(t, 404, resp.Status)
	entries, _ := mem.Len()
	assert.Zero(t, entries, "errors are not cached")
}

func TestHandleReturnsErrorWhenUpstreamDown(t *testing.T) {
	up := &fakeUpstream{err: errors.New("dial tcp: connection refused")}
	svc, _ := newSvc(up)

	_, _, err := svc.Handle(context.Background(), entities.NewGet("/v0/chains", ""))
	require.Error(t, err)
}
