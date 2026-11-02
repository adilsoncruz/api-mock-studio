package mockplatform

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"
)

func TestGoSDK_InboundAndOutboundMockPlusRealCallTelemetry(t *testing.T) {
	var mu sync.Mutex
	var telemetryEvents []map[string]any

	// 1. Fake Mock Platform API (/resolve + /telemetry)
	mockPlatformSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/resolve":
			var body map[string]any
			_ = json.NewDecoder(r.Body).Decode(&body)
			reqMap, _ := body["request"].(map[string]any)
			path, _ := reqMap["path"].(string)

			w.Header().Set("Content-Type", "application/json")
			if path == "/v1/payments/authorize" {
				_ = json.NewEncoder(w).Encode(map[string]any{
					"matched": true,
					"response": map[string]any{
						"status": 201,
						"headers": map[string]string{
							"Content-Type": "application/json",
						},
						"body": map[string]any{
							"paymentId": "pay_mock_999",
							"status":    "APPROVED_BY_MOCK",
						},
					},
				})
				return
			}
			_ = json.NewEncoder(w).Encode(map[string]any{"matched": false})

		case "/telemetry":
			var ev map[string]any
			_ = json.NewDecoder(r.Body).Decode(&ev)
			mu.Lock()
			telemetryEvents = append(telemetryEvents, ev)
			mu.Unlock()
			w.WriteHeader(http.StatusAccepted)
		}
	}))
	defer mockPlatformSrv.Close()

	// 2. Real Upstream Shipping Service (not mocked in scenario -> should receive REAL_CALL with X-Scenario-Id)
	var realCallScenarioHeader string
	realShippingSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		realCallScenarioHeader = r.Header.Get(ScenarioHeader)
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"shippingQuote":19.90,"source":"REAL_UPSTREAM"}`))
	}))
	defer realShippingSrv.Close()

	sdkCfg := SDKConfig{
		PlatformURL: mockPlatformSrv.URL,
		APIKey:      "test-sdk-key",
		ServiceName: "order-service-go",
		Fallback:    FallbackMockThenReal,
	}

	httpClient := &http.Client{
		Transport: NewOutboundTransport(sdkCfg),
	}

	// 3. Consumer API Handler wrapped with InboundMiddleware
	consumerHandler := InboundMiddleware(sdkCfg, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Outbound Call 1: Mocked Payment
		req1, _ := http.NewRequestWithContext(r.Context(), http.MethodPost, realShippingSrv.URL+"/v1/payments/authorize", nil)
		resp1, err := httpClient.Do(req1)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		defer resp1.Body.Close()
		payBytes, _ := io.ReadAll(resp1.Body)

		// Outbound Call 2: Unmocked Shipping -> falls back to Real Upstream
		req2, _ := http.NewRequestWithContext(r.Context(), http.MethodGet, realShippingSrv.URL+"/v1/shipping/quote", nil)
		resp2, err := httpClient.Do(req2)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		defer resp2.Body.Close()
		shipBytes, _ := io.ReadAll(resp2.Body)

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusCreated)
		_, _ = w.Write([]byte(`{"payment":` + string(payBytes) + `,"shipping":` + string(shipBytes) + `}`))
	}))

	consumerSrv := httptest.NewServer(consumerHandler)
	defer consumerSrv.Close()

	// 4. Send Inbound Test Request with X-Scenario-Id and X-Execution-Id
	inReq, _ := http.NewRequest(http.MethodPost, consumerSrv.URL+"/orders", nil)
	inReq.Header.Set(ScenarioHeader, "scn_checkout_pix")
	inReq.Header.Set(ExecutionHeader, "exec_go_test_01")

	inResp, err := http.DefaultClient.Do(inReq)
	if err != nil || inResp.StatusCode != http.StatusCreated {
		t.Fatalf("expected 201 Created from consumer API, got %v err=%v", inResp.StatusCode, err)
	}
	inResp.Body.Close()

	// Allow async goroutine telemetry to flush
	time.Sleep(35 * time.Millisecond)

	if realCallScenarioHeader != "scn_checkout_pix" {
		t.Fatalf("expected X-Scenario-Id propagated to real upstream service, got %q", realCallScenarioHeader)
	}

	mu.Lock()
	defer mu.Unlock()
	if len(telemetryEvents) < 2 {
		t.Fatalf("expected at least 2 telemetry events (INBOUND_ENTRY + REAL_CALL), got %d", len(telemetryEvents))
	}
}
