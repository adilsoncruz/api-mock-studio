package engine

import (
	"context"
	"testing"

	"github.com/org/scenario-mock-platform/api/internal/domain"
)

func TestDirectResponseEngine_DynamicInterpolationAndExecution(t *testing.T) {
	eng := NewDirectResponseEngine()

	def := domain.ResponseDefinition{
		Status: 201,
		Headers: map[string]string{
			"X-Echo-Scenario": "{{scenarioId}}",
			"X-Echo-Header":   "{{request.headers.x-correlation-id}}",
		},
		Body: map[string]any{
			"customerId":    "{{$.customer.id}}",
			"paymentMethod": "${$.payment.method}",
			"channel":       "{{request.query.channel}}",
			"fallbackField": "{{$.nonExistent || 'DEFAULT_TIER'}}",
		},
		Delay: &domain.DelayDefinition{
			Type:  domain.DelayFixed,
			Value: 5,
			Unit:  "MILLISECONDS",
		},
	}

	req := &domain.ResolveRequest{
		ScenarioID: "scn_checkout_pix",
		Request: domain.InterceptedCall{
			Host:   "api.payments.internal",
			Method: "POST",
			Path:   "/v1/payments",
			Query: map[string]string{
				"channel": "APP_IOS",
			},
			Headers: map[string]string{
				"X-Correlation-Id": "corr-998877",
			},
			Body: map[string]any{
				"customer": map[string]any{
					"id": "cust_42",
				},
				"payment": map[string]any{
					"method": "PIX",
				},
			},
		},
	}

	executed, err := eng.Execute(context.Background(), def, req)
	if err != nil {
		t.Fatalf("unexpected error executing response: %v", err)
	}

	if executed.Status != 201 {
		t.Fatalf("expected status 201, got %d", executed.Status)
	}
	if executed.AppliedDelay != 5 {
		t.Fatalf("expected appliedDelay 5ms, got %d", executed.AppliedDelay)
	}
	if executed.Headers["X-Echo-Scenario"] != "scn_checkout_pix" {
		t.Fatalf("expected X-Echo-Scenario=scn_checkout_pix, got %s", executed.Headers["X-Echo-Scenario"])
	}
	if executed.Headers["X-Echo-Header"] != "corr-998877" {
		t.Fatalf("expected X-Echo-Header=corr-998877, got %s", executed.Headers["X-Echo-Header"])
	}

	bodyMap, ok := executed.Body.(map[string]any)
	if !ok {
		t.Fatalf("expected body map[string]any, got %T", executed.Body)
	}
	if bodyMap["customerId"] != "cust_42" {
		t.Fatalf("expected customerId=cust_42, got %v", bodyMap["customerId"])
	}
	if bodyMap["paymentMethod"] != "PIX" {
		t.Fatalf("expected paymentMethod=PIX, got %v", bodyMap["paymentMethod"])
	}
	if bodyMap["channel"] != "APP_IOS" {
		t.Fatalf("expected channel=APP_IOS, got %v", bodyMap["channel"])
	}
	if bodyMap["fallbackField"] != "DEFAULT_TIER" {
		t.Fatalf("expected fallbackField=DEFAULT_TIER, got %v", bodyMap["fallbackField"])
	}
	if len(executed.InterpolatedVariables) < 5 {
		t.Fatalf("expected at least 5 interpolated variables recorded, got %d", len(executed.InterpolatedVariables))
	}
}
