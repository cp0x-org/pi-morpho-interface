package cache

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"time"

	"github.com/redis/go-redis/v9"

	"app/internal/entities"
	"app/internal/repo"
)

const (
	respPrefix = "morpho:resp:"
	trackedKey = "morpho:tracked" // sorted set, score = unix time of the last client request
)

// Redis keeps the cache outside the process, so it survives restarts and can be shared
// between several proxy instances.
type Redis struct {
	rdb *redis.Client
}

var _ repo.ResponseCache = (*Redis)(nil)

func NewRedis(rdb *redis.Client) *Redis { return &Redis{rdb: rdb} }

func (r *Redis) Get(ctx context.Context, key string) (entities.Response, bool, error) {
	raw, err := r.rdb.Get(ctx, respPrefix+key).Bytes()
	if errors.Is(err, redis.Nil) {
		return entities.Response{}, false, nil
	}
	if err != nil {
		return entities.Response{}, false, fmt.Errorf("cache - Redis - Get: %w", err)
	}

	var resp entities.Response
	if err = json.Unmarshal(raw, &resp); err != nil {
		// corrupted entry: report a miss so it gets overwritten
		return entities.Response{}, false, nil
	}
	return resp, true, nil
}

func (r *Redis) Set(ctx context.Context, key string, resp entities.Response, ttl time.Duration) error {
	raw, err := json.Marshal(resp)
	if err != nil {
		return fmt.Errorf("cache - Redis - Set - marshal: %w", err)
	}
	if err = r.rdb.Set(ctx, respPrefix+key, raw, ttl).Err(); err != nil {
		return fmt.Errorf("cache - Redis - Set: %w", err)
	}
	return nil
}

func (r *Redis) Track(ctx context.Context, key string, at time.Time) error {
	// ZADD GT keeps the newest timestamp per key.
	err := r.rdb.ZAddGT(ctx, trackedKey, redis.Z{Score: float64(at.Unix()), Member: key}).Err()
	if err != nil {
		return fmt.Errorf("cache - Redis - Track: %w", err)
	}
	return nil
}

func (r *Redis) Tracked(ctx context.Context, since time.Time) ([]string, error) {
	keys, err := r.rdb.ZRangeByScore(ctx, trackedKey, &redis.ZRangeBy{
		Min: strconv.FormatInt(since.Unix(), 10),
		Max: "+inf",
	}).Result()
	if err != nil {
		return nil, fmt.Errorf("cache - Redis - Tracked: %w", err)
	}
	return keys, nil
}

func (r *Redis) Prune(ctx context.Context, before time.Time) error {
	// Response entries expire on their own TTL; only the tracking set needs pruning.
	err := r.rdb.ZRemRangeByScore(ctx, trackedKey, "-inf", "("+strconv.FormatInt(before.Unix(), 10)).Err()
	if err != nil {
		return fmt.Errorf("cache - Redis - Prune: %w", err)
	}
	return nil
}
