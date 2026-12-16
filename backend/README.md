# pi-morpho-proxy

Transparent caching proxy in front of the Morpho REST API, written in Go (Fiber v3).

The frontend keeps calling same-origin `/morpho-api/v0/...` exactly as it does today; nothing in
the frontend changes. Put this service where those requests land and it will:

- forward every request to Morpho unchanged (path, query, body) and return the answer unchanged
  (status, content type, body), adding only `X-Cache: HIT|MISS|BYPASS` and `Age` headers
  (responses are gzip/brotli-compressed when the client accepts it);
- answer many cached GETs in one round trip through `POST /morpho-api/batch` (see below), which the
  frontend uses for the market and vault directories;
- attach the optional private API key server-side (`x-api-key`), so the key never reaches the browser;
- keep GET answers in a cache and **refresh them itself every 30 minutes** (`REFRESH_INTERVAL`), so
  clients are served from memory instead of waiting on thousands of upstream round trips;
- pre-warm on start everything the market and vault directories need (lists, per-market state,
  APY averages, tokens, prices; per-vault details, state, APY, asset, price), mirroring the requests
  `src/api/morphoRest.ts` makes, so even the first visitor gets cache hits;
- remember every other GET a client asked for and keep refreshing it for `CACHE_TRACK_KEEP` (24h);
- never cache per-user data (`/users/`, `/positions`), the Midnight fixed-rate API (`/v0/midnight/`: order
  books and quotes must be live) or non-GET requests, and never overwrite a good
  cached answer with a 4xx/5xx from a failed refresh;
- throttle itself against the upstream: the public `api.morpho.org` sits behind a CloudFront
  rate-based rule and blocks a bursting IP for minutes, so all upstream calls share a token bucket
  (`UPSTREAM_RPS`) and a cooldown gate after any 429. A full seed round is ~3,350 requests, so at
  3 rps it takes ~19 minutes; with a private key raise `UPSTREAM_RPS`.

## Run

```bash
cp .env.example .env          # optional, set MORPHO_REST_PRIVATE_API_KEY here
make run                      # http://localhost:8080, in-memory cache
curl -i localhost:8080/morpho-api/v0/chains | grep -i x-cache
```

With Redis (cache survives restarts, can be shared by several instances):

```bash
docker compose up -d --build  # proxy on :8080 + redis
```

Tests: `make test`. Build an image: `make docker-build VERSION=0.1.0`.

## Wiring it in front of the frontend

Ready-made server setup (frontend + proxy + Redis, host nginx config): see [`deploy/`](../deploy/README.md).

Option A, edge nginx on the server (no change to the frontend container at all):

```nginx
location /morpho-api/ {
    proxy_pass http://127.0.0.1:8080;      # keeps the /morpho-api prefix, the proxy strips it
    proxy_http_version 1.1;
    proxy_set_header Host $host;
}
location / {
    proxy_pass http://127.0.0.1:4173;      # frontend container
}
```

Option B, from the frontend container's own nginx: point its `/morpho-api/` location at this
service over plain http instead of `https://api.morpho.org/`. The current template hardcodes the
https upstream, so that needs a small change in `docker/nginx.conf.template` first.

Both `/morpho-api/v0/chains` and `/v0/chains` are accepted, so either keeping or stripping the
prefix in nginx works.

## The private API key

The key lives only in this service, as the `MORPHO_REST_PRIVATE_API_KEY` environment variable. It is sent
upstream as `x-api-key`, never returned to the browser, and the logs print only whether a key is set.

- Locally: `cp .env.example .env` and put the key into `.env` (git-ignored; `make run` and
  `docker compose` read it). Never put it into `public/config.js` or any `VITE_*` variable: those are shipped
  to the browser.
- On the server: set the variable in the environment of the proxy container only, for example in the
  `environment:` block of the compose service, in an `env_file` outside the repository, or in the
  secret store of the host. The frontend container does not need it.

## Batch endpoint

