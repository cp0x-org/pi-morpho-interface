package v1

import (
	"regexp"

	"github.com/gofiber/fiber/v3"

	"app/internal/services"
	"app/pkg/logger"
)

var (
	chainIDPattern = regexp.MustCompile(`^[0-9]{1,12}$`)
	addressPattern = regexp.MustCompile(`^0x[0-9a-fA-F]{40}$`)
)

// UthHandler serves the two UTH routes the frontend uses. Nothing else is forwarded,
// so the key cannot be spent on arbitrary UTH endpoints through this proxy.
type UthHandler struct {
	uth services.UthOracle
	l   logger.Interface
}

func NewUthHandler(u services.UthOracle, l logger.Interface) *UthHandler {
	return &UthHandler{uth: u, l: l}
}

// Status tells the frontend whether to offer the Oracle Structure tab.
func (h *UthHandler) Status(c fiber.Ctx) error {
	return c.JSON(fiber.Map{"apiKeyConfigured": h.uth.Configured()})
}

// Oracle answers GET {prefix}/oracles/:chainId/:address with the upstream's status, body and Retry-After.
func (h *UthHandler) Oracle(c fiber.Ctx) error {
	chainID, address := c.Params("chainId"), c.Params("address")
	if !chainIDPattern.MatchString(chainID) || !addressPattern.MatchString(address) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "invalid chain id or oracle address"})
	}
	if !h.uth.Configured() {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{"error": "UTH API key is not configured"})
	}

	resp, err := h.uth.Oracle(c.Context(), chainID, address)
	if err != nil {
		h.l.Error("uth - oracle %s/%s: %v", chainID, address, err)
		return c.Status(fiber.StatusBadGateway).JSON(fiber.Map{"error": "upstream request failed"})
	}

	c.Set(fiber.HeaderCacheControl, "no-store")
	if resp.ContentType != "" {
		c.Set(fiber.HeaderContentType, resp.ContentType)
	}
	if resp.RetryAfter != "" {
		c.Set(fiber.HeaderRetryAfter, resp.RetryAfter)
	}
	return c.Status(resp.Status).Send(resp.Body)
}
