package server

import (
	"log"
	"net/http"

	"github.com/org/scenario-mock-platform/proxy/internal/context"
	"github.com/org/scenario-mock-platform/proxy/internal/forwarding"
	"github.com/org/scenario-mock-platform/proxy/internal/matcher"
	"github.com/org/scenario-mock-platform/proxy/internal/normalize"
	"github.com/org/scenario-mock-platform/proxy/internal/response"
)

type EgressServer struct {
	addr      string
	forwarder *forwarding.EgressForwarder
	resolver  *context.Resolver
	engine    *matcher.Engine
}

func NewEgressServer(
	addr string,
	resolver *context.Resolver,
	engine *matcher.Engine,
) *EgressServer {
	return &EgressServer{
		addr:      addr,
		forwarder: forwarding.NewEgressForwarder(),
		resolver:  resolver,
		engine:    engine,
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

	pReq, err := normalize.Normalize(r, normalize.DirectionEgress, 1048576)
	if err != nil {
		http.Error(w, "Bad Request: "+err.Error(), http.StatusBadRequest)
		return
	}

	s.resolver.Resolve(pReq)

	match, err := s.engine.Match(r.Context(), pReq)
	if err != nil {
		log.Printf("[Egress] Match error: %v", err)
	}

	if match != nil && match.Matched {
		log.Printf("[Egress] Mock resolved: %s (scenario: %s, method: %s, path: %s)",
			match.MockID, pReq.ScenarioID, pReq.Method, pReq.Path)
		response.WriteMockResponse(r.Context(), w, match.Response)
		return
	}

	// Fallback: forward HTTP to real destination
	s.forwarder.ForwardHTTP(w, r)
}
