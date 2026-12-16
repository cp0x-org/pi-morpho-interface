package webapi

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestUthOracleSendsKeyAndPassesRetryAfter(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		assert.Equal(t, "/api/oracles/1/0x00000000000000000000000000000000000000aa", r.URL.Path)
		assert.Equal(t, "Bearer secret", r.Header.Get("Authorization"))
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Retry-After", "3")
		w.WriteHeader(http.StatusAccepted)
		_, _ = w.Write([]byte(`{"status":"pending"}`))
	}))
	defer srv.Close()

	u, err := NewUth(UthOptions{UpstreamURL: srv.URL + "/api/", APIKey: " secret ", Timeout: time.Second, RPS: 10, Burst: 10})
	require.NoError(t, err)
	assert.True(t, u.Configured())

	resp, err := u.Oracle(context.Background(), "1", "0x00000000000000000000000000000000000000aa")
	require.NoError(t, err)
	assert.Equal(t, http.StatusAccepted, resp.Status)
	assert.Equal(t, "3", resp.RetryAfter)
	assert.JSONEq(t, `{"status":"pending"}`, string(resp.Body))
}

func TestUthOracleRateLimitAnswers429WithoutCallingUpstream(t *testing.T) {
	calls := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		calls++
		w.WriteHeader(http.StatusOK)
	}))
	defer srv.Close()

	u, err := NewUth(UthOptions{UpstreamURL: srv.URL, APIKey: "k", Timeout: time.Second, RPS: 0.001, Burst: 1})
	require.NoError(t, err)

	first, err := u.Oracle(context.Background(), "1", "0x00000000000000000000000000000000000000aa")
	require.NoError(t, err)
	assert.Equal(t, http.StatusOK, first.Status)

	second, err := u.Oracle(context.Background(), "1", "0x00000000000000000000000000000000000000aa")
	require.NoError(t, err)
	assert.Equal(t, http.StatusTooManyRequests, second.Status)
	assert.Equal(t, 1, calls)
}
