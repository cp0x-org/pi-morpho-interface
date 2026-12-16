// Package services holds the business logic interfaces.
package services

import (
	"context"

	"app/internal/entities"
)

// Proxy answers client requests from the cache when it can and from the upstream otherwise.
type Proxy interface {
	// Handle serves a client request. GET requests outside the bypass list are cached.
	Handle(ctx context.Context, req entities.Request) (entities.Response, entities.CacheStatus, error)
	// Refresh fetches from the upstream unconditionally and stores a successful response.
	Refresh(ctx context.Context, req entities.Request) (entities.Response, error)
	// HandleBatch answers several cacheable GET requests at once, in request order.
	HandleBatch(ctx context.Context, reqs []entities.Request) []entities.BatchItem
}

// UthOracle reads oracle analyses from the UTH API with the server-side key.
type UthOracle interface {
	Configured() bool
	Oracle(ctx context.Context, chainID, address string) (entities.UthResponse, error)
}

// Warmer keeps the cache fresh on a schedule.
type Warmer interface {
	// Run blocks until ctx is cancelled, refreshing every interval.
	Run(ctx context.Context)
	// WarmOnce performs a single full refresh.
	WarmOnce(ctx context.Context) error
}
