package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"strings"
	"time"
)

// Gera um Trace-ID único de 128 bits no padrão W3C (32 caracteres hexadecimais)
func generateTraceID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func getEnv(key, defaultVal string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return defaultVal
}

func main() {
	serviceNameFlag := flag.String("service", "", "Service name: checkout, estoque, or pagamentos")
	portFlag := flag.String("port", "", "Port to listen on (default from PORT or 8081)")
	flag.Parse()

	serviceName := *serviceNameFlag
	if serviceName == "" {
		serviceName = getEnv("SERVICE_NAME", "checkout")
	}

	port := *portFlag
	if port == "" {
		port = getEnv("PORT", "8081")
	}

	// URLs internas puras por DNS (porta padrão 80 HTTP, sem número de porta)
	estoqueURL := getEnv("API2_URL", "http://estoque.empresa.interno")
	pagamentosURL := getEnv("API3_URL", "http://pagamentos.empresa.interno")

	// HTTP client que roteia automaticamente pelo proxy transparente local (HTTP_PROXY=http://127.0.0.1:8085)
	httpClient := &http.Client{
		Timeout: 10 * time.Second,
		Transport: &http.Transport{
			Proxy: http.ProxyFromEnvironment,
		},
	}

	mux := http.NewServeMux()

	// Health check
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"status":  "UP",
			"service": serviceName,
			"host":    r.Host,
			"time":    time.Now().Format(time.RFC3339),
		})
	})

	switch strings.ToLower(serviceName) {
	case "checkout", "api1":
		registerCheckout(mux, httpClient, estoqueURL, pagamentosURL)
	case "estoque", "api2":
		registerEstoque(mux, httpClient, pagamentosURL)
	case "pagamentos", "api3":
		registerPagamentos(mux)
	default:
		log.Fatalf("Unknown service name: %q (must be checkout, estoque, or pagamentos)", serviceName)
	}

	addr := ":" + port
	log.Printf("[%s] Starting service on port %s (app internal port)", strings.ToUpper(serviceName), addr)
	if err := http.ListenAndServe(addr, mux); err != nil {
		log.Fatalf("[%s] Server error: %v", serviceName, err)
	}
}

// =============================================================================
// Checkout (API 1): Orquestrador Inicial
// Recebe requisição externa, repassa Scenario & Trace para Estoque e Pagamentos
// =============================================================================
func registerCheckout(mux *http.ServeMux, client *http.Client, estoqueURL, pagamentosURL string) {
	handler := func(w http.ResponseWriter, r *http.Request) {
		scenarioID := r.Header.Get("X-Scenario-Id")
		traceID := r.Header.Get("X-Trace-Id")
		if traceID == "" {
			traceID = generateTraceID()
		}

		log.Printf("[Checkout] Handling request (Scenario: %q, Trace: %q)", scenarioID, traceID)

		// 1. Chamada downstream para o Estoque via DNS interno (porta padrão 80)
		estoqueResult := callDownstream(r.Context(), client, "checkout.empresa.interno", "estoque.empresa.interno", estoqueURL+"/process", scenarioID, traceID)

		// 2. Chamada downstream para Pagamentos via DNS interno (porta padrão 80)
		pagamentosResult := callDownstream(r.Context(), client, "checkout.empresa.interno", "pagamentos.empresa.interno", pagamentosURL+"/process", scenarioID, traceID)

		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("X-Trace-Id", traceID)
		if scenarioID != "" {
			w.Header().Set("X-Scenario-Id", scenarioID)
		}

		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"service":      "checkout.empresa.interno",
			"status":       "COMPLETED",
			"scenarioId":   scenarioID,
			"traceId":      traceID,
			"timestamp":    time.Now().Format(time.RFC3339),
			"integrations": map[string]interface{}{
				"estoque":    estoqueResult,
				"pagamentos": pagamentosResult,
			},
		})
	}

	mux.HandleFunc("/process", handler)
	mux.HandleFunc("/api1/process", handler)
	mux.HandleFunc("/", handler)
}

