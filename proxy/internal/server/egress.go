package server

import (
	"log"
	"net/http"
	"time"

	"github.com/org/scenario-mock-platform/proxy/internal/context"
	"github.com/org/scenario-mock-platform/proxy/internal/forwarding"
	"github.com/org/scenario-mock-platform/proxy/internal/matcher"
	"github.com/org/scenario-mock-platform/proxy/internal/normalize"
	"github.com/org/scenario-mock-platform/proxy/internal/recorder"
	"github.com/org/scenario-mock-platform/proxy/internal/response"
)

type EgressServer struct {
	addr      string
	forwarder *forwarding.EgressForwarder
	resolver  *context.Resolver
	engine    *matcher.Engine
	recorder  *recorder.TrafficRecorder
}

func NewEgressServer(
	addr string,
	resolver *context.Resolver,
	engine *matcher.Engine,
	recorder *recorder.TrafficRecorder,
) *EgressServer {
	return &EgressServer{
		addr:      addr,
		forwarder: forwarding.NewEgressForwarder(),
		resolver:  resolver,
		engine:    engine,
		recorder:  recorder,
	}
}

func (s *EgressServer) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// Handle TLS CONNECT tunnel
	if r.Method == http.MethodConnect {
		s.forwarder.HandleConnect(w, r)
		return
	}

	// Health check endpoint
	if r.URL.Path == "/health" || r.URL.Path == "/health/live" {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"status":"UP"}`))
		return
	}

	start := time.Now()
	pReq, err := normalize.Normalize(r, normalize.DirectionEgress, 1048576)
	if err != nil {
		http.Error(w, "Bad Request: "+err.Error(), http.StatusBadRequest)
		return
	}

	s.resolver.Resolve(pReq)
	r.Header.Set("X-Trace-Id", pReq.TraceID)
	w.Header().Set("X-Trace-Id", pReq.TraceID)

	match, err := s.engine.Match(r.Context(), pReq)
	if err != nil {
		log.Printf("[Egress] Match error: %v", err)
	}

	parentEp := r.Header.Get("X-Parent-Endpoint")
	originApi := r.Header.Get("X-Origin-Api")

	if match != nil && match.Matched {
		log.Printf("[Egress] Mock resolved: %s (scenario: %s, trace: %s, method: %s, path: %s)",
			match.MockID, pReq.ScenarioID, pReq.TraceID, pReq.Method, pReq.Path)
		response.WriteMockResponse(r.Context(), w, match.Response)

		// Record telemetry
		if s.recorder != nil {
			s.recorder.Record(recorder.TelemetryEvent{
				TraceID:           pReq.TraceID,
				ExecutionID:       pReq.TraceID,
				ScenarioID:        pReq.ScenarioID,
				ExecutionMode:     "MOCKED",
				Method:            pReq.Method,
				Host:              pReq.Host,
				Endpoint:          pReq.Path,
				HttpStatus:        match.Response.StatusCode,
				DurationMs:        time.Since(start).Milliseconds(),
				SelectedMockId:    match.MockID,
				ParentEndpoint:    parentEp,
				OriginApiId:       originApi,
				RequestBody:       string(pReq.Body),
				ResponseBody:      string(match.Response.Body),
				DiagnosticSummary: "Mock interceptado e resolvido pelo Mock Proxy.",
			})
		}
		return
	}

	// Fallback: forward HTTP to real destination
	statusCode, respBody, _ := s.forwarder.ForwardHTTP(w, r)

	// Record telemetry for real passthrough
	if s.recorder != nil {
		s.recorder.Record(recorder.TelemetryEvent{
			TraceID:           pReq.TraceID,
			ExecutionID:       pReq.TraceID,
			ScenarioID:        pReq.ScenarioID,
			ExecutionMode:     "REAL_CALL",
			Method:            pReq.Method,
			Host:              pReq.Host,
			Endpoint:          pReq.Path,
			HttpStatus:        statusCode,
			DurationMs:        time.Since(start).Milliseconds(),
			ParentEndpoint:    parentEp,
			OriginApiId:       originApi,
			RequestBody:       string(pReq.Body),
			ResponseBody:      respBody,
			DiagnosticSummary: "Chamada real encaminhada pelo Mock Proxy com sucesso.",
		})
	}
}
