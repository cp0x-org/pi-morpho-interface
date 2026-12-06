// Package repo declares the storage and external-API interfaces used by services.
package repo

import (
	"context"
	"time"

	"app/internal/entities"
)

// ResponseCache stores upstream responses by cache key and remembers which keys the
// frontend asked for, so the refresher knows what to keep warm.
type ResponseCache interface {
	Get(ctx context.Context, key string) (entities.Response, bool, error)
	Set(ctx context.Context, key string, resp entities.Response, ttl time.Duration) error

	// Track records that key was requested by a client at the given time.
	Track(ctx context.Context, key string, at time.Time) error
	// Tracked lists keys requested at or after since.
	Tracked(ctx context.Context, since time.Time) ([]string, error)
	// Prune forgets keys last requested before the given time and drops expired entries.
	Prune(ctx context.Context, before time.Time) error
}

// Upstream performs a request against the Morpho REST API.
type Upstream interface {
	Do(ctx context.Context, req entities.Request) (entities.Response, error)
}
