package entities

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestCacheKeyIgnoresQueryOrder(t *testing.T) {
	a := NewGet("/v0/blue/markets", "listed=true&limit=1000").CacheKey()
	b := NewGet("/v0/blue/markets", "limit=1000&listed=true").CacheKey()

	assert.Equal(t, a, b)
	assert.Equal(t, "/v0/blue/markets?limit=1000&listed=true", a)
	assert.Equal(t, "/v0/chains", NewGet("/v0/chains", "").CacheKey())
}

func TestResponseOK(t *testing.T) {
	assert.True(t, Response{Status: 200}.OK())
	assert.True(t, Response{Status: 204}.OK())
	assert.False(t, Response{Status: 404}.OK())
	assert.False(t, Response{Status: 502}.OK())
}
