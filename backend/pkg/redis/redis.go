// Package redis builds a go-redis client from a URL.
package redis

import (
	"context"
	"fmt"

	"github.com/redis/go-redis/v9"
)

func New(ctx context.Context, url string, poolSize int) (*redis.Client, error) {
	opt, err := redis.ParseURL(url)
	if err != nil {
		return nil, fmt.Errorf("redis - parse url: %w", err)
	}

	opt.PoolSize = poolSize

	rdb := redis.NewClient(opt)
	if err = rdb.Ping(ctx).Err(); err != nil {
		return nil, fmt.Errorf("redis - ping: %w", err)
	}

	return rdb, nil
}
