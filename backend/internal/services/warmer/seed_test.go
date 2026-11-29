package warmer

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"app/internal/entities"
)

func TestPlanDerivesFrontendRequests(t *testing.T) {
	fixtures := map[string]string{
		"/v0/chains":              `{"data":[{"chain_id":1,"name":"Ethereum"}]}`,
		"/v0/curators?limit=1000": `{"data":[]}`,
		"/v0/blue/markets?limit=1000&listed=true": `{"data":[
			{"chain_id":1,"market_id":"0xm1","loan_token":"0xloan","collateral_token":"0xcoll"},
			{"chain_id":8453,"market_id":"0xm2","loan_token":"0xusdc","collateral_token":"0xloan"}
		],"cursor":"p2"}`,
		"/v0/blue/markets?cursor=p2&limit=1000&listed=true": `{"data":[
			{"chain_id":1,"market_id":"0xm3","loan_token":"0xloan","collateral_token":"0xcoll"}
		],"cursor":null}`,
		"/v0/vaults-v1?limit=1000": `{"data":[{"chain_id":1,"vault_address":"0xv1","asset_address":"0xloan"}]}`,
		"/v0/vaults-v2?limit=1000": `{"data":[{"chain_id":"8453","vault_address":"0xv2","asset_address":"0xusdc"}]}`,
	}
	var fetched []string
	fetch := func(_ context.Context, req entities.Request) ([]byte, error) {
		key := req.CacheKey()
		fetched = append(fetched, key)
		body, ok := fixtures[key]
		require.True(t, ok, "unexpected directory request %s", key)
		return []byte(body), nil
	}

	plan, err := Plan(context.Background(), fetch)
	require.NoError(t, err)

	keys := make([]string, 0, len(plan))
	for _, r := range plan {
		keys = append(keys, r.CacheKey())
	}

	// directories were fetched (and therefore cached), including the second page
	assert.Contains(t, fetched, "/v0/blue/markets?cursor=p2&limit=1000&listed=true")

	// per market: state, apy, two tokens, two prices; tokens de-duplicated across markets/vaults
	assert.Contains(t, keys, "/v0/blue/markets/1:0xm1/state")
	assert.Contains(t, keys, "/v0/blue/markets/1:0xm1/apy-averages")
	assert.Contains(t, keys, "/v0/blue/markets/8453:0xm2/state")
	assert.Contains(t, keys, "/v0/blue/markets/1:0xm3/state")
	assert.Contains(t, keys, "/v0/tokens/1:0xloan")
	assert.Contains(t, keys, "/v0/tokens/1:0xloan/price")
	assert.Contains(t, keys, "/v0/tokens/8453:0xusdc/price")

	// per vault: details, state, six-hour apy, asset token + price; v2 state/apy live under /v1
	assert.Contains(t, keys, "/v0/vaults-v1/1:0xv1")
	assert.Contains(t, keys, "/v0/vaults-v1/1:0xv1/state")
	assert.Contains(t, keys, "/v0/vaults-v1/1:0xv1/apy-averages?lookback=six_hours")
	assert.Contains(t, keys, "/v0/vaults-v2/8453:0xv2")
	assert.Contains(t, keys, "/v1/vaults-v2/8453:0xv2/state")
	assert.Contains(t, keys, "/v1/vaults-v2/8453:0xv2/apy-averages?lookback=six_hours")

	// no duplicates
	seen := map[string]bool{}
	for _, k := range keys {
		assert.False(t, seen[k], "duplicate %s", k)
		seen[k] = true
	}
	// 3 markets*2 + tokens{1:loan,1:coll,8453:usdc,8453:loan}*2 + vaults 2*3 = 6+8+6 = 20
	assert.Len(t, keys, 20)
}

func TestRequestFromKey(t *testing.T) {
	r := requestFromKey("/v1/vaults-v2/1:0xv/apy-averages?lookback=six_hours")
	assert.Equal(t, "/v1/vaults-v2/1:0xv/apy-averages", r.Path)
	assert.Equal(t, "lookback=six_hours", r.RawQuery)
	assert.Equal(t, "/v0/chains", requestFromKey("/v0/chains").Path)
}
