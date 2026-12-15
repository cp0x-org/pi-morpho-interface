package proxy

import (
	"context"
	"net/http"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"app/internal/entities"
)

func TestHandleBatchServesFromCacheInOrder(t *testing.T) {
	up := &fakeUpstream{status: 200}
	svc, _ := newSvc(up)
	a := entities.NewGet("/v0/chains", "")
	b := entities.NewGet("/v0/blue/markets/1:0xabc/state", "")

	_, _, err := svc.Handle(context.Background(), a)
	require.NoError(t, err)

	items := svc.HandleBatch(context.Background(), []entities.Request{a, b, a})
	require.Len(t, items, 3)
	assert.Equal(t, entities.CacheHit, items[0].Cache)
	assert.Equal(t, `{"path":"/v0/chains"}`, string(items[0].Response.Body))
	assert.Equal(t, entities.CacheMiss, items[1].Cache)
	assert.Equal(t, http.StatusOK, items[1].Status)
	assert.Equal(t, `{"path":"/v0/blue/markets/1:0xabc/state"}`, string(items[1].Response.Body))
	assert.Equal(t, `{"path":"/v0/chains"}`, string(items[2].Response.Body))
	assert.EqualValues(t, 2, up.calls.Load(), "the batch reuses the cache and fetches only the miss")
}

func TestHandleBatchRejectsUncacheable(t *testing.T) {
	up := &fakeUpstream{status: 200}
	svc, mem := newSvc(up)

	items := svc.HandleBatch(context.Background(), []entities.Request{
		entities.NewGet("/v0/blue/users/0xabc/positions", ""),
		entities.NewGet("/v0/midnight/book", "chain_id=1"),
		{Method: http.MethodPost, Path: "/v0/chains"},
	})
	for _, item := range items {
		assert.Equal(t, http.StatusBadRequest, item.Status)
	}
	assert.Zero(t, up.calls.Load())
	entries, tracked := mem.Len()
	assert.Zero(t, entries)
	assert.Zero(t, tracked)
}

func TestHandleBatchPassesUpstreamStatus(t *testing.T) {
	up := &fakeUpstream{status: 404}
	svc, _ := newSvc(up)

	items := svc.HandleBatch(context.Background(), []entities.Request{entities.NewGet("/v0/tokens/1:0xdead", "")})
	require.Len(t, items, 1)
	assert.Equal(t, http.StatusNotFound, items[0].Status)
}
