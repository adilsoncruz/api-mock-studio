package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/org/scenario-mock-platform/api/internal/domain"
	"github.com/org/scenario-mock-platform/api/pkg/studio"
)

func TestServer_EndToEndScenarioAndMockResolution(t *testing.T) {
	handler, err := studio.NewHandler(studio.Options{
		Config: studio.Config{StorageType: "memory"},
	})
	if err != nil {
		t.Fatalf("failed to create studio handler: %v", err)
	}
	ts := httptest.NewServer(handler)
	defer ts.Close()

	// 0. Healthcheck Probe (/healthz)
	healthResp, err := http.Get(ts.URL + "/healthz")
	if err != nil || healthResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 OK on GET /healthz, got status=%v err=%v", healthResp.StatusCode, err)
	}
	healthResp.Body.Close()

	// 1. Create a Scenario
	scenarioPayload := map[string]any{
		"id":          "scn_e2e_checkout",
		"name":        "E2E Checkout PIX",
		"description": "Cenário de teste integrado da API Go",
		"status":      "ACTIVE",
		"mocks":       []string{"mck_pix_201"},
	}
	scBody, _ := json.Marshal(scenarioPayload)
	resp, err := http.Post(ts.URL+"/scenarios", "application/json", bytes.NewReader(scBody))
	if err != nil || resp.StatusCode != http.StatusCreated {
		t.Fatalf("expected 201 Created on POST /scenarios, got status=%v err=%v", resp.StatusCode, err)
	}
	resp.Body.Close()

	// 2. Publish Scenario (verifies version increment and immutability)
	pubResp, err := http.Post(ts.URL+"/scenarios/scn_e2e_checkout/publish", "application/json", nil)
	if err != nil || pubResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 OK on POST /scenarios/{id}/publish, got %v", pubResp.StatusCode)
	}
	var publishedScenario domain.Scenario
	_ = json.NewDecoder(pubResp.Body).Decode(&publishedScenario)
	pubResp.Body.Close()
	if !publishedScenario.Immutable || publishedScenario.Version != 2 {
		t.Fatalf("expected published scenario to be Immutable=true and Version=2, got Immutable=%v Version=%d",
			publishedScenario.Immutable, publishedScenario.Version)
	}

	// 3. Create a Mock with dynamic JSONPath interpolation
	mockPayload := map[string]any{
		"id":         "mck_pix_201",
		"name":       "PIX Cobrança Criada",
		"scenarioId": "scn_e2e_checkout",
		"priority":   20,
		"retention":  "PERMANENT",
		"request": map[string]any{
			"host":   "api.pagamentos.internal",
			"method": "POST",
			"path": map[string]any{
				"matcher": "EXACT",
				"value":   "/v1/payments/authorize",
			},
			"bodyFields": map[string]any{
				"$.metodo": map[string]any{
					"matcher": "JSONPATH",
					"value":   "PIX",
				},
			},
		},
		"response": map[string]any{
			"status": 201,
			"headers": map[string]string{
				"Content-Type": "application/json",
			},
			"body": map[string]any{
				"chargeId":   "chg_pix_001",
				"clienteId":  "{{$.clienteId}}",
				"status":     "APPROVED",
				"scenarioId": "{{scenarioId}}",
			},
		},
	}
	mBody, _ := json.Marshal(mockPayload)
	mResp, err := http.Post(ts.URL+"/mocks", "application/json", bytes.NewReader(mBody))
	if err != nil || mResp.StatusCode != http.StatusCreated {
		t.Fatalf("expected 201 Created on POST /mocks, got %v", mResp.StatusCode)
	}
	mResp.Body.Close()

	// 4. Call POST /resolve (simulating an SDK intercepting an outbound call)
	resolvePayload := map[string]any{
		"scenarioId": "scn_e2e_checkout",
		"request": map[string]any{
			"host":   "api.pagamentos.internal",
			"method": "POST",
			"path":   "/v1/payments/authorize",
			"body": map[string]any{
				"clienteId": "cli-9090",
				"metodo":    "PIX",
			},
		},
	}
	rBody, _ := json.Marshal(resolvePayload)
	resResp, err := http.Post(ts.URL+"/resolve", "application/json", bytes.NewReader(rBody))
	if err != nil || resResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 OK on POST /resolve, got %v", resResp.StatusCode)
	}
	var resolution domain.ResolutionResult
	_ = json.NewDecoder(resResp.Body).Decode(&resolution)
	resResp.Body.Close()

	if !resolution.Matched {
		t.Fatalf("expected resolution.Matched=true, got false")
	}
	if resolution.SelectedMockID != "mck_pix_201" {
		t.Fatalf("expected SelectedMockID=mck_pix_201, got %s", resolution.SelectedMockID)
	}
	if resolution.Response == nil || resolution.Response.Status != 201 {
		t.Fatalf("expected response status 201, got %+v", resolution.Response)
	}
	respBodyMap, ok := resolution.Response.Body.(map[string]any)
	if !ok || respBodyMap["clienteId"] != "cli-9090" {
		t.Fatalf("expected dynamic interpolation clienteId=cli-9090, got %+v", resolution.Response.Body)
	}
}
