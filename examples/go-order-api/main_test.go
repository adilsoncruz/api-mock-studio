package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	mockplatform "github.com/org/scenario-mock-platform/sdks/go-http"
)

func TestOrderAPI_WithGoSDKDependency(t *testing.T) {
	var mu sync.Mutex
	var recordedHistory []map[string]any

	// 1. Mock API Server (/resolve + /telemetry)
	mockAPI := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/resolve":
			var body map[string]any
			_ = json.NewDecoder(r.Body).Decode(&body)
			reqInfo, _ := body["request"].(map[string]any)
			path, _ := reqInfo["path"].(string)

			w.Header().Set("Content-Type", "application/json")
			if path == "/v1/payments/authorize" {
				mu.Lock()
				recordedHistory = append(recordedHistory, map[string]any{
					"executionMode": "MOCKED",
					"endpoint":      path,
				})
				mu.Unlock()
				_ = json.NewEncoder(w).Encode(map[string]any{
					"matched": true,
					"response": map[string]any{
						"status":  201,
						"headers": map[string]string{"Content-Type": "application/json"},
						"body":    map[string]any{"status": "APPROVED_MOCK", "provider": "PIX"},
					},
				})
				return
			}
			_ = json.NewEncoder(w).Encode(map[string]any{"matched": false})

		case "/telemetry":
			var ev map[string]any
			_ = json.NewDecoder(r.Body).Decode(&ev)
			mu.Lock()
			recordedHistory = append(recordedHistory, ev)
			mu.Unlock()
			w.WriteHeader(http.StatusAccepted)
		}
	}))
	defer mockAPI.Close()

	// 2. Real Upstream Shipping API
	realShippingAPI := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"carrier":"SEDEX","price":24.50,"source":"REAL_API"}`))
	}))
	defer realShippingAPI.Close()

	// 3. Order API Consumer with Go SDK
	sdkCfg := mockplatform.SDKConfig{
		PlatformURL:   mockAPI.URL,
		APIKey:        "order-api-key",
		ServiceName:   "go-order-api",
		AlwaysTryMock: true,
		Fallback:      mockplatform.FallbackMockThenReal,
	}
	orderSrv := httptest.NewServer(NewOrderHandler(sdkCfg, realShippingAPI.URL, realShippingAPI.URL))
	defer orderSrv.Close()

	// 4. Execute POST /orders with X-Scenario-Id
	req, _ := http.NewRequest(http.MethodPost, orderSrv.URL+"/orders", nil)
	req.Header.Set("X-Scenario-Id", "scn_checkout_pix")
	req.Header.Set("X-Execution-Id", "exec_order_go_01")

	resp, err := http.DefaultClient.Do(req)
	if err != nil || resp.StatusCode != http.StatusCreated {
		t.Fatalf("expected 201 Created, got status=%v err=%v", resp.StatusCode, err)
	}
	defer resp.Body.Close()

	var result map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&result)
	if result["orderStatus"] != "CREATED" {
		t.Fatalf("expected orderStatus=CREATED, got %v", result["orderStatus"])
	}

	time.Sleep(40 * time.Millisecond)

	mu.Lock()
	defer mu.Unlock()
	if len(recordedHistory) < 3 {
		t.Fatalf("expected 3 execution steps (INBOUND_ENTRY, MOCKED, REAL_CALL), got %d", len(recordedHistory))
	}
}
