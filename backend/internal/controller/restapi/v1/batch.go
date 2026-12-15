package v1

import (
	"encoding/json"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"

	"app/internal/entities"
	"app/internal/services/proxy"
)

type batchRequest struct {
	// Paths are upstream GET paths with their query, e.g. "/v0/blue/markets/1:0xabc/state".
	// The proxy prefix is accepted too.
	Paths []string `json:"paths"`
}

type batchResult struct {
	Status int                  `json:"status"`
	Cache  entities.CacheStatus `json:"cache,omitempty"`
	Age    *int                 `json:"age,omitempty"`
	Body   json.RawMessage      `json:"body,omitempty"`
}

type batchResponse struct {
	Results []batchResult `json:"results"`
}

// Batch answers several cacheable GETs in one round trip: {"paths":[...]} in,
// {"results":[{status, cache, age, body}]} out, in the same order.
func (h *Handler) Batch(c fiber.Ctx) error {
	var in batchRequest
	if err := json.Unmarshal(c.Body(), &in); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": fiber.Map{"message": "invalid batch body"}})
	}
	if len(in.Paths) == 0 || len(in.Paths) > proxy.BatchMaxItems {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": fiber.Map{"message": "a batch needs 1 to " + strconv.Itoa(proxy.BatchMaxItems) + " paths"},
		})
	}

	reqs := make([]entities.Request, len(in.Paths))
	for i, raw := range in.Paths {
		path, query, _ := strings.Cut(raw, "?")
		path = h.upstreamPath(path)
		if !strings.HasPrefix(path, "/v") {
			// Leave it invalid (non-GET): HandleBatch answers 400 for it.
			reqs[i] = entities.Request{Path: path}
			continue
		}
		reqs[i] = entities.NewGet(path, query)
	}

	items := h.proxy.HandleBatch(c.Context(), reqs)
	out := batchResponse{Results: make([]batchResult, len(items))}
	for i, item := range items {
		r := batchResult{Status: item.Status, Cache: item.Cache}
		if !item.Response.FetchedAt.IsZero() {
			age := int(time.Since(item.Response.FetchedAt).Seconds())
			r.Age = &age
		}
		if body := item.Response.Body; len(body) > 0 {
			if json.Valid(body) {
				r.Body = body
			} else if encoded, err := json.Marshal(string(body)); err == nil {
				r.Body = encoded
			}
		}
		out.Results[i] = r
	}

	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(out)
}
