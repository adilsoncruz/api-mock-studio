package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"sync"
	"time"

	"github.com/org/scenario-mock-platform/api/internal/domain"
	"github.com/org/scenario-mock-platform/api/internal/engine"
	"github.com/org/scenario-mock-platform/api/internal/resolver"
)

type Server struct {
	mu           sync.RWMutex
	scenarios    map[string]domain.Scenario
	mocks        map[string]domain.MockDefinition
	integrations map[string]domain.Integration
	resolverSvc  *resolver.ResolverService
	mockEngine   engine.MockEngine
}

func NewServer() *Server {
	return &Server{
		scenarios:    make(map[string]domain.Scenario),
		mocks:        make(map[string]domain.MockDefinition),
		integrations: make(map[string]domain.Integration),
		resolverSvc:  resolver.NewResolverService(resolver.DefaultWeights()),
		mockEngine:   engine.NewDirectResponseEngine(),
	}
}

func (s *Server) routes() http.Handler {
	mux := http.NewServeMux()

	// Healthcheck Endpoint for Docker / K8s / ECS probes
	mux.HandleFunc("GET /healthz", s.handleHealth)
	mux.HandleFunc("GET /health", s.handleHealth)

	// Scenarios CRUD & Publish
	mux.HandleFunc("GET /scenarios", s.handleListScenarios)
	mux.HandleFunc("POST /scenarios", s.handleCreateScenario)
	mux.HandleFunc("GET /scenarios/{id}", s.handleGetScenario)
	mux.HandleFunc("POST /scenarios/{id}/publish", s.handlePublishScenario)

	// Mocks CRUD
	mux.HandleFunc("GET /mocks", s.handleListMocks)
	mux.HandleFunc("POST /mocks", s.handleCreateMock)
	mux.HandleFunc("GET /mocks/{id}", s.handleGetMock)
	mux.HandleFunc("DELETE /mocks/{id}", s.handleDeleteMock)

	// Resolution Endpoint (/resolve and /mock/resolve)
	mux.HandleFunc("POST /resolve", s.handleResolve)
	mux.HandleFunc("POST /mock/resolve", s.handleResolve)

	return mux
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{
		"status":  "ok",
		"service": "scenario-mock-platform-api",
	})
}

func (s *Server) handleListScenarios(w http.ResponseWriter, r *http.Request) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	list := make([]domain.Scenario, 0, len(s.scenarios))
	for _, sc := range s.scenarios {
		list = append(list, sc)
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) handleCreateScenario(w http.ResponseWriter, r *http.Request) {
	var sc domain.Scenario
	if err := json.NewDecoder(r.Body).Decode(&sc); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	now := time.Now().UTC()
	if sc.Version == 0 {
		sc.Version = 1
	}
	if sc.DefaultTTL == 0 {
		sc.DefaultTTL = 604800 // 7 days platform default
	}
	sc.CreatedAt = now
	sc.UpdatedAt = now

	s.mu.Lock()
	s.scenarios[sc.ID] = sc
	s.mu.Unlock()

	writeJSON(w, http.StatusCreated, sc)
}

func (s *Server) handleGetScenario(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	s.mu.RLock()
	sc, ok := s.scenarios[id]
	s.mu.RUnlock()
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "SCENARIO_NOT_FOUND"})
		return
	}
	writeJSON(w, http.StatusOK, sc)
}

func (s *Server) handlePublishScenario(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	s.mu.Lock()
	defer s.mu.Unlock()
	sc, ok := s.scenarios[id]
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "SCENARIO_NOT_FOUND"})
		return
	}
	sc.Version++
	sc.Status = domain.ScenarioStatusPublished
	sc.Immutable = true
	sc.UpdatedAt = time.Now().UTC()
	s.scenarios[id] = sc
	writeJSON(w, http.StatusOK, sc)
}

func (s *Server) handleListMocks(w http.ResponseWriter, r *http.Request) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	list := make([]domain.MockDefinition, 0, len(s.mocks))
	for _, m := range s.mocks {
		list = append(list, m)
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) handleCreateMock(w http.ResponseWriter, r *http.Request) {
	var m domain.MockDefinition
	if err := json.NewDecoder(r.Body).Decode(&m); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	now := time.Now().UTC()
	m.CreatedAt = now
	if m.Retention != domain.RetentionPermanent {
		m.Retention = domain.RetentionTTL
		ttl := m.TTLSeconds
		if ttl <= 0 {
			ttl = 86400 // 24h fallback
		}
		exp := now.Add(time.Duration(ttl) * time.Second)
		m.ExpiresAt = &exp
	}
	s.mu.Lock()
	s.mocks[m.ID] = m
	s.mu.Unlock()
	writeJSON(w, http.StatusCreated, m)
}

func (s *Server) handleGetMock(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	s.mu.RLock()
	m, ok := s.mocks[id]
	s.mu.RUnlock()
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "MOCK_NOT_FOUND"})
		return
	}
	writeJSON(w, http.StatusOK, m)
}

func (s *Server) handleDeleteMock(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	s.mu.Lock()
	delete(s.mocks, id)
	s.mu.Unlock()
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleResolve(w http.ResponseWriter, r *http.Request) {
	var req domain.ResolveRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	s.mu.RLock()
	var scPtr *domain.Scenario
	if req.ScenarioID != "" {
		if sc, ok := s.scenarios[req.ScenarioID]; ok {
			scCopy := sc
			scPtr = &scCopy
		}
	}
	allMocks := make([]domain.MockDefinition, 0, len(s.mocks))
	for _, m := range s.mocks {
		allMocks = append(allMocks, m)
	}
	s.mu.RUnlock()

	res := s.resolverSvc.Resolve(req, scPtr, allMocks, time.Now().UTC())
	if res.Matched && res.Response != nil {
		if executed, err := s.mockEngine.Execute(r.Context(), *res.Response, &req); err == nil && executed != nil {
			res.Response.Headers = executed.Headers
			res.Response.Body = executed.Body
			res.InterpolatedVariables = executed.InterpolatedVariables
		}
	}

	writeJSON(w, http.StatusOK, res)
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	srv := NewServer()
	log.Printf("Scenario Mocking Platform Go API listening on :%s", port)
	log.Fatal(http.ListenAndServe(":"+port, srv.routes()))
}
