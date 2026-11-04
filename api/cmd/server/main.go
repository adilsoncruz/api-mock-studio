package main

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/org/scenario-mock-platform/api/internal/domain"
	"github.com/org/scenario-mock-platform/api/internal/engine"
	"github.com/org/scenario-mock-platform/api/internal/resolver"
	"github.com/org/scenario-mock-platform/api/internal/storage"
)

type Server struct {
	mu            sync.RWMutex
	scenarios     map[string]domain.Scenario
	mocks         map[string]domain.MockDefinition
	integrations  map[string]domain.Integration
	resolverSvc   *resolver.ResolverService
	mockEngine    engine.MockEngine
	mongoStore    *storage.MongoStore
	studioHandler *StudioHandler
	staticDir     string
}

func NewServer(mongoStore *storage.MongoStore, staticDir string) *Server {
	s := &Server{
		scenarios:    make(map[string]domain.Scenario),
		mocks:        make(map[string]domain.MockDefinition),
		integrations: make(map[string]domain.Integration),
		resolverSvc:  resolver.NewResolverService(resolver.DefaultWeights()),
		mockEngine:   engine.NewDirectResponseEngine(),
		mongoStore:   mongoStore,
		staticDir:    staticDir,
	}
	if mongoStore != nil {
		s.studioHandler = NewStudioHandler(mongoStore)
	}
	return s
}

func (s *Server) routes() http.Handler {
	mux := http.NewServeMux()

	// Probes
	mux.HandleFunc("GET /healthz", s.handleHealth)
	mux.HandleFunc("GET /health", s.handleHealth)

	// In-memory Scenarios CRUD
	mux.HandleFunc("GET /scenarios", s.handleListScenarios)
	mux.HandleFunc("POST /scenarios", s.handleCreateScenario)
	mux.HandleFunc("GET /scenarios/{id}", s.handleGetScenario)
	mux.HandleFunc("POST /scenarios/{id}/publish", s.handlePublishScenario)

	// In-memory Mocks CRUD
	mux.HandleFunc("GET /mocks", s.handleListMocks)
	mux.HandleFunc("POST /mocks", s.handleCreateMock)
	mux.HandleFunc("GET /mocks/{id}", s.handleGetMock)
	mux.HandleFunc("DELETE /mocks/{id}", s.handleDeleteMock)

	// Resolution Endpoint
	mux.HandleFunc("POST /resolve", s.handleResolve)
	mux.HandleFunc("POST /mock/resolve", s.handleResolve)
	mux.HandleFunc("POST /api/resolve", s.handleResolve)

	// Studio Endpoints (MongoDB backed)
	if s.studioHandler != nil {
		sh := s.studioHandler
		// Proxy sync
		mux.HandleFunc("GET /api/proxy/mocks", sh.handleProxyMocks)

		// Bootstrap
		mux.HandleFunc("GET /api/studio/bootstrap", sh.handleBootstrap)

		// Projects
		mux.HandleFunc("POST /api/studio/projects", sh.handleCreateProject)
		mux.HandleFunc("PUT /api/studio/projects/{id}", sh.handleUpdateProject)
		mux.HandleFunc("DELETE /api/studio/projects/{id}", sh.handleDeleteProject)

		// APIs
		mux.HandleFunc("POST /api/studio/apis", sh.handleCreateApi)
		mux.HandleFunc("PUT /api/studio/apis/{id}", sh.handleUpdateApi)
		mux.HandleFunc("DELETE /api/studio/apis/{id}", sh.handleDeleteApi)
		mux.HandleFunc("GET /api/studio/apis/health-check", sh.handleApiHealthCheck)
		mux.HandleFunc("POST /api/studio/apis/{id}/validate", sh.handleApiHealthCheck)

		// Scenarios
		mux.HandleFunc("POST /api/studio/scenarios", sh.handleCreateScenario)
		mux.HandleFunc("PUT /api/studio/scenarios/{id}", sh.handleUpdateScenario)
		mux.HandleFunc("POST /api/studio/scenarios/{id}/duplicate", sh.handleDuplicateScenario)
		mux.HandleFunc("DELETE /api/studio/scenarios/{id}", sh.handleDeleteScenario)

		// Mocks
		mux.HandleFunc("POST /api/studio/mocks", sh.handleCreateMock)
		mux.HandleFunc("PUT /api/studio/mocks/{id}", sh.handleUpdateMock)
		mux.HandleFunc("POST /api/studio/mocks/{id}/duplicate", sh.handleDuplicateMock)
		mux.HandleFunc("DELETE /api/studio/mocks/{id}", sh.handleDeleteMock)

		// History & Telemetry
		mux.HandleFunc("GET /api/studio/request-history", sh.handleListHistory)
		mux.HandleFunc("POST /api/studio/request-history/telemetry", sh.handleRecordTelemetry)
		mux.HandleFunc("POST /api/telemetry", sh.handleRecordTelemetry)

		// Users, Invitations, Settings
		mux.HandleFunc("PUT /api/studio/users/{id}", sh.handleUpdateUser)
		mux.HandleFunc("DELETE /api/studio/users/{id}", sh.handleDeleteUser)
		mux.HandleFunc("POST /api/studio/invitations", sh.handleCreateInvitation)
		mux.HandleFunc("DELETE /api/studio/invitations/{id}", sh.handleDeleteInvitation)
		mux.HandleFunc("PUT /api/studio/settings", sh.handleUpdateSettings)

		// Auth
		mux.HandleFunc("POST /api/auth/sso/direct", sh.handleSsoDirect)
		mux.HandleFunc("GET /api/auth/session", sh.handleAuthSession)
		mux.HandleFunc("POST /api/auth/logout", sh.handleAuthLogout)
		mux.HandleFunc("POST /api/auth/recover-password", sh.handleRecoverPassword)
		mux.HandleFunc("POST /api/auth/request-access", sh.handleRequestAccess)
		mux.HandleFunc("POST /api/studio/match-inspector/evaluate", sh.handleMatchInspectorEvaluate)
	}

	return s.wrapMiddleware(mux)
}

