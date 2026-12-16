package webapi

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"golang.org/x/time/rate"

	"app/internal/entities"
)

// An oracle analysis is a small JSON document; cap reads defensively.
const maxUthBody = 8 << 20

type UthOptions struct {
	UpstreamURL string
	APIKey      string
	Timeout     time.Duration
	// RPS/Burst bound the calls made with the key, whoever triggers them.
	RPS   float64
	Burst int
}

// Uth is the client of the UTH oracle API. The API key is attached here and only here:
// the browser talks to the proxy and never sees it.
type Uth struct {
	base    *url.URL
	apiKey  string
	client  *http.Client
	limiter *rate.Limiter
}

func NewUth(opts UthOptions) (*Uth, error) {
	base, err := url.Parse(opts.UpstreamURL)
	if err != nil || base.Scheme == "" || base.Host == "" {
		return nil, fmt.Errorf("webapi - NewUth - invalid upstream url %q", opts.UpstreamURL)
	}
	if opts.RPS <= 0 || opts.Burst < 1 {
		return nil, fmt.Errorf("webapi - NewUth - rps must be > 0 and burst >= 1")
	}

	return &Uth{
		base:    base,
		apiKey:  strings.TrimSpace(opts.APIKey),
		client:  &http.Client{Timeout: opts.Timeout},
		limiter: rate.NewLimiter(rate.Limit(opts.RPS), opts.Burst),
	}, nil
}

// Configured reports whether an API key is set; without one the oracle routes answer 503.
func (u *Uth) Configured() bool { return u.apiKey != "" }

// Oracle fetches GET {upstream}/oracles/{chainID}/{address}. The caller validates both values.
// Over the rate limit it answers 429 at once instead of queueing the browser.
func (u *Uth) Oracle(ctx context.Context, chainID, address string) (entities.UthResponse, error) {
	if !u.limiter.Allow() {
		return entities.UthResponse{
			Status:      http.StatusTooManyRequests,
			ContentType: "application/json",
			RetryAfter:  "1",
			Body:        []byte(`{"error":"too many oracle requests, retry shortly"}`),
		}, nil
	}

	target := *u.base
	target.Path = strings.TrimSuffix(u.base.Path, "/") + "/oracles/" + chainID + "/" + address
	target.RawQuery = ""

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodGet, target.String(), nil)
	if err != nil {
		return entities.UthResponse{}, fmt.Errorf("webapi - Uth - Oracle - new request: %w", err)
	}
	httpReq.Header.Set("Accept", "application/json")
	httpReq.Header.Set("User-Agent", "pi-morpho-proxy")
	httpReq.Header.Set("Authorization", "Bearer "+u.apiKey)

	resp, err := u.client.Do(httpReq)
	if err != nil {
		// url.Error carries the URL only, never the Authorization header
		return entities.UthResponse{}, fmt.Errorf("webapi - Uth - Oracle %s/%s: %w", chainID, address, err)
	}
	defer resp.Body.Close()

	data, err := io.ReadAll(io.LimitReader(resp.Body, maxUthBody))
	if err != nil {
		return entities.UthResponse{}, fmt.Errorf("webapi - Uth - Oracle - read body: %w", err)
	}

	return entities.UthResponse{
		Status:      resp.StatusCode,
		ContentType: resp.Header.Get("Content-Type"),
		RetryAfter:  resp.Header.Get("Retry-After"),
		Body:        data,
	}, nil
}
