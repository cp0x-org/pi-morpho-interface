// Package restapi wires the Fiber app: middleware, health endpoints and the proxy catch-all.
package restapi

import (
	"strings"

	"github.com/gofiber/fiber/v3"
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
	app.Get(strings.TrimSuffix(cfg.Proxy.Prefix, "/")+"/status", func(c fiber.Ctx) error {
		return c.JSON(fiber.Map{"privateApiKeyConfigured": strings.TrimSpace(cfg.Morpho.APIKey) != ""})
	})

	h := v1.NewHandler(p, cfg.Proxy.Prefix, l)
	app.All("/*", h.Proxy)
}