func (s *Server) wrapMiddleware(handler http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// CORS
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, PATCH, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "*")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusOK)
			return
		}

		// API routes or Probes
		path := r.URL.Path
		if strings.HasPrefix(path, "/api/") ||
			strings.HasPrefix(path, "/health") ||
			path == "/resolve" ||
			path == "/mock/resolve" {
			handler.ServeHTTP(w, r)
			return
		}

		if !strings.Contains(r.Header.Get("Accept"), "text/html") &&
			(strings.HasPrefix(path, "/scenarios") || strings.HasPrefix(path, "/mocks")) {
			handler.ServeHTTP(w, r)
			return
		}

		// Static Files / SPA Fallback
		if s.staticDir != "" {
			fpath := filepath.Join(s.staticDir, filepath.Clean(path))
			if fi, err := os.Stat(fpath); err == nil && !fi.IsDir() {
				http.ServeFile(w, r, fpath)
				return
			}
			indexPath := filepath.Join(s.staticDir, "index.html")
			if _, err := os.Stat(indexPath); err == nil {
				http.ServeFile(w, r, indexPath)
				return
			}
		}

		handler.ServeHTTP(w, r)
	})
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
		sc.DefaultTTL = 604800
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
			ttl = 86400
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

	// 1. Check MongoDB first if connected
	if s.mongoStore != nil && req.ScenarioID != "" && req.Request.Method != "" {
		matched, err := s.mongoStore.FindMatchingMock(r.Context(), req.ScenarioID, req.Request.Method, req.Request.Path)
		if err == nil && matched != nil {
			var parsedBody any
			if err := json.Unmarshal([]byte(matched.Response.Body), &parsedBody); err != nil {
				parsedBody = matched.Response.Body
			}
			headers := make(map[string]string)
			for _, h := range matched.Response.Headers {
				if h.Key != "" {
					headers[h.Key] = h.Value
				}
			}
			headers["Content-Type"] = "application/json"
			headers["X-Mock-Platform-Resolved"] = matched.ID
			headers["X-Scenario-Id"] = req.ScenarioID

			if matched.Response.Delay.Type == "FIXED" && matched.Response.Delay.FixedMs > 0 {
				time.Sleep(time.Duration(matched.Response.Delay.FixedMs) * time.Millisecond)
			}

			writeJSON(w, http.StatusOK, map[string]any{
				"matched":        true,
				"selectedMockId": matched.ID,
				"resolutionMode": "MATCH",
				"score":          100,
				"response": map[string]any{
					"status":  matched.Response.Status,
					"headers": headers,
					"body":    parsedBody,
				},
			})
			return
		}
	}

	// 2. Fallback to in-memory resolver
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

func findStaticDir() string {
	candidates := []string{
		os.Getenv("STATIC_DIR"),
		"dist",
		"../dist",
		"../../dist",
		"tool/dist",
		"../tool/dist",
	}
	for _, c := range candidates {
		if c == "" {
			continue
		}
		if fi, err := os.Stat(filepath.Join(c, "index.html")); err == nil && !fi.IsDir() {
			abs, _ := filepath.Abs(c)
			return abs
		}
	}
	return ""
}

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "3000"
	}

	mongoURI := os.Getenv("MONGODB_URI")
	if mongoURI == "" {
		mongoURI = "mongodb://localhost:27017"
	}
	mongoDBName := os.Getenv("MONGODB_DB_NAME")
	if mongoDBName == "" {
		mongoDBName = "scenario_mock_platform"
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	var mongoStore *storage.MongoStore
	store, err := storage.NewMongoStore(ctx, mongoURI, mongoDBName)
	if err != nil {
		log.Printf("[WARN] MongoDB connection failed (%s/%s): %v. Running in-memory mode.", mongoURI, mongoDBName, err)
	} else {
		log.Printf("[INFO] Connected to MongoDB at %s/%s", mongoURI, mongoDBName)
		mongoStore = store
		defer func() {
			_ = mongoStore.Close(context.Background())
		}()
	}

	staticDir := findStaticDir()
	if staticDir != "" {
		log.Printf("[INFO] Serving React frontend SPA from: %s", staticDir)
	} else {
		log.Printf("[WARN] No dist folder found. Frontend SPA will not be served.")
	}

	srv := NewServer(mongoStore, staticDir)
	log.Printf("[INFO] API Mock Studio Go Server running on http://0.0.0.0:%s", port)
	log.Fatal(http.ListenAndServe(":"+port, srv.routes()))
}
