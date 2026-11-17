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

func generateTraceID() string {
	b := make([]byte, 6)
	_, _ = rand.Read(b)
	return fmt.Sprintf("trace-%s", hex.EncodeToString(b))
}

func getEnv(key, defaultVal string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return defaultVal
}

func main() {
	serviceNameFlag := flag.String("service", "", "Service name: api1, api2, or api3")
	portFlag := flag.String("port", "", "Port to listen on (default from PORT or 8081)")
	flag.Parse()

	serviceName := *serviceNameFlag
	if serviceName == "" {
		serviceName = getEnv("SERVICE_NAME", "api1")
	}

	port := *portFlag
	if port == "" {
		port = getEnv("PORT", "8081")
	}

	api2URL := getEnv("API2_URL", "http://api2:8080")
	api3URL := getEnv("API3_URL", "http://api3:8080")

	// HTTP client configured with DefaultTransport (automatically respects HTTP_PROXY=http://127.0.0.1:8085)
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
			"time":    time.Now().Format(time.RFC3339),
		})
	})

	switch strings.ToLower(serviceName) {
	case "api1", "checkout":
		registerAPI1(mux, httpClient, api2URL, api3URL)
	case "api2", "estoque":
		registerAPI2(mux, httpClient, api3URL)
	case "api3", "pagamentos":
		registerAPI3(mux)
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
// API 1: Orquestrador Inicial
// Recebe requisição externa, repassa Scenario & Trace para API 2 e API 3
// =============================================================================
func registerAPI1(mux *http.ServeMux, client *http.Client, api2URL, api3URL string) {
	handler := func(w http.ResponseWriter, r *http.Request) {
		scenarioID := r.Header.Get("X-Scenario-Id")
		traceID := r.Header.Get("X-Trace-Id")
		if traceID == "" {
			traceID = generateTraceID()
		}

		log.Printf("[API1] Handling /api1/process (Scenario: %q, Trace: %q)", scenarioID, traceID)

		// 1. Chamada downstream para API 2
		api2Result := callDownstream(r.Context(), client, "api1", "api2", api2URL+"/api2/process", scenarioID, traceID)

		// 2. Chamada downstream para API 3
		api3Result := callDownstream(r.Context(), client, "api1", "api3", api3URL+"/api3/process", scenarioID, traceID)

		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("X-Trace-Id", traceID)
		if scenarioID != "" {
			w.Header().Set("X-Scenario-Id", scenarioID)
		}

		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"service":      "api1",
			"status":       "COMPLETED",
			"scenarioId":   scenarioID,
			"traceId":      traceID,
			"timestamp":    time.Now().Format(time.RFC3339),
			"integrations": map[string]interface{}{
				"api2": api2Result,
				"api3": api3Result,
			},
		})
	}

	mux.HandleFunc("/api1/process", handler)
	mux.HandleFunc("/", handler)
}

// =============================================================================
// API 2: Serviço Intermediário
// Recebe requisição de API 1 e chama downstream API 3
// =============================================================================
func registerAPI2(mux *http.ServeMux, client *http.Client, api3URL string) {
	handler := func(w http.ResponseWriter, r *http.Request) {
		scenarioID := r.Header.Get("X-Scenario-Id")
		traceID := r.Header.Get("X-Trace-Id")
		if traceID == "" {
			traceID = generateTraceID()
		}

		log.Printf("[API2] Handling /api2/process (Scenario: %q, Trace: %q). Calling API3...", scenarioID, traceID)

		// Chamada downstream para API 3
		api3Result := callDownstream(r.Context(), client, "api2", "api3", api3URL+"/api3/process", scenarioID, traceID)

		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("X-Trace-Id", traceID)
		if scenarioID != "" {
			w.Header().Set("X-Scenario-Id", scenarioID)
		}

		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"service":      "api2",
			"status":       "SUCCESS",
			"scenarioId":   scenarioID,
			"traceId":      traceID,
			"timestamp":    time.Now().Format(time.RFC3339),
			"integrations": map[string]interface{}{
				"api3": api3Result,
			},
		})
	}

	mux.HandleFunc("/api2/process", handler)
	mux.HandleFunc("/", handler)
}

// =============================================================================
// API 3: Serviço Terminal
// Atende a chamada final caso não seja mockada
// =============================================================================
func registerAPI3(mux *http.ServeMux) {
	handler := func(w http.ResponseWriter, r *http.Request) {
		scenarioID := r.Header.Get("X-Scenario-Id")
		traceID := r.Header.Get("X-Trace-Id")
		if traceID == "" {
			traceID = generateTraceID()
		}

		log.Printf("[API3] Handling /api3/process (REAL CALL ATENDIDA, Scenario: %q, Trace: %q)", scenarioID, traceID)

		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("X-Trace-Id", traceID)
		if scenarioID != "" {
			w.Header().Set("X-Scenario-Id", scenarioID)
		}

		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"service":    "api3",
			"nature":     "REAL_SERVICE_CALL",
			"status":     "REAL_SUCCESS",
			"message":    "Execução real atendida pelo container da API 3",
			"scenarioId": scenarioID,
			"traceId":    traceID,
			"timestamp":  time.Now().Format(time.RFC3339),
		})
	}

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
