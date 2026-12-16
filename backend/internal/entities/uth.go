package entities

// UthResponse is an answer of the UTH (unvariant) oracle API, passed to the browser as is.
type UthResponse struct {
	Status      int
	ContentType string
	// RetryAfter is the upstream Retry-After header: UTH answers 202 while an oracle analysis is pending.
	RetryAfter string
	Body       []byte
}
