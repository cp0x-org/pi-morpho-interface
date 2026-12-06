package warmer

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/url"
	"strconv"

	"app/internal/entities"
)

// The frontend (src/api/morphoRest.ts) walks the directories with limit=1000 pages and then
// asks, per market: state, apy-averages, both tokens and their prices; per vault: details,
// state, apy-averages (six_hours), the asset token and its price. The seed plan reproduces
// exactly those requests so the cache keys match what the browser will ask for.
const pageSize = 1000

// Fetcher runs a request through the proxy (refreshing the cache) and returns the body.
type Fetcher func(ctx context.Context, req entities.Request) ([]byte, error)

type envelope struct {
	Data   []map[string]json.RawMessage `json:"data"`
	Cursor *string                      `json:"cursor"`
}

// Plan fetches the directory endpoints (which caches them) and returns every per-entity
// request derived from them, de-duplicated and in a stable order.
func Plan(ctx context.Context, fetch Fetcher) ([]entities.Request, error) {
	var (
		seen = map[string]struct{}{}
		out  []entities.Request
		add  = func(path, rawQuery string) {
			req := entities.NewGet(path, rawQuery)
			if _, dup := seen[req.CacheKey()]; dup {
				return
			}
			seen[req.CacheKey()] = struct{}{}
			out = append(out, req)
		}
	)

	// Shared directories the frontend loads once.
	if _, err := fetch(ctx, entities.NewGet("/v0/chains", "")); err != nil {
		return nil, fmt.Errorf("seed - chains: %w", err)
	}
	if _, err := pages(ctx, fetch, "/v0/curators", url.Values{}); err != nil {
		return nil, fmt.Errorf("seed - curators: %w", err)
	}

	markets, err := pages(ctx, fetch, "/v0/blue/markets", url.Values{"listed": {"true"}})
	if err != nil {
		return nil, fmt.Errorf("seed - markets: %w", err)
	}
	for _, m := range markets {
		chain, id := str(m["chain_id"]), str(m["market_id"])
		loan, collateral := str(m["loan_token"]), str(m["collateral_token"])
		if chain == "" || id == "" {
			continue
		}
		sel := chain + ":" + id
		add("/v0/blue/markets/"+sel+"/state", "")
		add("/v0/blue/markets/"+sel+"/apy-averages", "")
		if loan != "" {
			add("/v0/tokens/"+chain+":"+loan, "")
			add("/v0/tokens/"+chain+":"+loan+"/price", "")
		}
		if collateral != "" {
			add("/v0/tokens/"+chain+":"+collateral, "")
			add("/v0/tokens/"+chain+":"+collateral+"/price", "")
		}
	}

	for _, v := range []struct{ list, state, apy string }{
		{"/v0/vaults-v1", "/v0/vaults-v1", "/v0/vaults-v1"},
		{"/v0/vaults-v2", "/v1/vaults-v2", "/v1/vaults-v2"},
	} {
		vaults, err := pages(ctx, fetch, v.list, url.Values{})
		if err != nil {
			return nil, fmt.Errorf("seed - %s: %w", v.list, err)
		}
		for _, e := range vaults {
			chain, addr, asset := str(e["chain_id"]), str(e["vault_address"]), str(e["asset_address"])
			if chain == "" || addr == "" {
				continue
			}
			sel := chain + ":" + addr
			add(v.list+"/"+sel, "")
			add(v.state+"/"+sel+"/state", "")
			add(v.apy+"/"+sel+"/apy-averages", "lookback=six_hours")
			if asset != "" {
				add("/v0/tokens/"+chain+":"+asset, "")
				add("/v0/tokens/"+chain+":"+asset+"/price", "")
			}
		}
	}

	return out, nil
}

// pages follows the cursor the same way the frontend does: ?<query>&limit=1000[&cursor=...].
func pages(ctx context.Context, fetch Fetcher, path string, base url.Values) ([]map[string]json.RawMessage, error) {
	var (
		all    []map[string]json.RawMessage
		cursor string
	)
	for page := 0; page < 100; page++ {
		q := url.Values{}
		for k, v := range base {
			q[k] = v
		}
		q.Set("limit", strconv.Itoa(pageSize))
		if cursor != "" {
			q.Set("cursor", cursor)
		}

		body, err := fetch(ctx, entities.NewGet(path, q.Encode()))
		if err != nil {
			return nil, err
		}

		var env envelope
		dec := json.NewDecoder(bytes.NewReader(body))
		dec.UseNumber()
		if err := dec.Decode(&env); err != nil {
			return nil, fmt.Errorf("decode %s: %w", path, err)
		}

		all = append(all, env.Data...)
		if env.Cursor == nil || *env.Cursor == "" {
			break
		}
		cursor = *env.Cursor
	}
	return all, nil
}

// str renders a JSON scalar (string or number) as the frontend would interpolate it.
func str(raw json.RawMessage) string {
	if len(raw) == 0 {
		return ""
	}
	var s string
	if err := json.Unmarshal(raw, &s); err == nil {
		return s
	}
	var n json.Number
	if err := json.Unmarshal(raw, &n); err == nil {
		return n.String()
	}
	return ""
}
