package mockplatform

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

type contextKey string

const (
	ScenarioHeader  = "X-Scenario-Id"
	ExecutionHeader = "X-Execution-Id"

	scenarioContextKey  contextKey = "SCENARIO_CONTEXT"
	executionContextKey contextKey = "EXECUTION_CONTEXT"
)

type FallbackMode string

const (
	FallbackMockOnly     FallbackMode = "MOCK_ONLY"
	FallbackMockThenReal FallbackMode = "MOCK_THEN_REAL"
	FallbackRealOnly     FallbackMode = "REAL_ONLY"
)

type SDKConfig struct {
	PlatformURL     string
	APIKey          string
	ServiceName     string
	AlwaysTryMock   bool
	AlwaysTryMockBy []string
	Fallback        FallbackMode
	BaseTransport   http.RoundTripper
}

type statusRecorder struct {
	http.ResponseWriter
	statusCode int
}

func (r *statusRecorder) WriteHeader(code int) {
	r.statusCode = code
	r.ResponseWriter.WriteHeader(code)
}

// InboundMiddleware extracts X-Scenario-Id and X-Execution-Id, stores them in context.Context,
// and records the INBOUND_ENTRY request and response status in the Mock API execution history.
func InboundMiddleware(cfg SDKConfig, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		scenarioID := strings.TrimSpace(r.Header.Get(ScenarioHeader))
		executionID := strings.TrimSpace(r.Header.Get(ExecutionHeader))
		if executionID == "" && scenarioID != "" {
			executionID = fmt.Sprintf("exec_%d", time.Now().UnixNano()%100000000)
		}

		if scenarioID != "" {
			ctx := context.WithValue(r.Context(), scenarioContextKey, scenarioID)
			ctx = context.WithValue(ctx, executionContextKey, executionID)
			r = r.WithContext(ctx)
		}

		start := time.Now()
		rec := &statusRecorder{ResponseWriter: w, statusCode: http.StatusOK}
		next.ServeHTTP(rec, r)

		if scenarioID != "" {
			go reportTelemetryStep(cfg, map[string]any{
				"executionId":       executionID,
				"scenarioId":        scenarioID,
				"stepOrder":         0,
				"executionMode":     "INBOUND_ENTRY",
				"method":            r.Method,
				"endpoint":          r.URL.Path,
				"httpStatus":        rec.statusCode,
				"durationMs":        time.Since(start).Milliseconds(),
				"diagnosticSummary": fmt.Sprintf("Request de entrada capturada pelo Go SDK (%s)", cfg.ServiceName),
			})
		}
	})
}

// OutboundTransport implements http.RoundTripper to intercept outbound HTTP calls transparently,
// resolving mocks when matched AND recording real HTTP calls (REAL_CALL) when forwarded to the real API.
type OutboundTransport struct {
	cfg SDKConfig
}

func NewOutboundTransport(cfg SDKConfig) *OutboundTransport {
	if cfg.BaseTransport == nil {
		cfg.BaseTransport = http.DefaultTransport
	}
	return &OutboundTransport{cfg: cfg}
}

func (t *OutboundTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	scenarioID, _ := req.Context().Value(scenarioContextKey).(string)
	executionID, _ := req.Context().Value(executionContextKey).(string)

	if scenarioID != "" {
		req.Header.Set(ScenarioHeader, scenarioID)
		if executionID != "" {
			req.Header.Set(ExecutionHeader, executionID)
		}
	}

	executeAndRecordRealCall := func() (*http.Response, error) {
		start := time.Now()
		resp, err := t.cfg.BaseTransport.RoundTrip(req)
		durationMs := time.Since(start).Milliseconds()

		if scenarioID != "" && resp != nil {
			go reportTelemetryStep(t.cfg, map[string]any{
				"executionId":       executionID,
				"scenarioId":        scenarioID,
				"executionMode":     "REAL_CALL",
				"host":              req.URL.Hostname(),
				"method":            req.Method,
				"endpoint":          req.URL.Path,
				"httpStatus":        resp.StatusCode,
				"durationMs":        durationMs,
				"diagnosticSummary": fmt.Sprintf("Chamada Real executada (%s%s) com X-Scenario-Id propagado.", req.URL.Hostname(), req.URL.Path),
			})
		}
		return resp, err
	}

	if t.cfg.Fallback == FallbackRealOnly {
		return executeAndRecordRealCall()
	}

	host := req.URL.Hostname()
	shouldTry := t.cfg.AlwaysTryMock || scenarioID != ""
	if !shouldTry {
		for _, allowedHost := range t.cfg.AlwaysTryMockBy {
			if strings.EqualFold(allowedHost, host) {
				shouldTry = true
				break
			}
		}
	}

	if !shouldTry {
		return t.cfg.BaseTransport.RoundTrip(req)
	}

	mockResp, err := t.resolveMock(req, scenarioID, executionID)
	if err == nil && mockResp != nil {
		return mockResp, nil
	}

	if t.cfg.Fallback == FallbackMockOnly {
		return nil, errors.New("mock_platform: no mock found in MOCK_ONLY mode")
	}

	return executeAndRecordRealCall()
}

func (t *OutboundTransport) resolveMock(req *http.Request, scenarioID, executionID string) (*http.Response, error) {
	payload := map[string]any{
		"scenarioId":  scenarioID,
		"executionId": executionID,
		"request": map[string]any{
			"host":   req.URL.Hostname(),
			"method": req.Method,
			"path":   req.URL.Path,
		},
	}
	raw, _ := json.Marshal(payload)
	resolveReq, err := http.NewRequestWithContext(
		req.Context(),
		http.MethodPost,
		strings.TrimRight(t.cfg.PlatformURL, "/")+"/resolve",
		bytes.NewReader(raw),
	)
	if err != nil {
		return nil, err
	}
	resolveReq.Header.Set("Content-Type", "application/json")
	resolveReq.Header.Set("X-API-Key", t.cfg.APIKey)

	resp, err := t.cfg.BaseTransport.RoundTrip(resolveReq)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var result struct {
		Matched  bool `json:"matched"`
		Response *struct {
			Status  int               `json:"status"`
			Headers map[string]string `json:"headers"`
			Body    any               `json:"body"`
		} `json:"response"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil || !result.Matched || result.Response == nil {
		return nil, nil
	}

	bodyBytes, _ := json.Marshal(result.Response.Body)
	header := make(http.Header)
	for k, v := range result.Response.Headers {
		header.Set(k, v)
	}
	header.Set("X-Mock-Platform-Resolved", "true")
	if executionID != "" {
		header.Set(ExecutionHeader, executionID)
	}

	return &http.Response{
		StatusCode:    result.Response.Status,
		Header:        header,
		Body:          io.NopCloser(bytes.NewReader(bodyBytes)),
		ContentLength: int64(len(bodyBytes)),
		Request:       req,
	}, nil
}

func reportTelemetryStep(cfg SDKConfig, payload map[string]any) {
	transport := cfg.BaseTransport
	if transport == nil {
		transport = http.DefaultTransport
	}
	raw, err := json.Marshal(payload)
	if err != nil {
		return
	}
	req, err := http.NewRequest(
		http.MethodPost,
		strings.TrimRight(cfg.PlatformURL, "/")+"/telemetry",
		bytes.NewReader(raw),
	)
	if err != nil {
		return
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-API-Key", cfg.APIKey)
	resp, err := transport.RoundTrip(req)
	if err == nil && resp != nil {
		resp.Body.Close()
	}
}