A directory page needs thousands of small reads (per market: state, APY averages, two tokens, a
price). Even when every one is a cache hit, a browser limited to six HTTP/1.1 connections spends
tens of seconds on round trips. `POST /morpho-api/batch` answers up to 500 of them at once:

```bash
curl -s localhost:8080/morpho-api/batch -H 'content-type: application/json' \
  -d '{"paths":["/v0/chains","/v0/blue/markets/1:0x…/state"]}'
# {"results":[{"status":200,"cache":"HIT","age":12,"body":{...}}, ...]}
```

- Results come back in request order; `body` is Morpho's JSON answer unchanged.
- Each item is served like a plain GET: from the cache, or by one collapsed upstream call through
  the same rate limiter. Per-user and Midnight paths (the bypass list) are refused with `400`.
- The whole batch answers within 20 s; items still waiting on the upstream get `504`, and the
  frontend fetches those (and anything else that failed with 400/5xx) one by one.
- `GET /morpho-api/status` reports `"batch": true`. The frontend batches only when it sees that, so
  the plain nginx setup and `vite` straight to Morpho keep working with single requests.

## Configuration

All settings are environment variables; see `.env.example`. The important ones:

| Variable | Default | Meaning |
|---|---|---|
| `MORPHO_REST_PRIVATE_API_KEY` | empty | Private key; switches upstream to `private.api.morpho.org` |
| `UPSTREAM_RPS` / `UPSTREAM_BURST` | `3` / `3` | Token bucket shared by every upstream call (the public API blocks bursting IPs at the CDN) |
| `UPSTREAM_COOLDOWN` / `UPSTREAM_COOLDOWN_MAX` | `60s` / `10m` | Pause after a 429, doubling on repeats; refresher waits, clients get a fast 429 |
| `REFRESH_INTERVAL` | `30m` | How often the whole cache is re-fetched |
| `REFRESH_CONCURRENCY` | `4` | Parallel upstream requests during a refresh |
| `REFRESH_RETRIES` | `3` | Extra attempts per request on 429/5xx/network errors, with backoff |
| `REFRESH_SEED` | `true` | Pre-warm directories and every per-market / per-vault request |
| `CACHE_TTL` | `3h` | Safety net: how long an entry may be served if refreshes keep failing |
| `CACHE_TRACK_KEEP` | `24h` | Keep refreshing a request this long after a client last asked for it |
| `CACHE_BYPASS` | `/users/,/positions,/midnight/` | Path substrings that are never cached |
| `PROXY_PREFIX` | `/morpho-api` | Prefix stripped from incoming paths |
| `CORS_ORIGINS` | empty | Allowed origins (prod: `https://morpho.cp0x.com`): CORS headers for them only, 403 for browser requests from any other origin |
| `UTH_ORACLE_API_KEY` | empty | UTH oracle API key (falls back to `ORACLE_FRONTEND_API_KEY`); sent upstream as `Bearer`, never to the browser |
| `UTH_UPSTREAM_URL` | `https://uth.unvariant.io/api` | UTH API base |
| `UTH_RPS` / `UTH_BURST` | `5` / `20` | Cap on key-bearing UTH calls, all visitors together; over it a fast 429 |
| `REDIS_URL` | empty | Use Redis instead of the in-memory cache |

## Layout

Follows `golang-service-stack.md` (evrone clean template with `services` instead of `usecase`),
minus PostgreSQL: the upstream API is the source of truth here, there is nothing to persist.

```
cmd/app                    entrypoint
config                     env-based config
internal/entities          Request / Response models, cache key normalisation
internal/services/proxy    cache-through logic, single-flight on misses
internal/services/warmer   scheduled refresh + seed plan derived from the directories
internal/repo/cache        ResponseCache: in-memory and Redis implementations
internal/repo/webapi       Morpho upstream client (adds the API key)
internal/controller/restapi Fiber router, health endpoints, catch-all proxy handler
pkg/{httpserver,logger,redis}
```

Health: `GET /livez`, `GET /readyz`.
