package warmer

import (
	"context"
	"errors"
	"sync/atomic"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"app/internal/entities"
	"app/internal/repo/cache"
)

type scriptedProxy struct {
	calls    atomic.Int64
	statuses []int // status per attempt; 0 = network error
}

func (p *scriptedProxy) Handle(context.Context, entities.Request) (entities.Response, entities.CacheStatus, error) {
	panic("not used")
}

func (p *scriptedProxy) HandleBatch(context.Context, []entities.Request) []entities.BatchItem {
	panic("not used")
}

func (p *scriptedProxy) Refresh(_ context.Context, _ entities.Request) (entities.Response, error) {
	i := int(p.calls.Add(1)) - 1
	if i >= len(p.statuses) {
		i = len(p.statuses) - 1
	}
	if p.statuses[i] == 0 {
		return entities.Response{}, errors.New("connection reset")
	}
	return entities.Response{Status: p.statuses[i], Body: []byte("ok")}, nil
}

type nopLogger struct{}

func (nopLogger) Debug(string, ...any) {}
func (nopLogger) Info(string, ...any)  {}
func (nopLogger) Warn(string, ...any)  {}
func (nopLogger) Error(any, ...any)    {}
func (nopLogger) Fatal(any, ...any)    {}

func newWarmer(p *scriptedProxy, retries int) *Service {
	return New(p, cache.NewMemory(), Options{Interval: time.Hour, TrackKeep: time.Hour, Concurrency: 2, Retries: retries}, nopLogger{})
}

func TestFetchWithRetryRecoversFromTransientErrors(t *testing.T) {
	p := &scriptedProxy{statuses: []int{429, 0, 200}}
	w := newWarmer(p, 3)

	body, status, err := w.fetchWithRetry(context.Background(), entities.NewGet("/v0/chains", ""))
	require.NoError(t, err)
	assert.Equal(t, 200, status)
	assert.Equal(t, "ok", string(body))
	assert.EqualValues(t, 3, p.calls.Load())
}

func TestFetchWithRetryDoesNotRetryClientErrors(t *testing.T) {
	p := &scriptedProxy{statuses: []int{404}}
	w := newWarmer(p, 3)

	_, status, err := w.fetchWithRetry(context.Background(), entities.NewGet("/v0/blue/markets/1:0xdead", ""))
	require.Error(t, err)
	assert.Equal(t, 404, status)
	assert.EqualValues(t, 1, p.calls.Load())
}

func TestFetchWithRetryGivesUpAfterRetries(t *testing.T) {
	p := &scriptedProxy{statuses: []int{503}}
	w := newWarmer(p, 2)

	_, status, err := w.fetchWithRetry(context.Background(), entities.NewGet("/v0/chains", ""))
	require.Error(t, err)
	assert.Equal(t, 503, status)
	assert.EqualValues(t, 3, p.calls.Load(), "1 attempt + 2 retries")
}

func TestStatsBreakdown(t *testing.T) {
	st := newStats()
	st.record(200, nil)
	st.record(429, errors.New("x"))
	st.record(429, errors.New("x"))
	st.record(404, errors.New("x"))
	st.record(0, errors.New("dial"))

	assert.Equal(t, 4, st.failed)
	assert.Equal(t, " (404:1, 429:2, network:1)", st.breakdown())
}
