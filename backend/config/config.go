// Package config holds the 12-factor (environment based) configuration of the proxy.
package config

import (
	"fmt"
	"time"

	"github.com/caarlos0/env/v11"
)

const (
	publicUpstream  = "https://api.morpho.org"
	privateUpstream = "https://private.api.morpho.org"
)

type Config struct {
	App     App
	HTTP    HTTP
	Log     Log
	Morpho  Morpho
	Uth     Uth
	Proxy   Proxy
	Cache   Cache
	Refresh Refresh
	Redis   Redis
}

type App struct {
	Name    string `env:"APP_NAME"    envDefault:"pi-morpho-proxy"`
	Version string `env:"APP_VERSION" envDefault:"dev"`
}

type HTTP struct {
	Port         string        `env:"HTTP_PORT"          envDefault:"8080"`
	ReadTimeout  time.Duration `env:"HTTP_READ_TIMEOUT"  envDefault:"15s"`
	WriteTimeout time.Duration `env:"HTTP_WRITE_TIMEOUT" envDefault:"60s"`
}

type Log struct {
	Level string `env:"LOG_LEVEL" envDefault:"info"`
}

// Morpho describes the upstream REST API. When APIKey is set the private host is used
// and the key is attached server-side as `x-api-key`; it never reaches the browser.
type Morpho struct {
	APIKey      string        `env:"MORPHO_REST_PRIVATE_API_KEY"`
	UpstreamURL string        `env:"MORPHO_UPSTREAM_URL"`
	Timeout     time.Duration `env:"MORPHO_TIMEOUT" envDefault:"30s"`

	// The public API sits behind a CloudFront rate-based WAF rule: a burst gets the whole IP blocked
	// for minutes. Every upstream call therefore passes a shared token bucket (RPS/Burst) and a shared
	// cooldown gate that opens after any 429 (Cooldown, doubling up to CooldownMax on repeats).
	RPS         float64       `env:"UPSTREAM_RPS"          envDefault:"3"`
	Burst       int           `env:"UPSTREAM_BURST"        envDefault:"3"`
	Cooldown    time.Duration `env:"UPSTREAM_COOLDOWN"     envDefault:"60s"`
	CooldownMax time.Duration `env:"UPSTREAM_COOLDOWN_MAX" envDefault:"10m"`
}

// Uth is the UTH (unvariant) oracle API behind the Oracle Structure tab. The key stays in the proxy
// and is sent upstream as a Bearer token; the browser only learns whether it is configured.
type Uth struct {
	APIKey string `env:"UTH_ORACLE_API_KEY"`
	// LegacyAPIKey is the UTH project's own name for the same key, used when UTH_ORACLE_API_KEY is empty.
	LegacyAPIKey string `env:"ORACLE_FRONTEND_API_KEY"`
	// api.uth.unvariant.io serves a 503 page; the frontend host forwards /api to the backend.
	UpstreamURL string        `env:"UTH_UPSTREAM_URL" envDefault:"https://uth.unvariant.io/api"`
	Prefix      string        `env:"UTH_PREFIX"       envDefault:"/uth-api"`
	Timeout     time.Duration `env:"UTH_TIMEOUT"      envDefault:"30s"`
	// Upper bound on calls made with the key, all visitors together.
	RPS   float64 `env:"UTH_RPS"   envDefault:"5"`
	Burst int     `env:"UTH_BURST" envDefault:"20"`
}

// Proxy controls how incoming requests are mapped onto the upstream.
type Proxy struct {
	// Prefix is stripped from the incoming path (the frontend calls same-origin /morpho-api/v0/...).
	// Requests without the prefix are forwarded as-is, so both `/morpho-api/v0/chains` and `/v0/chains` work.
	Prefix string `env:"PROXY_PREFIX" envDefault:"/morpho-api"`
	// Bypass lists path substrings that are never cached (per-user data).
	Bypass []string `env:"CACHE_BYPASS" envDefault:"/users/,/positions,/midnight/"`
	// CORSOrigins lists the origins allowed to call the proxy (e.g. https://morpho.cp0x.com). When set,
	// CORS headers are sent for them only and any request carrying another Origin, or a cross-site
	// browser request without one, is refused with 403. Leave empty for local development only.
	CORSOrigins []string `env:"CORS_ORIGINS"`
}

type Cache struct {
	// TTL is a safety net only: the refresher rewrites entries every Refresh.Interval,
	// so an entry is served stale for at most TTL if the upstream is down.
	TTL time.Duration `env:"CACHE_TTL" envDefault:"3h"`
	// TrackKeep is how long a request keeps being refreshed after the frontend last asked for it.
	TrackKeep time.Duration `env:"CACHE_TRACK_KEEP" envDefault:"24h"`
}

type Refresh struct {
	Interval    time.Duration `env:"REFRESH_INTERVAL"    envDefault:"30m"`
	Concurrency int           `env:"REFRESH_CONCURRENCY" envDefault:"4"`
	// Retries per request on 429/5xx/network errors during a refresh round.
	Retries int `env:"REFRESH_RETRIES" envDefault:"3"`
	// Seed pre-warms everything the frontend's market/vault directories need
	// (lists, per-market state/apy/tokens/prices) so even the first visitor is served from cache.
	Seed bool `env:"REFRESH_SEED" envDefault:"true"`
	// OnStart runs a full refresh right after boot (otherwise only on the first tick).
	OnStart bool `env:"REFRESH_ON_START" envDefault:"true"`
}

// Redis is optional: with an empty URL the proxy keeps the cache in process memory.
type Redis struct {
	URL      string `env:"REDIS_URL"`
	PoolSize int    `env:"REDIS_POOL_SIZE" envDefault:"20"`
}

func New() (*Config, error) {
	cfg, err := env.ParseAs[Config]()
	if err != nil {
		return nil, fmt.Errorf("config - env.ParseAs: %w", err)
	}

	if cfg.Morpho.UpstreamURL == "" {
		if cfg.Morpho.APIKey != "" {
			cfg.Morpho.UpstreamURL = privateUpstream
		} else {
			cfg.Morpho.UpstreamURL = publicUpstream
		}
	}

	if cfg.Uth.APIKey == "" {
		cfg.Uth.APIKey = cfg.Uth.LegacyAPIKey
	}
	if cfg.Uth.RPS <= 0 || cfg.Uth.Burst < 1 {
		return nil, fmt.Errorf("config - UTH_RPS must be > 0 and UTH_BURST >= 1")
	}

	if cfg.Refresh.Concurrency < 1 {
		return nil, fmt.Errorf("config - REFRESH_CONCURRENCY must be >= 1")
	}
	if cfg.Morpho.RPS <= 0 || cfg.Morpho.Burst < 1 {
		return nil, fmt.Errorf("config - UPSTREAM_RPS must be > 0 and UPSTREAM_BURST >= 1")
	}

	return &cfg, nil
}
