package resolver

import (
	"testing"
	"time"

	"github.com/org/scenario-mock-platform/api/internal/domain"
)

func TestResolver_ThreeTierResolutionAndSpecificityScoring(t *testing.T) {
	svc := NewResolverService(DefaultWeights())
	now := time.Date(2026, 11, 2, 12, 0, 0, 0, time.UTC)
	future := now.Add(24 * time.Hour)
	past := now.Add(-1 * time.Hour)

	mocks := []domain.MockDefinition{
		{
			ID:         "mock_generic_wildcard",
			Name:       "Generic Payment Wildcard",
			ScenarioID: "scn_checkout",
			Priority:   10,
			Retention:  domain.RetentionPermanent,
			Request: domain.RequestMatcher{
				Host:   "api.payments.internal",
				Method: "POST",
				Path: &domain.FieldMatcher{
					Matcher: domain.MatcherWildcard,
					Value:   "/v1/payments*",
				},
			},
			Response: domain.ResponseDefinition{
				Status: 200,
				Body:   map[string]any{"source": "wildcard"},
			},
		},
		{
			ID:         "mock_specific_pix",
			Name:       "Specific PIX Payment Match",
			ScenarioID: "scn_checkout",
			Priority:   10,
			Retention:  domain.RetentionTTL,
			ExpiresAt:  &future,
			Request: domain.RequestMatcher{
				Host:   "api.payments.internal",
				Method: "POST",
				Path: &domain.FieldMatcher{
					Matcher: domain.MatcherExact,
					Value:   "/v1/payments/authorize",
				},
				Headers: map[string]domain.FieldMatcher{
					"X-Channel": {Matcher: domain.MatcherExact, Value: "MOBILE"},
				},
				BodyFields: map[string]domain.FieldMatcher{
					"$.payment.method": {Matcher: domain.MatcherJSONPath, Value: "PIX"},
				},
			},
			Response: domain.ResponseDefinition{
				Status: 201,
				Body:   map[string]any{"source": "specific_pix", "status": "APPROVED"},
			},
		},
		{
			ID:         "mock_expired_card",
			Name:       "Expired Card Mock",
			ScenarioID: "scn_checkout",
			Priority:   100,
			Retention:  domain.RetentionTTL,
			ExpiresAt:  &past,
			Request: domain.RequestMatcher{
				Host:   "api.payments.internal",
				Method: "POST",
				Path: &domain.FieldMatcher{
					Matcher: domain.MatcherExact,
					Value:   "/v1/payments/authorize",
				},
			},
			Response: domain.ResponseDefinition{
				Status: 500,
			},
		},
		{
			ID:         "mock_explicit_override",
			Name:       "Explicitly Bound Mock",
			ScenarioID: "scn_checkout",
			Priority:   1,
			Retention:  domain.RetentionPermanent,
			Request: domain.RequestMatcher{
				Host:   "api.payments.internal",
				Method: "POST",
			},
			Response: domain.ResponseDefinition{
				Status: 202,
				Body:   map[string]any{"source": "explicit_binding"},
			},
		},
	}

	scenario := &domain.Scenario{
		ID:      "scn_checkout",
		Name:    "Checkout PIX Flow",
		Version: 3,
		Status:  domain.ScenarioStatusPublished,
		Mocks: []string{
			"mock_generic_wildcard",
			"mock_specific_pix",
			"mock_expired_card",
			"mock_explicit_override",
		},
		Bindings: map[string]domain.ScenarioMockBinding{
			"integ_payment_explicit": {
				ScenarioID:     "scn_checkout",
				IntegrationID:  "integ_payment_explicit",
				ResolutionMode: domain.ResolutionModeExplicit,
				MockID:         "mock_explicit_override",
			},
		},
	}

	t.Run("1. Dynamic Match selects highest specificity score and skips expired mocks", func(t *testing.T) {
		req := domain.ResolveRequest{
			ScenarioID: "scn_checkout",
			Request: domain.InterceptedCall{
				Host:   "api.payments.internal",
				Method: "POST",
				Path:   "/v1/payments/authorize",
				Headers: map[string]string{
					"x-channel": "MOBILE",
				},
				Body: map[string]any{
					"payment": map[string]any{
						"method": "PIX",
					},
				},
			},
		}

		res := svc.Resolve(req, scenario, mocks, now)
		if !res.Matched {
			t.Fatalf("expected mock to match, got Matched=false")
		}
		if res.SelectedMockID != "mock_specific_pix" {
			t.Fatalf("expected SelectedMockID=mock_specific_pix, got %s", res.SelectedMockID)
		}
		if res.ResolutionMode != domain.ResolutionModeMatch {
			t.Fatalf("expected ResolutionMode=MATCH, got %s", res.ResolutionMode)
		}
		// PathExact (30) + Header (10) + JSONPath (20) = 60
		expectedScore := 60
		if res.Score != expectedScore {
			t.Fatalf("expected specificity score %d, got %d", expectedScore, res.Score)
		}
	})

	t.Run("2. Explicit Scenario Binding overrides dynamic matching with score 100", func(t *testing.T) {
		req := domain.ResolveRequest{
			ScenarioID:    "scn_checkout",
			IntegrationID: "integ_payment_explicit",
			Request: domain.InterceptedCall{
				Host:   "api.payments.internal",
				Method: "POST",
				Path:   "/v1/payments/authorize",
			},
		}

		res := svc.Resolve(req, scenario, mocks, now)
		if !res.Matched {
			t.Fatalf("expected explicit mock to match")
		}
		if res.SelectedMockID != "mock_explicit_override" {
			t.Fatalf("expected SelectedMockID=mock_explicit_override, got %s", res.SelectedMockID)
		}
		if res.ResolutionMode != domain.ResolutionModeExplicit {
			t.Fatalf("expected ResolutionMode=EXPLICIT, got %s", res.ResolutionMode)
		}
		if res.Score != 100 {
			t.Fatalf("expected Score=100 for explicit resolution, got %d", res.Score)
		}
	})

	t.Run("3. Deterministic tie-breaker orders by Priority DESC then MockID ASC", func(t *testing.T) {
		tieMocks := []domain.MockDefinition{
			{
				ID:        "mock_b",
				Name:      "Candidate B",
				Priority:  50,
				Retention: domain.RetentionPermanent,
				Request: domain.RequestMatcher{
					Host:   "api.shipping.internal",
					Method: "GET",
					Path:   &domain.FieldMatcher{Matcher: domain.MatcherExact, Value: "/quotes"},
				},
				Response: domain.ResponseDefinition{Status: 200},
			},
			{
				ID:        "mock_a",
				Name:      "Candidate A",
				Priority:  50,
				Retention: domain.RetentionPermanent,
				Request: domain.RequestMatcher{
					Host:   "api.shipping.internal",
					Method: "GET",
					Path:   &domain.FieldMatcher{Matcher: domain.MatcherExact, Value: "/quotes"},
				},
				Response: domain.ResponseDefinition{Status: 200},
			},
		}

		res := svc.Resolve(domain.ResolveRequest{
			Request: domain.InterceptedCall{
				Host:   "api.shipping.internal",
				Method: "GET",
				Path:   "/quotes",
			},
		}, nil, tieMocks, now)

		if !res.Matched || res.SelectedMockID != "mock_a" {
			t.Fatalf("expected deterministic tie-breaker to pick mock_a, got %s", res.SelectedMockID)
		}
		if res.ResolutionMode != domain.ResolutionModeGlobal {
			t.Fatalf("expected ResolutionMode=GLOBAL when scenario is nil, got %s", res.ResolutionMode)
		}
	})
}
