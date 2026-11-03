package matcher

import (
	"context"
	"net/http"
	"testing"
	"time"

	"github.com/org/scenario-mock-platform/proxy/internal/cache"
	"github.com/org/scenario-mock-platform/proxy/internal/normalize"
)

func TestEngine_Match(t *testing.T) {
	localCache := cache.NewLocalCache()
	localCache.Update([]cache.MockDefinition{
		{
			ID:         "mock_pix_123",
			ScenarioID: "cenario_pix",
			Method:     "POST",
			Endpoint:   "/v1/payments/authorize",
			Status:     "Ativo",
			Priority:   100,
			Response: cache.MockResponse{
				Status:  200,
				Headers: map[string]string{"Content-Type": "application/json"},
				Body:    `{"status":"MOCKED_PIX_APPROVED"}`,
			},
		},
	}, 1)

	engine := NewEngine(localCache)

	// Case 1: Matching scenario, method, endpoint
	req1 := &normalize.ProxyRequest{
		ScenarioID: "cenario_pix",
		Method:     "POST",
		Path:       "/v1/payments/authorize",
		Headers:    make(http.Header),
	}
	res1, err := engine.Match(context.Background(), req1)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !res1.Matched {
		t.Errorf("expected matched=true, got false")
	}
	if res1.MockID != "mock_pix_123" {
		t.Errorf("expected mock_pix_123, got %s", res1.MockID)
	}

	// Case 2: Different scenario
	req2 := &normalize.ProxyRequest{
		ScenarioID: "cenario_outro",
		Method:     "POST",
		Path:       "/v1/payments/authorize",
		Headers:    make(http.Header),
	}
	res2, err := engine.Match(context.Background(), req2)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if res2.Matched {
		t.Errorf("expected matched=false for different scenario")
	}

	// Case 3: Different method
	req3 := &normalize.ProxyRequest{
		ScenarioID: "cenario_pix",
		Method:     "GET",
		Path:       "/v1/payments/authorize",
		Headers:    make(http.Header),
	}
	res3, _ := engine.Match(context.Background(), req3)
	if res3.Matched {
		t.Errorf("expected matched=false for GET method")
	}

	// Case 4: No scenario header
	req4 := &normalize.ProxyRequest{
		ScenarioID: "",
		Method:     "POST",
		Path:       "/v1/payments/authorize",
		Headers:    make(http.Header),
	}
	res4, _ := engine.Match(context.Background(), req4)
	if res4.Matched {
		t.Errorf("expected matched=false when scenarioId is empty")
	}
}

func TestEngine_ExpiredMock(t *testing.T) {
	past := time.Now().Add(-1 * time.Hour)
	localCache := cache.NewLocalCache()
	localCache.Update([]cache.MockDefinition{
		{
			ID:         "mock_expired",
			ScenarioID: "cenario_pix",
			Method:     "POST",
			Endpoint:   "/v1/payments/authorize",
			Status:     "Ativo",
			ExpiresAt:  &past,
		},
	}, 1)

	engine := NewEngine(localCache)
	req := &normalize.ProxyRequest{
		ScenarioID: "cenario_pix",
		Method:     "POST",
		Path:       "/v1/payments/authorize",
	}
	res, _ := engine.Match(context.Background(), req)
	if res.Matched {
		t.Errorf("expected expired mock to not match")
	}
}
