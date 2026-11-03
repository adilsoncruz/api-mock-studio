package matcher

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/org/scenario-mock-platform/proxy/internal/cache"
	"github.com/org/scenario-mock-platform/proxy/internal/normalize"
)

type MatchResult struct {
	Matched  bool
	MockID   string
	Response *MockResponse
}

type MockResponse struct {
	StatusCode int
	Headers    http.Header
	Body       []byte
	Delay      time.Duration
}

type Engine struct {
	localCache *cache.LocalCache
}

func NewEngine(localCache *cache.LocalCache) *Engine {
	return &Engine{localCache: localCache}
}

func (e *Engine) Match(_ context.Context, req *normalize.ProxyRequest) (*MatchResult, error) {
	if req.ScenarioID == "" {
		return &MatchResult{Matched: false}, nil
	}

	snap := e.localCache.GetSnapshot()
	if snap == nil || len(snap.Mocks) == 0 {
		return &MatchResult{Matched: false}, nil
	}

	reqPath := req.Path
	if reqPath == "" {
		reqPath = "/"
	}
	reqMethod := strings.ToUpper(req.Method)

	now := time.Now()

	for _, m := range snap.Mocks {
		// 1. Status check
		if m.Status != "Ativo" && m.Status != "ACTIVE" && m.Status != "" {
			continue
		}

		// 2. Expiration check
		if m.ExpiresAt != nil && m.ExpiresAt.Before(now) {
			continue
		}

		// 3. Scenario match
		if m.ScenarioID != req.ScenarioID {
			continue
		}

		// 4. Method match
		if strings.ToUpper(m.Method) != reqMethod {
			continue
		}

		// 5. Endpoint match (exact or prefix match)
		mockEndpoint := m.Endpoint
		if !strings.HasPrefix(mockEndpoint, "/") {
			mockEndpoint = "/" + mockEndpoint
		}
		if mockEndpoint != reqPath {
			continue
		}

		// Match found! Build MockResponse
		headers := make(http.Header)
		headers.Set("Content-Type", "application/json")
		headers.Set("X-Mock-Proxy-Resolved", m.ID)
		headers.Set("X-Scenario-Id", m.ScenarioID)

		for k, v := range m.Response.Headers {
			headers.Set(k, v)
		}

		status := m.Response.Status
		if status == 0 {
			status = http.StatusOK
		}

		var delay time.Duration
		if m.Response.DelayMs > 0 {
			delay = time.Duration(m.Response.DelayMs) * time.Millisecond
		}

		return &MatchResult{
			Matched: true,
			MockID:  m.ID,
			Response: &MockResponse{
				StatusCode: status,
				Headers:    headers,
				Body:       []byte(m.Response.Body),
				Delay:      delay,
			},
		}, nil
	}

	return &MatchResult{Matched: false}, nil
}
