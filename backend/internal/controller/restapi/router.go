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

func NewRouter(app *fiber.App, cfg *config.Config, p services.Proxy, l logger.Interface) {
	app.Use(recover.New())
	app.Use(requestid.New())
	// Morpho answers uncompressed; the market list alone is ~330 KB of JSON.
	app.Use(compress.New(compress.Config{Level: compress.LevelBestSpeed}))

	if len(cfg.Proxy.CORSOrigins) > 0 {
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

	h := v1.NewHandler(p, cfg.Proxy.Prefix, l)
	app.Post(prefix+"/batch", h.Batch)
	app.All("/*", h.Proxy)
}
