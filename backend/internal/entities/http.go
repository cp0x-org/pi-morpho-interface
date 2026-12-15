// Package entities holds the business models shared by every layer.
package entities

import (
	"net/http"
	"net/url"
	"time"
)

// Request is an upstream-bound HTTP request, already stripped of the proxy prefix.
type Request struct {
	Method      string
	Path        string // e.g. /v0/blue/markets
	RawQuery    string // e.g. listed=true&limit=1000
	Body        []byte
	ContentType string
	// Background marks a request issued by the refresher rather than a waiting client. Background
	// requests wait out an upstream cooldown; foreground ones fail fast so the browser is not stalled.
	Background bool
}

// NewGet builds a GET request for the given path and raw query string.
func NewGet(path, rawQuery string) Request {
	return Request{Method: http.MethodGet, Path: path, RawQuery: rawQuery}
}

// CacheKey identifies the upstream resource independently of query-parameter order,
// so `?listed=true&limit=1000` and `?limit=1000&listed=true` share one entry.
func (r Request) CacheKey() string {
	if r.RawQuery == "" {
		return r.Path
	}

	values, err := url.ParseQuery(r.RawQuery)
	if err != nil {
		return r.Path + "?" + r.RawQuery
	}

	return r.Path + "?" + values.Encode() // Encode sorts by key
}

// String renders the request the way it is sent upstream (for logs).
func (r Request) String() string {
	if r.RawQuery == "" {
		return r.Method + " " + r.Path
	}
	return r.Method + " " + r.Path + "?" + r.RawQuery
}

// Response is what the upstream answered. Non-2xx answers are responses too, not errors:
// the proxy hands them to the browser unchanged.
type Response struct {
	Status      int
	ContentType string
	Body        []byte
	FetchedAt   time.Time
}

func (r Response) OK() bool { return r.Status >= 200 && r.Status < 300 }

// CacheStatus is reported to the client in the X-Cache header.
type CacheStatus string

const (
	CacheHit    CacheStatus = "HIT"
	CacheMiss   CacheStatus = "MISS"
	CacheBypass CacheStatus = "BYPASS"
)

// BatchItem is the answer to one GET of a batch. Status is the HTTP status the client should
// treat the item as having; Response is set only when the upstream (or the cache) answered.
type BatchItem struct {
	Status   int
	Response Response
	Cache    CacheStatus
}
