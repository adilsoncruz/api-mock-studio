package server

import (
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/org/scenario-mock-platform/proxy/internal/context"
	"github.com/org/scenario-mock-platform/proxy/internal/forwarding"
	"github.com/org/scenario-mock-platform/proxy/internal/matcher"
	"github.com/org/scenario-mock-platform/proxy/internal/normalize"
	"github.com/org/scenario-mock-platform/proxy/internal/recorder"
	"github.com/org/scenario-mock-platform/proxy/internal/response"
)

type IngressServer struct {
	addr      string
	forwarder *forwarding.IngressForwarder
	resolver  *context.Resolver
	engine    *matcher.Engine
	recorder  *recorder.TrafficRecorder
}

func NewIngressServer(
	addr string,
	upstream string,
	resolver *context.Resolver,
	engine *matcher.Engine,
	recorder *recorder.TrafficRecorder,
) (*IngressServer, error) {
	forwarder, err := forwarding.NewIngressForwarder(upstream)
	if err != nil {
		return nil, err
	}

	return &IngressServer{
		addr:      addr,
		forwarder: forwarder,
		resolver:  resolver,
		engine:    engine,
		recorder:  recorder,
	}, nil
}

type ingressStatusRecorder struct {
	http.ResponseWriter
	statusCode int
}

func (r *ingressStatusRecorder) WriteHeader(code int) {
	r.statusCode = code
	r.ResponseWriter.WriteHeader(code)
}

func (s *IngressServer) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// Health check endpoint
	if r.URL.Path == "/health" || r.URL.Path == "/health/live" {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"status":"UP"}`))
		return
	}

	start := time.Now()
	pReq, err := normalize.Normalize(r, normalize.DirectionIngress, 1048576)
	if err != nil {
		http.Error(w, "Bad Request: "+err.Error(), http.StatusBadRequest)
		return
	}

	s.resolver.Resolve(pReq)
	r.Header.Set("X-Trace-Id", pReq.TraceID)
	w.Header().Set("X-Trace-Id", pReq.TraceID)

	match, err := s.engine.Match(r.Context(), pReq)
	if err != nil {
		log.Printf("[Ingress] Match error: %v", err)
	}

	// Extract incoming headers, scheme, and protocol
	reqHeaders := make(map[string]string)
	for k, vals := range r.Header {
		if len(vals) > 0 {
			reqHeaders[k] = strings.Join(vals, ", ")
		}
	}
	scheme := "http"
	if r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https" {
		scheme = "https"
	}
	proto := r.Proto

	if match != nil && match.Matched {
		log.Printf("[Ingress] Mock resolved: %s (trace: %s, scheme: %s, proto: %s, status %d)", match.MockID, pReq.TraceID, scheme, proto, match.Response.StatusCode)
		response.WriteMockResponse(r.Context(), w, match.Response)

		if s.recorder != nil {
			diag := match.DiagnosticSummary
			if diag == "" {
				diag = "Mock de entrada resolvido pelo Mock Proxy (Ingress)."
			}
			s.recorder.Record(recorder.TelemetryEvent{
				TraceID:             pReq.TraceID,
				ExecutionID:         pReq.TraceID,
				ScenarioID:          pReq.ScenarioID,
				ExecutionMode:       "MOCKED",
				Method:              pReq.Method,
				Scheme:              scheme,
				Protocol:            proto,
				Host:                r.Host,
				Endpoint:            pReq.Path,
				HttpStatus:          match.Response.StatusCode,
				DurationMs:          time.Since(start).Milliseconds(),
				SelectedMockId:      match.MockID,
				SelectedMockName:    match.MockName,
				MatchingResult:      "MATCHED",
				ResolutionStrategy:  match.ResolutionStrategy,
				Score:               match.Score,
				EvaluatedRulesCount: len(match.MatchedRules),
				RequestHeaders:      reqHeaders,
				RequestBody:         string(pReq.Body),
				ResponseBody:        string(match.Response.Body),
				DiagnosticSummary:   diag,
			})
		}
		return
	}

	// Fallback: forward to upstream
	rec := &ingressStatusRecorder{ResponseWriter: w, statusCode: http.StatusOK}
	s.forwarder.ServeHTTP(rec, r)

	if s.recorder != nil {
		s.recorder.Record(recorder.TelemetryEvent{
			TraceID:           pReq.TraceID,
			ExecutionID:       pReq.TraceID,
			ScenarioID:        pReq.ScenarioID,
			ExecutionMode:     "REAL_CALL",
			Method:            pReq.Method,
			Scheme:            scheme,
			Protocol:          proto,
			Host:              r.Host,
			Endpoint:          pReq.Path,
			HttpStatus:        rec.statusCode,
			DurationMs:        time.Since(start).Milliseconds(),
			RequestHeaders:    reqHeaders,
			RequestBody:       string(pReq.Body),
			DiagnosticSummary: "Chamada real de entrada encaminhada para upstream.",
		})
	}
}
