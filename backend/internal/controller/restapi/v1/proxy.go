// Package v1 contains the HTTP handlers.
package v1

import (
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"

	"app/internal/entities"
	"app/internal/services"
	"app/pkg/logger"
)

type Handler struct {
	proxy  services.Proxy
	prefix string
	l      logger.Interface
}

func NewHandler(p services.Proxy, prefix string, l logger.Interface) *Handler {
	return &Handler{proxy: p, prefix: strings.TrimSuffix(prefix, "/"), l: l}
}

// Proxy forwards the request to Morpho, transparently: same path (minus the prefix), same
// query, same body; the answer keeps its status, content type and body byte for byte.
func (h *Handler) Proxy(c fiber.Ctx) error {
	req := entities.Request{
		Method:      c.Method(),
		Path:        h.upstreamPath(c.Path()),
		RawQuery:    string(c.Request().URI().QueryString()),
		Body:        c.Body(),
		ContentType: c.Get(fiber.HeaderContentType),
	}

	resp, status, err := h.proxy.Handle(c.Context(), req)
	if err != nil {
		h.l.Error("proxy - %s: %v", req, err)
		return c.Status(fiber.StatusBadGateway).JSON(fiber.Map{
			"error": fiber.Map{"message": "upstream request failed"},
		})
	}

	c.Set("X-Cache", string(status))
	if !resp.FetchedAt.IsZero() {
		c.Set(fiber.HeaderAge, strconv.Itoa(int(time.Since(resp.FetchedAt).Seconds())))
	}
	if resp.ContentType != "" {
		c.Set(fiber.HeaderContentType, resp.ContentType)
	}

	return c.Status(resp.Status).Send(resp.Body)
}

func (h *Handler) upstreamPath(path string) string {
	if h.prefix == "" {
		return path
	}
	switch {
	case path == h.prefix:
		return "/"
	case strings.HasPrefix(path, h.prefix+"/"):
		return strings.TrimPrefix(path, h.prefix)
	default:
		return path
	}
}
