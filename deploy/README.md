# Deploying the Morpho interface with the caching proxy

Three containers: the frontend (nginx serving the built app), the Go caching proxy for the Morpho REST
API (`backend/`) and Redis for the proxy's cache. The host nginx terminates TLS in front of them.

```
browser ── https ──▶ host nginx ──┬── /            ──▶ frontend :3007 (container :80)
                                  ├── /morpho-api/ ──▶ proxy    :8080 ──▶ private.api.morpho.org (x-api-key)
                                  └── /uth-api/    ──▶ proxy    :8080 ──▶ uth.unvariant.io/api (Bearer)
                                                            └── redis
```

## Images

Run the **Docker Build** action (Actions → Docker Build → Run workflow) on a tag `vX.Y.Z`. It pushes two
images with the same version:

- `ghcr.io/cp0x-org/pi-morpho-interface:X.Y.Z` — frontend
- `ghcr.io/cp0x-org/pi-morpho-interface-proxy:X.Y.Z` — proxy (`backend/`)

## First deployment

```bash
mkdir -p /opt/projects/morpho && cd /opt/projects/morpho
# copy deploy/docker-compose.yml, deploy/.env.example and deploy/nginx/ here
cp .env.example .env            # VERSION=X.Y.Z, MORPHO_REST_PRIVATE_API_KEY=..., MORPHO_CONFIG_FILE=./config.js
cp /path/to/your/public/config.js ./config.js   # browser runtime config with the RPC URLs
docker compose pull
docker compose up -d
docker compose logs -f proxy    # "upstream https://private.api.morpho.org (api key: true, ...)", then warm-up
```

Check from the host:

```bash
curl -sI http://127.0.0.1:8080/morpho-api/v0/chains | grep -i x-cache   # proxy directly
curl -sI http://127.0.0.1:3007/morpho-api/v0/chains | grep -i x-cache   # through the frontend container
```

Then the host nginx: replace `/etc/nginx/sites-available/morpho.cp0x.com.conf` with
`nginx/morpho.cp0x.com.conf` (the only change is the added `location /morpho-api/`), `nginx -t`,
`systemctl reload nginx`, and

```bash
curl -sI https://morpho.cp0x.com/morpho-api/v0/chains | grep -i -E "x-cache|age"
```

The first full warm-up takes about 6 minutes at 10 rps; until then pages are served live (`X-Cache: MISS`).

## Upgrading

```bash
sed -i 's/^VERSION=.*/VERSION=X.Y.Z/' .env
docker compose pull && docker compose up -d
```

Redis keeps the cache across proxy restarts, so an upgrade does not start from a cold cache.

## Where the keys live

`MORPHO_REST_PRIVATE_API_KEY` and `UTH_ORACLE_API_KEY` are read by the proxy container only (from `.env` via
`env_file`). The frontend container never receives them: its nginx config is replaced by
`nginx/frontend.conf.template`, which forwards `/morpho-api/` and `/uth-api/` to the proxy. Do not put a key
into `config.js` or any `VITE_*` variable, those are shipped to the browser.

Set `CORS_ORIGINS=https://morpho.cp0x.com`: the proxy then answers CORS for that origin only and refuses
(403) browser requests from any other site before a key-bearing upstream call is made. Non-browser clients
are bounded by `UTH_RPS` / `UTH_BURST` instead. After changing `.env`: `docker compose up -d` (no new image).

```bash
curl -s http://127.0.0.1:8080/uth-api/status                                     # {"apiKeyConfigured":true}
curl -s -o /dev/null -w '%{http_code}\n' -H 'Origin: https://evil.example' \
  http://127.0.0.1:8080/uth-api/status                                           # 403
```

## Order of merges

The frontend talks to the REST API only from the REST migration (#17) onwards. Merge #17, then the proxy
branch (#23), build once from a tag, and deploy frontend and proxy together: a REST frontend without the
proxy goes to the public API without a key and hits its 10,000 requests/hour limit.
