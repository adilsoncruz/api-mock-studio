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

		// 6. TargetHost match (if specified, match against req.Host or URL)
		if m.TargetHost != "" && req.Host != "" {
			reqHostClean := strings.ToLower(strings.Split(req.Host, ":")[0])
			targetHostClean := strings.ToLower(strings.Split(m.TargetHost, ":")[0])
			if reqHostClean != targetHostClean && !strings.Contains(reqHostClean, targetHostClean) {
				continue
			}
		}

		// 7. Origin match (if specified, match against X-Origin-Api header)
		if m.OriginHost != "" || m.OriginApiID != "" {
			reqOrigin := strings.ToLower(strings.TrimSpace(req.Headers.Get("X-Origin-Api")))
			originHost := strings.ToLower(strings.TrimSpace(m.OriginHost))
			originApiId := strings.ToLower(strings.TrimSpace(m.OriginApiID))
			matchedOrigin := false
			if originHost != "" && (reqOrigin == originHost || strings.Contains(reqOrigin, originHost) || strings.Contains(originHost, reqOrigin)) {
				matchedOrigin = true
			}
			if originApiId != "" && (reqOrigin == originApiId || strings.Contains(reqOrigin, originApiId) || strings.Contains(originApiId, reqOrigin)) {
				matchedOrigin = true
			}
			if !matchedOrigin {
				continue
			}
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