// =============================================================================
// Estoque (API 2): Serviço Intermediário
// Recebe requisição de Checkout e chama Pagamentos via DNS interno
// =============================================================================
func registerEstoque(mux *http.ServeMux, client *http.Client, pagamentosURL string) {
	handler := func(w http.ResponseWriter, r *http.Request) {
		scenarioID := r.Header.Get("X-Scenario-Id")
		traceID := r.Header.Get("X-Trace-Id")
		if traceID == "" {
			traceID = generateTraceID()
		}

		log.Printf("[Estoque] Handling request (Scenario: %q, Trace: %q). Calling Pagamentos...", scenarioID, traceID)

		// Chamada downstream para Pagamentos via DNS interno (porta padrão 80)
		pagamentosResult := callDownstream(r.Context(), client, "estoque.empresa.interno", "pagamentos.empresa.interno", pagamentosURL+"/process", scenarioID, traceID)

		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("X-Trace-Id", traceID)
		if scenarioID != "" {
			w.Header().Set("X-Scenario-Id", scenarioID)
		}

		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"service":      "estoque.empresa.interno",
			"status":       "SUCCESS",
			"scenarioId":   scenarioID,
			"traceId":      traceID,
			"timestamp":    time.Now().Format(time.RFC3339),
			"integrations": map[string]interface{}{
				"pagamentos": pagamentosResult,
			},
		})
	}

	mux.HandleFunc("/process", handler)
	mux.HandleFunc("/api2/process", handler)
	mux.HandleFunc("/", handler)
}

// =============================================================================
// Pagamentos (API 3): Serviço Terminal
// Atende a chamada final caso não seja mockada
// =============================================================================
func registerPagamentos(mux *http.ServeMux) {
	handler := func(w http.ResponseWriter, r *http.Request) {
		scenarioID := r.Header.Get("X-Scenario-Id")
		traceID := r.Header.Get("X-Trace-Id")
		if traceID == "" {
			traceID = generateTraceID()
		}

		log.Printf("[Pagamentos] Handling request (REAL CALL ATENDIDA, Scenario: %q, Trace: %q)", scenarioID, traceID)

		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("X-Trace-Id", traceID)
		if scenarioID != "" {
			w.Header().Set("X-Scenario-Id", scenarioID)
		}

		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"service":    "pagamentos.empresa.interno",
			"nature":     "REAL_SERVICE_CALL",
			"status":     "REAL_SUCCESS",
			"message":    "Execução real atendida pelo serviço de pagamentos",
			"scenarioId": scenarioID,
			"traceId":    traceID,
			"timestamp":  time.Now().Format(time.RFC3339),
		})
	}

	mux.HandleFunc("/process", handler)
	mux.HandleFunc("/api3/process", handler)
	mux.HandleFunc("/", handler)
}

// Helper para executar chamada downstream via HTTP Client (com HTTP_PROXY transparente)
func callDownstream(ctx context.Context, client *http.Client, origin, target, targetURL, scenarioID, traceID string) map[string]interface{} {
	reqPayload, _ := json.Marshal(map[string]string{
		"caller": origin,
		"target": target,
		"time":   time.Now().Format(time.RFC3339),
	})

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, targetURL, bytes.NewReader(reqPayload))
	if err != nil {
		return map[string]interface{}{
			"target": targetURL,
			"error":  err.Error(),
		}
	}

	req.Header.Set("Content-Type", "application/json")
	if scenarioID != "" {
		req.Header.Set("X-Scenario-Id", scenarioID)
	}
	if traceID != "" {
		req.Header.Set("X-Trace-Id", traceID)
	}
	req.Header.Set("X-Origin-Api", origin)

	start := time.Now()
	resp, err := client.Do(req)
	durationMs := time.Since(start).Milliseconds()

	if err != nil {
		return map[string]interface{}{
			"target":     targetURL,
			"error":      err.Error(),
			"durationMs": durationMs,
		}
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(resp.Body)
	var parsedBody interface{}
	if err := json.Unmarshal(respBody, &parsedBody); err != nil {
		parsedBody = string(respBody)
	}

	isMocked := resp.Header.Get("X-Mock-Proxy-Resolved") != ""

	return map[string]interface{}{
		"target":          targetURL,
		"httpStatus":      resp.StatusCode,
		"isMocked":        isMocked,
		"mockId":          resp.Header.Get("X-Mock-Proxy-Resolved"),
		"durationMs":      durationMs,
		"responsePayload": parsedBody,
	}
}
