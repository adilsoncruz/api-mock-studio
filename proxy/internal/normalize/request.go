package normalize

import (
	"bytes"
	"io"
	"net/http"
	"strings"
	"time"
)

type Direction string

const (
	DirectionIngress Direction = "INGRESS"
	DirectionEgress  Direction = "EGRESS"
)

type ProxyRequest struct {
	Direction  Direction
	ProjectID  string
	ScenarioID string
	TraceID    string
	SessionID  string
	Method     string
	Scheme     string
	Host       string
	Path       string
	RawQuery   string
	Headers    http.Header
	Body       []byte
	StartedAt  time.Time
}

// Normalize extracts and standardizes request properties from an HTTP request.
func Normalize(r *http.Request, direction Direction, maxBodyBytes int64) (*ProxyRequest, error) {
	scheme := "http"
	if r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https" {
		scheme = "https"
	}

	host := r.Host
	if host == "" && r.URL != nil {
		host = r.URL.Host
	}

	path := r.URL.Path
	if path == "" {
		path = "/"
	}

	var bodyBytes []byte
	if r.Body != nil {
		var buf bytes.Buffer
		lr := io.LimitReader(r.Body, maxBodyBytes)
		_, err := buf.ReadFrom(lr)
		_ = r.Body.Close()
		if err != nil {
			return nil, err
		}
		bodyBytes = buf.Bytes()
		// Reassign r.Body so forwarders can read it
		r.Body = io.NopCloser(bytes.NewReader(bodyBytes))
	}

	// Clean hop-by-hop headers clone
	headers := make(http.Header)
	for k, v := range r.Header {
		headers[k] = v
	}

	return &ProxyRequest{
		Direction: direction,
		Method:    strings.ToUpper(r.Method),
		Scheme:    scheme,
		Host:      host,
		Path:      path,
		RawQuery:  r.URL.RawQuery,
		Headers:   headers,
		Body:      bodyBytes,
		StartedAt: time.Now(),
	}, nil
}
