package main

import (
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"

	mockplatform "github.com/org/scenario-mock-platform/sdks/go-http"
)

type OrderService struct {
	httpClient      *http.Client
	paymentsBaseURL string
	shippingBaseURL string
}

func NewOrderHandler(sdkCfg mockplatform.SDKConfig, paymentsBaseURL, shippingBaseURL string) http.Handler {
	svc := &OrderService{
		httpClient: &http.Client{
			Transport: mockplatform.NewOutboundTransport(sdkCfg),
		},
		paymentsBaseURL: paymentsBaseURL,
		shippingBaseURL: shippingBaseURL,
	}

	mux := http.NewServeMux()
	mux.HandleFunc("POST /orders", svc.handleCreateOrder)

	// Envolve o servidor HTTP com o InboundMiddleware do SDK Go
	return mockplatform.InboundMiddleware(sdkCfg, mux)
}

func (s *OrderService) handleCreateOrder(w http.ResponseWriter, r *http.Request) {
	// 1. Chamada para API de Pagamentos (Interceptada pelo SDK Go -> retorna Mock se estiver no cenário)
	payReq, _ := http.NewRequestWithContext(r.Context(), http.MethodPost, s.paymentsBaseURL+"/v1/payments/authorize", nil)
	payResp, err := s.httpClient.Do(payReq)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadGateway)
		return
	}
	defer payResp.Body.Close()
	payBytes, _ := io.ReadAll(payResp.Body)

	// 2. Chamada para API de Frete (Não mockada no cenário -> faz chamada real e registra REAL_CALL no histórico)
	shipReq, _ := http.NewRequestWithContext(r.Context(), http.MethodGet, s.shippingBaseURL+"/v1/shipping/calculate", nil)
	shipResp, err := s.httpClient.Do(shipReq)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadGateway)
		return
	}
	defer shipResp.Body.Close()
	shipBytes, _ := io.ReadAll(shipResp.Body)

	var payData, shipData any
	_ = json.Unmarshal(payBytes, &payData)
	_ = json.Unmarshal(shipBytes, &shipData)

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	_ = json.NewEncoder(w).Encode(map[string]any{
		"orderStatus": "CREATED",
		"payment":     payData,
		"shipping":    shipData,
	})
}

func main() {
	sdkCfg := mockplatform.SDKConfig{
		PlatformURL:   os.Getenv("MOCK_API_HOST"),
		APIKey:        os.Getenv("MOCK_API_KEY"),
		ServiceName:   "go-order-api",
		AlwaysTryMock: true,
		Fallback:      mockplatform.FallbackMockThenReal,
	}
	handler := NewOrderHandler(sdkCfg, "https://api.pagamentos.internal", "https://api.frete.internal")
	log.Println("Go Order API (with Scenario Mock SDK) listening on :8081")
	log.Fatal(http.ListenAndServe(":8081", handler))
}
