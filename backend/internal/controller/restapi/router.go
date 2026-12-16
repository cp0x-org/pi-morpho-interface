// Package restapi wires the Fiber app: middleware, health endpoints and the proxy catch-all.
package restapi

import (
	"strings"

	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/compress"
	"github.com/gofiber/fiber/v3/middleware/cors"
	"github.com/gofiber/fiber/v3/middleware/healthcheck"
	"github.com/gofiber/fiber/v3/middleware/recover"
	"github.com/gofiber/fiber/v3/middleware/requestid"

	"app/config"
	v1 "app/internal/controller/restapi/v1"
	"app/internal/services"
	"app/pkg/logger"
)

func NewRouter(app *fiber.App, cfg *config.Config, p services.Proxy, uth services.UthOracle, l logger.Interface) {
	app.Use(recover.New())
	app.Use(requestid.New())
	// Morpho answers uncompressed; the market list alone is ~330 KB of JSON.
	app.Use(compress.New(compress.Config{Level: compress.LevelBestSpeed}))

	if len(cfg.Proxy.CORSOrigins) > 0 {
		app.Use(originGuard(cfg.Proxy.CORSOrigins))
		app.Use(cors.New(cors.Config{
			AllowOrigins: cfg.Proxy.CORSOrigins,
			AllowMethods: []string{fiber.MethodGet, fiber.MethodPost, fiber.MethodOptions},
			AllowHeaders: []string{fiber.HeaderContentType, fiber.HeaderAccept},
		}))
	}

	// /livez and /readyz
	app.Get(healthcheck.LivenessEndpoint, healthcheck.New())
	app.Get(healthcheck.ReadinessEndpoint, healthcheck.New())
	prefix := strings.TrimSuffix(cfg.Proxy.Prefix, "/")
	app.Get(prefix+"/status", func(c fiber.Ctx) error {
		// batch tells the frontend that POST {prefix}/batch exists (the plain nginx setup has no such route).
		return c.JSON(fiber.Map{"privateApiKeyConfigured": strings.TrimSpace(cfg.Morpho.APIKey) != "", "batch": true})
	})

	// UTH oracle API: only the two routes the frontend uses; the rest of the prefix is a 404, so it
	// does not fall through to the Morpho catch-all below.
	uthPrefix := strings.TrimSuffix(cfg.Uth.Prefix, "/")
	uh := v1.NewUthHandler(uth, l)
	app.Get(uthPrefix+"/status", uh.Status)
	app.Get(uthPrefix+"/oracles/:chainId/:address", uh.Oracle)
	app.All(uthPrefix, notFound)
	app.All(uthPrefix+"/*", notFound)

	h := v1.NewHandler(p, cfg.Proxy.Prefix, l)
	app.Post(prefix+"/batch", h.Batch)
	app.All("/*", h.Proxy)
}

func notFound(c fiber.Ctx) error {
	return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "not found"})
}

// originGuard refuses browser requests from anywhere but the allowed origins. CORS alone only stops
// a foreign page from reading the answer; the request (and the key-bearing upstream call behind it)
// would still run. Browsers send Origin on every cross-origin request; a same-origin GET may come
// without one, so then Sec-Fetch-Site decides. Requests with neither header (curl, health checks)
// pass: CORS cannot stop non-browser clients, the per-key rate limit bounds them instead.
func originGuard(allowed []string) fiber.Handler {
	set := make(map[string]struct{}, len(allowed))
	for _, o := range allowed {
		set[strings.TrimSuffix(strings.TrimSpace(o), "/")] = struct{}{}
	}
	return func(c fiber.Ctx) error {
		if origin := c.Get(fiber.HeaderOrigin); origin != "" {
			if _, ok := set[origin]; !ok {
				return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "origin not allowed"})
			}
			return c.Next()
		}
		if c.Get("Sec-Fetch-Site") == "cross-site" {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "origin not allowed"})
		}
		return c.Next()
	}
}
