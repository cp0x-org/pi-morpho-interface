package restapi

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gofiber/fiber/v3"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"app/config"
	"app/internal/entities"
	"app/pkg/logger"
)

const oraclePath = "/uth-api/oracles/1/0x00000000000000000000000000000000000000aa"

type fakeUth struct {
	key   bool
	calls int
}

func (f *fakeUth) Configured() bool { return f.key }

func (f *fakeUth) Oracle(context.Context, string, string) (entities.UthResponse, error) {
	f.calls++
	return entities.UthResponse{Status: http.StatusAccepted, ContentType: "application/json", RetryAfter: "2", Body: []byte(`{"status":"pending"}`)}, nil
}

func newTestApp(uth *fakeUth, origins ...string) *fiber.App {
	app := fiber.New()
	cfg := &config.Config{
		Proxy: config.Proxy{Prefix: "/morpho-api", CORSOrigins: origins},
		Uth:   config.Uth{Prefix: "/uth-api"},
	}
	// the Morpho proxy is never reached by these requests
	NewRouter(app, cfg, nil, uth, logger.New("error"))
	return app
}

func do(t *testing.T, app *fiber.App, path string, headers map[string]string) (*http.Response, string) {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, path, nil)
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	resp, err := app.Test(req)
	require.NoError(t, err)
	body, _ := io.ReadAll(resp.Body)
	return resp, string(body)
}

func TestUthStatusAndOracle(t *testing.T) {
	uth := &fakeUth{key: true}
	app := newTestApp(uth)

	resp, body := do(t, app, "/uth-api/status", nil)
	assert.Equal(t, http.StatusOK, resp.StatusCode)
	assert.JSONEq(t, `{"apiKeyConfigured":true}`, body)

	resp, body = do(t, app, oraclePath, nil)
	assert.Equal(t, http.StatusAccepted, resp.StatusCode)
	assert.Equal(t, "2", resp.Header.Get("Retry-After"))
	assert.Equal(t, "no-store", resp.Header.Get("Cache-Control"))
	assert.JSONEq(t, `{"status":"pending"}`, body)
}

func TestUthRejectsBadInputAndMissingKey(t *testing.T) {
	uth := &fakeUth{key: true}
	app := newTestApp(uth)

	resp, _ := do(t, app, "/uth-api/oracles/1/not-an-address", nil)
	assert.Equal(t, http.StatusBadRequest, resp.StatusCode)
	resp, _ = do(t, app, "/uth-api/oracles/abc/0x00000000000000000000000000000000000000aa", nil)
	assert.Equal(t, http.StatusBadRequest, resp.StatusCode)
	// other UTH paths are not forwarded anywhere, in particular not to the Morpho catch-all
	resp, _ = do(t, app, "/uth-api/markets/1", nil)
	assert.Equal(t, http.StatusNotFound, resp.StatusCode)
	assert.Equal(t, 0, uth.calls)

	noKey := &fakeUth{}
	resp, body := do(t, newTestApp(noKey), oraclePath, nil)
	assert.Equal(t, http.StatusServiceUnavailable, resp.StatusCode)
	assert.NotContains(t, body, "Bearer")
	assert.Equal(t, 0, noKey.calls)
}

func TestOriginGuard(t *testing.T) {
	uth := &fakeUth{key: true}
	app := newTestApp(uth, "https://morpho.cp0x.com")

	resp, _ := do(t, app, oraclePath, map[string]string{"Origin": "https://evil.example"})
	assert.Equal(t, http.StatusForbidden, resp.StatusCode)
	resp, _ = do(t, app, oraclePath, map[string]string{"Sec-Fetch-Site": "cross-site"})
	assert.Equal(t, http.StatusForbidden, resp.StatusCode)
	assert.Equal(t, 0, uth.calls)

	resp, _ = do(t, app, oraclePath, map[string]string{"Origin": "https://morpho.cp0x.com"})
	assert.Equal(t, http.StatusAccepted, resp.StatusCode)
	assert.Equal(t, "https://morpho.cp0x.com", resp.Header.Get("Access-Control-Allow-Origin"))
	resp, _ = do(t, app, oraclePath, map[string]string{"Sec-Fetch-Site": "same-origin"})
	assert.Equal(t, http.StatusAccepted, resp.StatusCode)
	assert.Equal(t, 2, uth.calls)
}
