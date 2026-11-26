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

	// Case 4: No scenario header against a mock that requires cenario_pix
	req4 := &normalize.ProxyRequest{
		ScenarioID: "",
		Method:     "POST",
		Path:       "/v1/payments/authorize",
		Headers:    make(http.Header),
	}
	res4, _ := engine.Match(context.Background(), req4)
	if res4.Matched {
		t.Errorf("expected matched=false when scenarioId is empty but mock requires cenario_pix")
	}
}

func TestEngine_AllowedHostsAndNoScenario(t *testing.T) {
	localCache := cache.NewLocalCache()
	localCache.Update([]cache.MockDefinition{
		{
			ID:         "mock_global_payment",
			ScenarioID: "", // No scenario required!
			Method:     "POST",
			Endpoint:   "/v1/charge",
			Status:     "Ativo",
			Priority:   50,
			Response: cache.MockResponse{
				Status: 200,
				Body:   `{"status":"CHARGED_MOCK"}`,
			},
		},
		{
			ID:         "mock_specific_host",
			ScenarioID: "*", // Wildcard scenario
			Method:     "GET",
			Endpoint:   "/v1/rates",
			TargetHost: "api.exchange.com",
			Status:     "Ativo",
			Priority:   50,
			Response: cache.MockResponse{
				Status: 200,
				Body:   `{"rate":5.25}`,
			},
		},
	}, 1)

	// Engine configured with allowedHosts: *.payment.com, api.exchange.com
	engine := NewEngineWithAllowedHosts(localCache, []string{"*.payment.com", "api.exchange.com"})

	// Test 1: Egress request with NO scenario to an allowed host (api.payment.com) -> MATCH
	reqAllowed := &normalize.ProxyRequest{
		Direction:  normalize.DirectionEgress,
		Host:       "api.payment.com:443",
		ScenarioID: "",
		Method:     "POST",
		Path:       "/v1/charge",
	}
	res1, err := engine.Match(context.Background(), reqAllowed)
	if err != nil || !res1.Matched || res1.MockID != "mock_global_payment" {
		t.Fatalf("expected matched=true for allowed host, got matched=%v, mock=%s (err: %v)", res1.Matched, res1.MockID, err)
	}

	// Test 2: Egress request to a host NOT in allowedHosts -> DO NOT MATCH (pass through to real endpoint)
	reqDisallowed := &normalize.ProxyRequest{
		Direction:  normalize.DirectionEgress,
		Host:       "api.unauthorized-provider.com:443",
		ScenarioID: "",
		Method:     "POST",
		Path:       "/v1/charge",
	}
	res2, err := engine.Match(context.Background(), reqDisallowed)
	if err != nil || res2.Matched {
		t.Fatalf("expected matched=false for disallowed host, got matched=%v", res2.Matched)
	}

	// Test 3: Exact match allowed host (api.exchange.com) -> MATCH
	reqExchange := &normalize.ProxyRequest{
		Direction:  normalize.DirectionEgress,
		Host:       "api.exchange.com",
		ScenarioID: "",
		Method:     "GET",
		Path:       "/v1/rates",
	}
	res3, err := engine.Match(context.Background(), reqExchange)
	if err != nil || !res3.Matched || res3.MockID != "mock_specific_host" {
		t.Fatalf("expected matched=true for api.exchange.com, got matched=%v, mock=%s", res3.Matched, res3.MockID)
	}

	// Test 4: Ingress request -> allowedHosts is only for egress, so ingress matches regardless
	reqIngress := &normalize.ProxyRequest{
		Direction:  normalize.DirectionIngress,
		Host:       "localhost:8080",
		ScenarioID: "",
		Method:     "POST",
		Path:       "/v1/charge",
	}
	res4, err := engine.Match(context.Background(), reqIngress)
	if err != nil || !res4.Matched || res4.MockID != "mock_global_payment" {
		t.Fatalf("expected ingress to match mock_global_payment, got matched=%v", res4.Matched)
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

func TestEngine_DynamicMatchingRules(t *testing.T) {
	localCache := cache.NewLocalCache()
	localCache.Update([]cache.MockDefinition{
		{
			ID:         "mock_customer_pix",
			ScenarioID: "cenario_dinamico",
			Method:     "POST",
			Endpoint:   "/process",
			Status:     "Ativo",
			Priority:   50,
			MatchingGroups: []cache.MatchingRuleGroup{
				{
					ID:              "grp_customer",
					Name:            "Regra Document Type Customer",
					LogicalOperator: "AND",
					Conditions: []cache.MatchingCondition{
						{
							ID:            "c1",
							Source:        "BODY_JSONPATH",
							Field:         "document.type",
							Operator:      "EQUALS",
							ExpectedValue: "CUSTOMER",
							Weight:        30,
							Required:      true,
						},
					},
				},
			},
			Response: cache.MockResponse{
				Status: 200,
				Body:   `{"source":"MOCK_CUSTOMER"}`,
			},
		},
		{
			ID:         "mock_corporate_card",
			ScenarioID: "cenario_dinamico",
			Method:     "POST",
			Endpoint:   "/process",
			Status:     "Ativo",
			Priority:   50,
			MatchingGroups: []cache.MatchingRuleGroup{
				{
					ID:              "grp_corporate",
					Name:            "Regra Corporate",
					LogicalOperator: "AND",
					Conditions: []cache.MatchingCondition{
						{
							ID:            "c2",
							Source:        "BODY_JSONPATH",
							Field:         "document.type",
							Operator:      "EQUALS",
							ExpectedValue: "CORPORATE",
							Weight:        30,
							Required:      true,
						},
					},
				},
			},
			Response: cache.MockResponse{
				Status: 200,
				Body:   `{"source":"MOCK_CORPORATE"}`,
			},
		},
		{
			ID:         "mock_default_fallback",
			ScenarioID: "cenario_dinamico",
			Method:     "POST",
			Endpoint:   "/process",
			Status:     "Ativo",
			Priority:   10,
			// No matching groups = fallback (score 0)
			Response: cache.MockResponse{
				Status: 200,
				Body:   `{"source":"MOCK_FALLBACK"}`,
			},
		},
	}, 1)

	engine := NewEngine(localCache)

	// Test 1: Match CUSTOMER
	reqCustomer := &normalize.ProxyRequest{
		ScenarioID: "cenario_dinamico",
		Method:     "POST",
		Path:       "/process",
		Headers:    make(http.Header),
		Body:       []byte(`{"document": {"type": "CUSTOMER"}}`),
	}
	res1, err := engine.Match(context.Background(), reqCustomer)
	if err != nil || !res1.Matched || res1.MockID != "mock_customer_pix" {
		t.Fatalf("expected mock_customer_pix, got %+v (err: %v)", res1, err)
	}

	// Test 2: Match CORPORATE
	reqCorporate := &normalize.ProxyRequest{
		ScenarioID: "cenario_dinamico",
		Method:     "POST",
		Path:       "/process",
		Headers:    make(http.Header),
		Body:       []byte(`{"document": {"type": "CORPORATE"}}`),
	}
	res2, err := engine.Match(context.Background(), reqCorporate)
	if err != nil || !res2.Matched || res2.MockID != "mock_corporate_card" {
		t.Fatalf("expected mock_corporate_card, got %+v (err: %v)", res2, err)
	}

	// Test 3: Fallback when document.type is UNKNOWN
	reqUnknown := &normalize.ProxyRequest{
		ScenarioID: "cenario_dinamico",
		Method:     "POST",
		Path:       "/process",
		Headers:    make(http.Header),
		Body:       []byte(`{"document": {"type": "UNKNOWN"}}`),
	}
	res3, err := engine.Match(context.Background(), reqUnknown)
	if err != nil || !res3.Matched || res3.MockID != "mock_default_fallback" {
		t.Fatalf("expected fallback mock_default_fallback, got %+v (err: %v)", res3, err)
	}
}
