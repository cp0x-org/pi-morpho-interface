package v1

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"app/internal/entities"
)

type batchProxy struct{ got []entities.Request }

func (p *batchProxy) Handle(context.Context, entities.Request) (entities.Response, entities.CacheStatus, error) {
	panic("not used")
}

func (p *batchProxy) Refresh(context.Context, entities.Request) (entities.Response, error) {
	panic("not used")
}

func (p *batchProxy) HandleBatch(_ context.Context, reqs []entities.Request) []entities.BatchItem {
	p.got = reqs
	out := make([]entities.BatchItem, len(reqs))
	for i, r := range reqs {
		if r.Method != http.MethodGet {
			out[i] = entities.BatchItem{Status: http.StatusBadRequest}
			continue
		}
		out[i] = entities.BatchItem{Status: 200, Cache: entities.CacheHit, Response: entities.Response{
			Status: 200, Body: []byte(`{"key":"` + r.CacheKey() + `"}`), FetchedAt: time.Now(),
		}}
	}
	return out
}

func TestBatchHandler(t *testing.T) {
	p := &batchProxy{}
	app := fiber.New()
	app.Post("/morpho-api/batch", NewHandler(p, "/morpho-api", nil).Batch)

	body := `{"paths":["/v0/chains","/morpho-api/v0/vaults-v1/1:0xabc/apy-averages?lookback=six_hours","https://evil.example/x"]}`
	resp, err := app.Test(httptest.NewRequest(http.MethodPost, "/morpho-api/batch", strings.NewReader(body)))
	require.NoError(t, err)
	require.Equal(t, http.StatusOK, resp.StatusCode)

	raw, _ := io.ReadAll(resp.Body)
	var out struct {
		Results []struct {
			Status int             `json:"status"`
			Cache  string          `json:"cache"`
			Body   json.RawMessage `json:"body"`
		} `json:"results"`
	}
	require.NoError(t, json.Unmarshal(raw, &out))
	require.Len(t, out.Results, 3)
	assert.JSONEq(t, `{"key":"/v0/chains"}`, string(out.Results[0].Body))
	assert.Equal(t, "HIT", out.Results[0].Cache)
	assert.JSONEq(t, `{"key":"/v0/vaults-v1/1:0xabc/apy-averages?lookback=six_hours"}`, string(out.Results[1].Body))
	assert.Equal(t, http.StatusBadRequest, out.Results[2].Status, "only upstream API paths are accepted")
}

func TestBatchHandlerRejectsBadInput(t *testing.T) {
	app := fiber.New()
	app.Post("/batch", NewHandler(&batchProxy{}, "", nil).Batch)

	for _, body := range []string{`not json`, `{"paths":[]}`, `{"paths":[` + strings.Repeat(`"/v0/chains",`, 500) + `"/v0/chains"]}`} {
		resp, err := app.Test(httptest.NewRequest(http.MethodPost, "/batch", strings.NewReader(body)))
		require.NoError(t, err)
		assert.Equal(t, http.StatusBadRequest, resp.StatusCode, body[:min(len(body), 20)])
	}
}
