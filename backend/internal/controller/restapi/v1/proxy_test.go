package v1

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestUpstreamPath(t *testing.T) {
	h := NewHandler(nil, "/morpho-api", nil)

	assert.Equal(t, "/v0/chains", h.upstreamPath("/morpho-api/v0/chains"))
	assert.Equal(t, "/v0/chains", h.upstreamPath("/v0/chains"), "unprefixed requests pass through")
	assert.Equal(t, "/", h.upstreamPath("/morpho-api"))
	assert.Equal(t, "/morpho-apix/v0", h.upstreamPath("/morpho-apix/v0"), "prefix must match a whole segment")
}
