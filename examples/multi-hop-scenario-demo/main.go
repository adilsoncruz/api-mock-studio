package main

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"time"
)

const (
	ProxyURL           = "http://localhost:8085"
	CheckoutPort       = ":3000"
	PaymentPort        = ":8082"
	StockPort          = ":8083"
	FraudPort          = ":8084" // Not started so fraud is strictly mocked
	AcquirerPort       = ":8086" // Not started so acquirer is strictly mocked
)

func generateDemoTraceID() string {
	b := make([]byte, 4)
	_, _ = rand.Read(b)
	return fmt.Sprintf("trace-%s", hex.EncodeToString(b))
}

func createProxiedClient(proxyStr string) *http.Client {
	pURL, err := url.Parse(proxyStr)
	if err != nil {
		log.Fatalf("Invalid proxy URL: %v", err)
	}
	return &http.Client{
		Timeout: 5 * time.Second,
		Transport: &http.Transport{
			Proxy: http.ProxyURL(pURL),
		},
	}
}

// 1. Serviço Real de Estoque (Porta 8083)
func startStockService() {
	mux := http.NewServeMux()
	mux.HandleFunc("/v1/estoque/", func(w http.ResponseWriter, r *http.Request) {
		traceID := r.Header.Get("X-Trace-Id")
		log.Printf("[StockService:8083] -> Real Stock Check for %s (Trace: %s, Chamada REAL atendida)", r.URL.Path, traceID)
		w.Header().Set("Content-Type", "application/json")
		if traceID != "" {
			w.Header().Set("X-Trace-Id", traceID)
		}
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"sku":        "PROD_IPHONE_15",
			"status":     "REAL_ESTOQUE_CONFIRMADO",
			"disponivel": true,
			"armazem":    "CD_SAO_PAULO_REAL",
			"atendidoEm": time.Now().Format(time.RFC3339),
			"traceId":    traceID,
		})
	})

	log.Println("[Multi-Hop Demo] Stock Service running on :8083 (REAL API)")
	if err := http.ListenAndServe(StockPort, mux); err != nil {
		log.Printf("Stock service error: %v", err)
	}
}

// 2. Serviço Intermediário de Pagamento (Porta 8082) - recebe cenário e chama a Adquirente downstream
func startPaymentService(proxyClient *http.Client) {
	mux := http.NewServeMux()
	mux.HandleFunc("/v1/pagamentos/processar", func(w http.ResponseWriter, r *http.Request) {
		scenarioID := r.Header.Get("X-Scenario-Id")
		traceID := r.Header.Get("X-Trace-Id")
		if traceID == "" {
			traceID = r.Header.Get("X-Correlation-Id")
		}
		if traceID == "" {
			traceID = generateDemoTraceID()
		}
		log.Printf("[PaymentService:8082] -> Received payment request. Scenario: %q, Trace: %q. Calling downstream Acquirer...", scenarioID, traceID)

		// Chama o serviço downstream de Adquirente na porta 8086 via Mock Proxy repassando o cenário e trace
		acquirerPayload := map[string]interface{}{
			"valor": 4500.00,
			"metodo": "PIX",
		}
		bodyBytes, _ := json.Marshal(acquirerPayload)

		downstreamReq, _ := http.NewRequestWithContext(
			r.Context(),
			http.MethodPost,
			"http://localhost:8086/v1/adquirente/autorizar",
			bytes.NewReader(bodyBytes),
		)
		downstreamReq.Header.Set("Content-Type", "application/json")
		if scenarioID != "" {
			downstreamReq.Header.Set("X-Scenario-Id", scenarioID)
		}
		downstreamReq.Header.Set("X-Trace-Id", traceID)
		downstreamReq.Header.Set("X-Parent-Endpoint", "/v1/pagamentos/processar")
		downstreamReq.Header.Set("X-Origin-Api", "api_pagamento")

		resp, err := proxyClient.Do(downstreamReq)
		var acquirerResult map[string]interface{}
		if err != nil {
			acquirerResult = map[string]interface{}{"error": err.Error()}
		} else {
			defer resp.Body.Close()
			respBytes, _ := io.ReadAll(resp.Body)
			_ = json.Unmarshal(respBytes, &acquirerResult)
		}

		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("X-Trace-Id", traceID)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"paymentId":          "pay_real_9988",
			"paymentStatus":      "CONFIRMED",
			"traceId":            traceID,
			"downstreamAcquirer": acquirerResult,
		})
	})

	log.Println("[Multi-Hop Demo] Payment Service running on :8082 (Repassa cenário downstream)")
	if err := http.ListenAndServe(PaymentPort, mux); err != nil {
		log.Printf("Payment service error: %v", err)
	}
}

