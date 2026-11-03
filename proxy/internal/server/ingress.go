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

type IngressServer struct {
	addr      string
	forwarder *forwarding.IngressForwarder
	resolver  *context.Resolver
	engine    *matcher.Engine
}

func NewIngressServer(
	addr string,
	upstream string,
	resolver *context.Resolver,
	engine *matcher.Engine,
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
	}, nil
}

func (s *IngressServer) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// Health check endpoint
	if r.URL.Path == "/health" || r.URL.Path == "/health/live" {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"status":"UP"}`))
		return
	}

	pReq, err := normalize.Normalize(r, normalize.DirectionIngress, 1048576)
	if err != nil {
		http.Error(w, "Bad Request: "+err.Error(), http.StatusBadRequest)
		return
	}

	s.resolver.Resolve(pReq)

	match, err := s.engine.Match(r.Context(), pReq)
	if err != nil {
		log.Printf("[Ingress] Match error: %v", err)
	}

	if match != nil && match.Matched {
		log.Printf("[Ingress] Mock resolved: %s (status %d)", match.MockID, match.Response.StatusCode)
		response.WriteMockResponse(r.Context(), w, match.Response)
		return
	}

	// Fallback: forward to upstream
	s.forwarder.ServeHTTP(w, r)
}
