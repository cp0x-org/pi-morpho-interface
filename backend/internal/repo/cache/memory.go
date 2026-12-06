// Package cache implements repo.ResponseCache in process memory and in Redis.
package cache

import (
	"context"
	"sync"
	"time"

	"app/internal/entities"
	"app/internal/repo"
)

type memoryEntry struct {
	resp    entities.Response
	expires time.Time
}

// Memory is the zero-dependency cache used when REDIS_URL is empty.
type Memory struct {
	mu      sync.RWMutex
	entries map[string]memoryEntry
	tracked map[string]time.Time
}

var _ repo.ResponseCache = (*Memory)(nil)

func NewMemory() *Memory {
	return &Memory{entries: map[string]memoryEntry{}, tracked: map[string]time.Time{}}
}

func (m *Memory) Get(_ context.Context, key string) (entities.Response, bool, error) {
	m.mu.RLock()
	e, ok := m.entries[key]
	m.mu.RUnlock()

	if !ok {
		return entities.Response{}, false, nil
	}
	if time.Now().After(e.expires) {
		m.mu.Lock()
		if cur, still := m.entries[key]; still && cur.expires.Equal(e.expires) {
			delete(m.entries, key)
		}
		m.mu.Unlock()
		return entities.Response{}, false, nil
	}

	return e.resp, true, nil
}

func (m *Memory) Set(_ context.Context, key string, resp entities.Response, ttl time.Duration) error {
	m.mu.Lock()
	m.entries[key] = memoryEntry{resp: resp, expires: time.Now().Add(ttl)}
	m.mu.Unlock()
	return nil
}

func (m *Memory) Track(_ context.Context, key string, at time.Time) error {
	m.mu.Lock()
	if prev, ok := m.tracked[key]; !ok || at.After(prev) {
		m.tracked[key] = at
	}
	m.mu.Unlock()
	return nil
}

func (m *Memory) Tracked(_ context.Context, since time.Time) ([]string, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	keys := make([]string, 0, len(m.tracked))
	for k, at := range m.tracked {
		if !at.Before(since) {
			keys = append(keys, k)
		}
	}
	return keys, nil
}

func (m *Memory) Prune(_ context.Context, before time.Time) error {
	now := time.Now()

	m.mu.Lock()
	defer m.mu.Unlock()

	for k, at := range m.tracked {
		if at.Before(before) {
			delete(m.tracked, k)
		}
	}
	for k, e := range m.entries {
		if now.After(e.expires) {
			delete(m.entries, k)
		}
	}
	return nil
}

// Len reports stored entries and tracked keys (for logs and tests).
func (m *Memory) Len() (entries, tracked int) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	return len(m.entries), len(m.tracked)
}