// 3. Orquestrador de Checkout (Porta 3000) - faz as 3 chamadas via proxy
func startCheckoutService(proxyClient *http.Client) {
	mux := http.NewServeMux()
	mux.HandleFunc("/checkout", func(w http.ResponseWriter, r *http.Request) {
		scenarioID := r.Header.Get("X-Scenario-Id")
		traceID := r.Header.Get("X-Trace-Id")
		if traceID == "" {
			traceID = r.Header.Get("X-Correlation-Id")
		}
		if traceID == "" {
			traceID = generateDemoTraceID()
		}

		log.Printf("[CheckoutService:3000] ===================================================")
		log.Printf("[CheckoutService:3000] Inbound /checkout with Scenario: %q, Trace: %q", scenarioID, traceID)

		// ETAPA 1: Chamada Real ao Estoque (não mockado no cenário)
		log.Println("[CheckoutService:3000] Step 1 -> GET http://localhost:8083/v1/estoque/PROD_IPHONE_15 (Real Passthrough)")
		stockReq, _ := http.NewRequestWithContext(r.Context(), http.MethodGet, "http://localhost:8083/v1/estoque/PROD_IPHONE_15", nil)
		if scenarioID != "" {
			stockReq.Header.Set("X-Scenario-Id", scenarioID)
		}
		stockReq.Header.Set("X-Trace-Id", traceID)
		stockResp, err := proxyClient.Do(stockReq)
		var stockData map[string]interface{}
		if err == nil {
			defer stockResp.Body.Close()
			b, _ := io.ReadAll(stockResp.Body)
			_ = json.Unmarshal(b, &stockData)
		}

		// ETAPA 2: Chamada ao Antifraude (MOCKADO no cenário)
		log.Println("[CheckoutService:3000] Step 2 -> POST http://localhost:8084/v1/antifraude/analisar (Mockado)")
		fraudPayload, _ := json.Marshal(map[string]interface{}{
			"cpf":   "123.456.789-00",
			"valor": 4500.00,
		})
		fraudReq, _ := http.NewRequestWithContext(r.Context(), http.MethodPost, "http://localhost:8084/v1/antifraude/analisar", bytes.NewReader(fraudPayload))
		fraudReq.Header.Set("Content-Type", "application/json")
		if scenarioID != "" {
			fraudReq.Header.Set("X-Scenario-Id", scenarioID)
		}
		fraudReq.Header.Set("X-Trace-Id", traceID)
		fraudResp, err := proxyClient.Do(fraudReq)
		var fraudData map[string]interface{}
		if err == nil {
			defer fraudResp.Body.Close()
			b, _ := io.ReadAll(fraudResp.Body)
			_ = json.Unmarshal(b, &fraudData)
		}

		// ETAPA 3: Chamada ao Pagamento (Repassa cenário -> chama Adquirente downstream que é MOCKADA)
		log.Println("[CheckoutService:3000] Step 3 -> POST http://localhost:8082/v1/pagamentos/processar (Repassa cenário)")
		payPayload, _ := json.Marshal(map[string]interface{}{
			"orderId": "order_multihop_777",
			"valor":   4500.00,
		})
		payReq, _ := http.NewRequestWithContext(r.Context(), http.MethodPost, "http://localhost:8082/v1/pagamentos/processar", bytes.NewReader(payPayload))
		payReq.Header.Set("Content-Type", "application/json")
		if scenarioID != "" {
			payReq.Header.Set("X-Scenario-Id", scenarioID)
		}
		payReq.Header.Set("X-Trace-Id", traceID)
		payResp, err := proxyClient.Do(payReq)
		var payData map[string]interface{}
		if err == nil {
			defer payResp.Body.Close()
			b, _ := io.ReadAll(payResp.Body)
			_ = json.Unmarshal(b, &payData)
		}

		log.Printf("[CheckoutService:3000] All 3 steps executed! Returning consolidated response.")
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("X-Trace-Id", traceID)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"orderStatus": "ORDER_PROCESSED_SUCCESSFULLY",
			"scenarioId":  scenarioID,
			"traceId":     traceID,
			"stepsSummary": map[string]interface{}{
				"step1_estoque": map[string]interface{}{
					"natureza": "CHAMADA_REAL_PASSTHROUGH",
					"endpoint": "GET /v1/estoque/PROD_IPHONE_15",
					"response": stockData,
				},
				"step2_antifraude": map[string]interface{}{
					"natureza": "MOCK_INTERCEPTADO",
					"endpoint": "POST /v1/antifraude/analisar",
					"response": fraudData,
				},
				"step3_pagamento_multi_hop": map[string]interface{}{
					"natureza": "REPASSE_CENARIO_DOWNSTREAM",
					"endpoint": "POST /v1/pagamentos/processar -> POST /v1/adquirente/autorizar (Mockado)",
					"response": payData,
				},
			},
		})
	})

	log.Println("[Multi-Hop Demo] Checkout Orchestrator running on :3000")
	if err := http.ListenAndServe(CheckoutPort, mux); err != nil {
		log.Printf("Checkout service error: %v", err)
	}
}

func main() {
	proxyClient := createProxiedClient(ProxyURL)

	go startStockService()
	go startPaymentService(proxyClient)

	// Keep main thread alive running Checkout service
	startCheckoutService(proxyClient)
}
