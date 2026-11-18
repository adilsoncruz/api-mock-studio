package studio

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	awsconfig "github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"

	"github.com/org/scenario-mock-platform/api/internal/domain"
	"github.com/org/scenario-mock-platform/api/internal/engine"
	"github.com/org/scenario-mock-platform/api/internal/resolver"
	"github.com/org/scenario-mock-platform/api/internal/storage"
)

func randomID(prefix string) string {
	b := make([]byte, 4)
	_, _ = rand.Read(b)
	return fmt.Sprintf("%s_%s", prefix, hex.EncodeToString(b))
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

// writeStoreError preserva 401/403 vindos do gateway de storage (ex: token VPN/SSO expirado),
// permitindo ao frontend pedir novo login em vez de exibir erro genérico 500.
func writeStoreError(w http.ResponseWriter, err error) {
	var up *storage.ErrUpstreamStatus
	if errors.As(err, &up) && (up.Status == http.StatusUnauthorized || up.Status == http.StatusForbidden) {
		writeJSON(w, up.Status, map[string]string{"error": "STORAGE_AUTH_REJECTED", "detail": up.Body})
		return
	}
	writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
}

type Options struct {
	Config      Config
	CustomStore storage.Store // Permite injetar um adapter NoSQL proprietário da empresa
}

type Server struct {
	mu           sync.RWMutex
	scenarios    map[string]domain.Scenario
	mocks        map[string]domain.MockDefinition
	integrations map[string]domain.Integration
	resolverSvc  *resolver.ResolverService
	mockEngine   engine.MockEngine
	store          storage.Store
	staticDir      string
	forwardHeaders []string
}

// NewHandler cria e retorna um http.Handler completo pronto para ser montado em qualquer servidor Go
func NewHandler(opts Options) (http.Handler, error) {
	cfg := opts.Config
	if cfg.Port == "" && cfg.StorageType == "" {
		cfg = LoadConfig()
	}

	var store storage.Store
	if opts.CustomStore != nil {
		store = opts.CustomStore
	} else {
		store = initStore(cfg)
	}

	srv := &Server{
		scenarios:    make(map[string]domain.Scenario),
		mocks:        make(map[string]domain.MockDefinition),
		integrations: make(map[string]domain.Integration),
		resolverSvc:  resolver.NewResolverService(resolver.DefaultWeights()),
		mockEngine:   engine.NewDirectResponseEngine(),
		store:          store,
		staticDir:      cfg.StaticDir,
		forwardHeaders: cfg.ForwardHeaders,
	}

	return srv.routes(), nil
}

func initStore(cfg Config) storage.Store {
	switch strings.ToLower(cfg.StorageType) {
	case "memory", "inmemory", "local":
		log.Println("[INFO] Studio Storage Engine: MemoryStore (in-memory mode)")
		return storage.NewMemoryStore()

	case "dynamodb", "aws":
		tbl := cfg.DynamoDBTable
		if tbl == "" {
			tbl = "scenario_mock_platform"
		}
		awsCfg, err := awsconfig.LoadDefaultConfig(context.Background())
		if err != nil {
			log.Printf("[WARN] Studio: Failed to load AWS config for DynamoDB: %v. Falling back to memory.", err)
			return storage.NewDynamoDBStore(nil, tbl)
		}
		if endpoint := os.Getenv("DYNAMODB_ENDPOINT"); endpoint != "" {
			awsCfg.BaseEndpoint = &endpoint
		}
		ddbClient := dynamodb.NewFromConfig(awsCfg)
		log.Printf("[INFO] Studio Storage Engine: DynamoDBStore (table: %s, region: %s)", tbl, awsCfg.Region)
		return storage.NewDynamoDBStore(ddbClient, tbl)

	case "http", "rest", "gateway":
		timeout := time.Duration(cfg.HTTPTimeoutMs) * time.Millisecond
		log.Printf("[INFO] Studio Storage Engine: HTTPStore (baseUrl: %s, forwardHeaders: %v)", cfg.HTTPBaseURL, cfg.ForwardHeaders)
		return storage.NewHTTPStore(cfg.HTTPBaseURL, timeout)

	case "mongodb", "mongo":
		fallthrough
	default:
		uri := cfg.MongoURI
		if uri == "" {
			uri = "mongodb://localhost:27017"
		}
		dbName := cfg.MongoDBName
		if dbName == "" {
			dbName = "scenario_mock_platform"
		}

		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()

		mStore, err := storage.NewMongoStore(ctx, uri, dbName)
		if err != nil {
			log.Printf("[WARN] Studio MongoDB connection failed (%s/%s): %v. Falling back to MemoryStore.", uri, dbName, err)
			return storage.NewMemoryStore()
		}
		log.Printf("[INFO] Studio Storage Engine: MongoStore connected to %s/%s", uri, dbName)
		return mStore
	}
}

func (s *Server) routes() http.Handler {
	mux := http.NewServeMux()

	// Probes
	mux.HandleFunc("GET /healthz", s.handleHealth)
	mux.HandleFunc("GET /health", s.handleHealth)

	// In-memory legacy Scenarios CRUD
	mux.HandleFunc("GET /scenarios", s.handleListScenarios)
	mux.HandleFunc("POST /scenarios", s.handleCreateScenario)
	mux.HandleFunc("GET /scenarios/{id}", s.handleGetScenario)
	mux.HandleFunc("POST /scenarios/{id}/publish", s.handlePublishScenario)

	// In-memory legacy Mocks CRUD
	mux.HandleFunc("GET /mocks", s.handleListMocks)
	mux.HandleFunc("POST /mocks", s.handleCreateMock)
	mux.HandleFunc("GET /mocks/{id}", s.handleGetMock)
	mux.HandleFunc("DELETE /mocks/{id}", s.handleDeleteMock)

	// Resolution Endpoint
	mux.HandleFunc("POST /resolve", s.handleResolve)
	mux.HandleFunc("POST /mock/resolve", s.handleResolve)
	mux.HandleFunc("POST /api/resolve", s.handleResolve)

	// Studio Endpoints
	if s.store != nil {
		// Proxy sync
		mux.HandleFunc("GET /api/proxy/mocks", s.handleProxyMocks)

		// Bootstrap
		mux.HandleFunc("GET /api/studio/bootstrap", s.handleBootstrap)

		// Projects
		mux.HandleFunc("POST /api/studio/projects", s.handleCreateProject)
		mux.HandleFunc("PUT /api/studio/projects/{id}", s.handleUpdateProject)
		mux.HandleFunc("DELETE /api/studio/projects/{id}", s.handleDeleteProject)

		// APIs
		mux.HandleFunc("POST /api/studio/apis", s.handleCreateApi)
		mux.HandleFunc("PUT /api/studio/apis/{id}", s.handleUpdateApi)
		mux.HandleFunc("DELETE /api/studio/apis/{id}", s.handleDeleteApi)
		mux.HandleFunc("GET /api/studio/apis/health-check", s.handleApiHealthCheck)
		mux.HandleFunc("POST /api/studio/apis/{id}/validate", s.handleApiHealthCheck)

		// Scenarios
		mux.HandleFunc("POST /api/studio/scenarios", s.handleStudioCreateScenario)
		mux.HandleFunc("PUT /api/studio/scenarios/{id}", s.handleStudioUpdateScenario)
		mux.HandleFunc("POST /api/studio/scenarios/{id}/duplicate", s.handleDuplicateScenario)
		mux.HandleFunc("DELETE /api/studio/scenarios/{id}", s.handleStudioDeleteScenario)

		// Mocks
		mux.HandleFunc("POST /api/studio/mocks", s.handleStudioCreateMock)
		mux.HandleFunc("PUT /api/studio/mocks/{id}", s.handleStudioUpdateMock)
		mux.HandleFunc("POST /api/studio/mocks/{id}/duplicate", s.handleDuplicateMock)
		mux.HandleFunc("DELETE /api/studio/mocks/{id}", s.handleStudioDeleteMock)

		// History & Telemetry
		mux.HandleFunc("GET /api/studio/request-history", s.handleListHistory)
		mux.HandleFunc("POST /api/studio/request-history/telemetry", s.handleRecordTelemetry)
		mux.HandleFunc("POST /api/telemetry", s.handleRecordTelemetry)

		// Users, Invitations, Settings
		mux.HandleFunc("PUT /api/studio/users/{id}", s.handleUpdateUser)
		mux.HandleFunc("DELETE /api/studio/users/{id}", s.handleDeleteUser)
		mux.HandleFunc("POST /api/studio/invitations", s.handleCreateInvitation)
		mux.HandleFunc("DELETE /api/studio/invitations/{id}", s.handleDeleteInvitation)
		mux.HandleFunc("PUT /api/studio/settings", s.handleUpdateSettings)

		// Auth
		mux.HandleFunc("POST /api/auth/sso/direct", s.handleSsoDirect)
		mux.HandleFunc("GET /api/auth/session", s.handleAuthSession)
		mux.HandleFunc("POST /api/auth/logout", s.handleAuthLogout)
		mux.HandleFunc("POST /api/auth/recover-password", s.handleRecoverPassword)
		mux.HandleFunc("POST /api/auth/request-access", s.handleRequestAccess)
		mux.HandleFunc("POST /api/studio/match-inspector/evaluate", s.handleMatchInspectorEvaluate)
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

		// Captura os headers de autenticação do usuário (VPN/SSO) para repasse ao storage
		if len(s.forwardHeaders) > 0 {
			fwd := make(map[string]string, len(s.forwardHeaders))
			for _, name := range s.forwardHeaders {
				if v := r.Header.Get(name); v != "" {
					fwd[name] = v
				}
			}
			if len(fwd) > 0 {
				r = r.WithContext(storage.WithForwardedHeaders(r.Context(), fwd))
			}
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

func (s *Server) handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{
		"status":  "ok",
		"service": "scenario-mock-platform-api",
	})
}

// Scenarios Legacy (In-memory)
func (s *Server) handleListScenarios(w http.ResponseWriter, _ *http.Request) {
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

// Mocks Legacy (In-memory)
func (s *Server) handleListMocks(w http.ResponseWriter, _ *http.Request) {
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

// Resolve
func (s *Server) handleResolve(w http.ResponseWriter, r *http.Request) {
	var req domain.ResolveRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	if s.store != nil && req.ScenarioID != "" && req.Request.Method != "" {
		matched, err := s.store.FindMatchingMock(r.Context(), req.ScenarioID, req.Request.Method, req.Request.Path)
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

// Studio Proxy Mocks Snapshot
func (s *Server) handleProxyMocks(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	mocks, err := s.store.ListMocks(ctx)
	if err != nil {
		writeStoreError(w, err)
		return
	}

	type proxyResponse struct {
		Status  int               `json:"status"`
		Headers map[string]string `json:"headers"`
		Body    string            `json:"body"`
		DelayMs float64           `json:"delayMs"`
	}

	type proxyMockItem struct {
		ID             string                     `json:"id"`
		Name           string                     `json:"name,omitempty"`
		ScenarioID     string                     `json:"scenarioId"`
		ProjectID      string                     `json:"projectId"`
		TargetApiID    string                     `json:"targetApiId,omitempty"`
		TargetHost     string                     `json:"targetHost,omitempty"`
		OriginApiID    string                     `json:"originApiId,omitempty"`
		OriginHost     string                     `json:"originHost,omitempty"`
		Method         string                     `json:"method"`
		Endpoint       string                     `json:"endpoint"`
		Status         string                     `json:"status"`
		Priority       int                        `json:"priority"`
		MatchingGroups []domain.MatchingRuleGroup `json:"matchingGroups,omitempty"`
		Response       proxyResponse              `json:"response"`
	}

	apis, _ := s.store.ListApis(r.Context())
	apiHostMap := make(map[string]string)
	for _, a := range apis {
		host := a.BaseUrl
		host = strings.TrimPrefix(host, "http://")
		host = strings.TrimPrefix(host, "https://")
		host = strings.Split(host, "/")[0]
		apiHostMap[a.ID] = host
		apiHostMap[host] = host
	}

	result := make([]proxyMockItem, 0, len(mocks))
	for _, m := range mocks {
		headersMap := make(map[string]string)
		for _, hdr := range m.Response.Headers {
			if hdr.Key != "" {
				headersMap[hdr.Key] = hdr.Value
			}
		}

		delayMs := float64(0)
		if m.Response.Delay.Type == "FIXED" {
			delayMs = m.Response.Delay.FixedMs
		}

		targetHost := ""
		if m.TargetApiId != "" {
			if h, ok := apiHostMap[m.TargetApiId]; ok {
				targetHost = h
			} else {
				targetHost = strings.TrimPrefix(m.TargetApiId, "http://")
				targetHost = strings.TrimPrefix(targetHost, "https://")
				targetHost = strings.Split(targetHost, "/")[0]
			}
		}

		originHost := ""
		if m.OriginApiId != "" {
			if h, ok := apiHostMap[m.OriginApiId]; ok {
				originHost = h
			} else {
				originHost = strings.TrimPrefix(m.OriginApiId, "http://")
				originHost = strings.TrimPrefix(originHost, "https://")
				originHost = strings.Split(originHost, "/")[0]
			}
		}

		result = append(result, proxyMockItem{
			ID:             m.ID,
			Name:           m.Name,
			ScenarioID:     m.ScenarioId,
			ProjectID:      m.ProjectId,
			TargetApiID:    m.TargetApiId,
			TargetHost:     targetHost,
			OriginApiID:    m.OriginApiId,
			OriginHost:     originHost,
			Method:         m.Method,
			Endpoint:       m.Endpoint,
			Status:         m.Status,
			Priority:       m.Priority,
			MatchingGroups: m.MatchingGroups,
			Response: proxyResponse{
				Status:  m.Response.Status,
				Headers: headersMap,
				Body:    m.Response.Body,
				DelayMs: delayMs,
			},
		})
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"version": time.Now().UnixMilli(),
		"mocks":   result,
	})
}

// Studio Bootstrap
func (s *Server) handleBootstrap(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	data, err := s.store.GetBootstrap(ctx)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	data.CurrentUser = s.resolveUserFromHeaders(r)
	writeJSON(w, http.StatusOK, data)
}

// Studio Projects
func (s *Server) handleCreateProject(w http.ResponseWriter, r *http.Request) {
	var p domain.StudioProject
	if err := json.NewDecoder(r.Body).Decode(&p); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if p.ID == "" {
		p.ID = randomID("prj")
	}
	now := time.Now().UTC().Format(time.RFC3339)
	p.CreatedAt = now
	p.UpdatedAt = now
	if p.Status == "" {
		p.Status = "Ativo"
	}
	res, err := s.store.CreateProject(r.Context(), p)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (s *Server) handleUpdateProject(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var p domain.StudioProject
	if err := json.NewDecoder(r.Body).Decode(&p); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	p.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	res, err := s.store.UpdateProject(r.Context(), id, p)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleDeleteProject(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.store.DeleteProject(r.Context(), id); err != nil {
		writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// Studio APIs
func (s *Server) handleCreateApi(w http.ResponseWriter, r *http.Request) {
	var a domain.StudioApi
	if err := json.NewDecoder(r.Body).Decode(&a); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if a.ID == "" {
		a.ID = randomID("api")
	}
	now := time.Now().UTC().Format(time.RFC3339)
	a.CreatedAt = now
	a.UpdatedAt = now
	if a.Status == "" {
		a.Status = "Ativa"
	}
	res, err := s.store.CreateApi(r.Context(), a)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (s *Server) handleUpdateApi(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var a domain.StudioApi
	if err := json.NewDecoder(r.Body).Decode(&a); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	a.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	res, err := s.store.UpdateApi(r.Context(), id, a)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleDeleteApi(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.store.DeleteApi(r.Context(), id); err != nil {
		writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleApiHealthCheck(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	apis, _ := s.store.ListApis(ctx)
	settings, _ := s.store.GetSettings(ctx)

	writeJSON(w, http.StatusOK, map[string]any{
		"checkedAt":           time.Now().UTC().Format(time.RFC3339),
		"mockApiHost":         settings.MockApiHost,
		"healthcheckEndpoint": settings.MockApiHost + settings.MockApiHealthcheckPath,
		"accessGroupName":     settings.AccessGroupName,
		"totalProbed":         len(apis),
		"readyCount":          len(apis),
		"onboardingCount":     0,
		"apis":                apis,
		"diagnostics":         []any{},
	})
}

// Studio Scenarios
func (s *Server) handleStudioCreateScenario(w http.ResponseWriter, r *http.Request) {
	var sc domain.StudioScenario
	if err := json.NewDecoder(r.Body).Decode(&sc); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if sc.ID == "" {
		sc.ID = randomID("scn")
	}
	now := time.Now().UTC().Format(time.RFC3339)
	sc.CreatedAt = now
	sc.UpdatedAt = now
	if sc.Status == "" {
		sc.Status = "Ativo"
	}
	if sc.Environment == "" {
		sc.Environment = "Staging"
	}
	res, err := s.store.CreateScenario(r.Context(), sc)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (s *Server) handleStudioUpdateScenario(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var sc domain.StudioScenario
	if err := json.NewDecoder(r.Body).Decode(&sc); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	sc.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	res, err := s.store.UpdateScenario(r.Context(), id, sc)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleDuplicateScenario(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	ctx := r.Context()
	existing, err := s.store.GetScenario(ctx, id)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "SCENARIO_NOT_FOUND"})
		return
	}
	dup := *existing
	dup.ID = randomID("scn")
	dup.Name = dup.Name + " (Cópia)"
	now := time.Now().UTC().Format(time.RFC3339)
	dup.CreatedAt = now
	dup.UpdatedAt = now
	res, err := s.store.CreateScenario(ctx, dup)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (s *Server) handleStudioDeleteScenario(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.store.DeleteScenario(r.Context(), id); err != nil {
		writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// Studio Mocks
func (s *Server) handleStudioCreateMock(w http.ResponseWriter, r *http.Request) {
	var m domain.StudioMock
	if err := json.NewDecoder(r.Body).Decode(&m); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if m.ID == "" {
		m.ID = randomID("mck")
	}
	now := time.Now().UTC().Format(time.RFC3339)
	m.CreatedAt = now
	m.UpdatedAt = now
	if m.Status == "" {
		m.Status = "Ativo"
	}
	if m.TtlSeconds > 0 {
		exp := time.Now().UTC().Add(time.Duration(m.TtlSeconds) * time.Second).Format(time.RFC3339)
		m.ExpiresAt = exp
	}
	res, err := s.store.CreateMock(r.Context(), m)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (s *Server) handleStudioUpdateMock(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var m domain.StudioMock
	if err := json.NewDecoder(r.Body).Decode(&m); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	m.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	if m.TtlSeconds > 0 {
		exp := time.Now().UTC().Add(time.Duration(m.TtlSeconds) * time.Second).Format(time.RFC3339)
		m.ExpiresAt = exp
	}
	res, err := s.store.UpdateMock(r.Context(), id, m)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleDuplicateMock(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	ctx := r.Context()
	existing, err := s.store.GetMock(ctx, id)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "MOCK_NOT_FOUND"})
		return
	}
	dup := *existing
	dup.ID = randomID("mck")
	dup.Name = dup.Name + "_copia"
	now := time.Now().UTC().Format(time.RFC3339)
	dup.CreatedAt = now
	dup.UpdatedAt = now
	res, err := s.store.CreateMock(ctx, dup)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (s *Server) handleStudioDeleteMock(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.store.DeleteMock(r.Context(), id); err != nil {
		writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// History & Telemetry
func (s *Server) handleListHistory(w http.ResponseWriter, r *http.Request) {
	list, err := s.store.ListHistory(r.Context(), 100)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) handleRecordTelemetry(w http.ResponseWriter, r *http.Request) {
	var item domain.StudioRequestHistoryItem
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if item.ID == "" {
		item.ID = randomID("req")
	}
	now := time.Now().UTC()
	if item.Timestamp == "" {
		item.Timestamp = now.Format(time.RFC3339)
	}
	if item.FormattedTimestamp == "" {
		item.FormattedTimestamp = now.Format("02/01/2006 15:04:05")
	}
	if item.TraceId == "" && item.ExecutionId != "" {
		item.TraceId = item.ExecutionId
	} else if item.TraceId == "" {
		item.TraceId = randomID("trace")
	}
	if item.MatchingResult == "" {
		if item.ExecutionMode == "INBOUND_ENTRY" {
			item.MatchingResult = "INBOUND_ENTRY"
		} else if item.ExecutionMode == "MOCKED" {
			item.MatchingResult = "MATCHED"
		} else {
			item.MatchingResult = "REAL_CALL"
		}
	}
	if item.DiagnosticSummary == "" {
		if item.ExecutionMode == "INBOUND_ENTRY" {
			item.DiagnosticSummary = "Requisição de entrada capturada pelo Inbound Filter."
		} else if item.ExecutionMode == "REAL_CALL" {
			item.DiagnosticSummary = "Integração não mockada no cenário: chamada executada na API Real."
		} else {
			item.DiagnosticSummary = "Mock resolvido pela API de Mock."
		}
	}
	if item.Scheme == "" {
		if proto := item.RequestHeaders["X-Forwarded-Proto"]; proto != "" {
			item.Scheme = strings.ToLower(proto)
		} else if proto := item.RequestHeaders["x-forwarded-proto"]; proto != "" {
			item.Scheme = strings.ToLower(proto)
		} else if strings.Contains(item.Host, ":443") || strings.HasPrefix(item.Endpoint, "https://") {
			item.Scheme = "https"
		} else {
			item.Scheme = "http"
		}
	}
	if item.Protocol == "" {
		if item.Scheme == "https" {
			item.Protocol = "HTTP/2"
		} else {
			item.Protocol = "HTTP/1.1"
		}
	}
	if item.SelectedMockId != "" && item.SelectedMockName == "" {
		if m, err := s.store.GetMock(r.Context(), item.SelectedMockId); err == nil && m.Name != "" {
			item.SelectedMockName = m.Name
		}
	}

	res, err := s.store.InsertHistoryItem(r.Context(), item)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

// Users, Invitations, Settings
func (s *Server) handleUpdateUser(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var u domain.WorkspaceMember
	if err := json.NewDecoder(r.Body).Decode(&u); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	res, err := s.store.UpdateUser(r.Context(), id, u)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleDeleteUser(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.store.DeleteUser(r.Context(), id); err != nil {
		writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleCreateInvitation(w http.ResponseWriter, r *http.Request) {
	var inv domain.WorkspaceInvitation
	if err := json.NewDecoder(r.Body).Decode(&inv); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	inv.ID = randomID("inv")
	now := time.Now().UTC()
	inv.CreatedAt = now.Format(time.RFC3339)
	inv.ExpiresAt = now.Add(7 * 24 * time.Hour).Format(time.RFC3339)
	inv.Status = "Pendente"
	res, err := s.store.CreateInvitation(r.Context(), inv)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (s *Server) handleDeleteInvitation(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.store.DeleteInvitation(r.Context(), id); err != nil {
		writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleUpdateSettings(w http.ResponseWriter, r *http.Request) {
	var cfg domain.WorkspaceSettingsConfig
	if err := json.NewDecoder(r.Body).Decode(&cfg); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	res, err := s.store.UpdateSettings(r.Context(), cfg)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

// Auth endpoints
func (s *Server) handleSsoDirect(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Provider string `json:"provider"`
		Email    string `json:"email"`
		Name     string `json:"name"`
		Role     string `json:"role"`
	}
	_ = json.NewDecoder(r.Body).Decode(&body)
	if body.Email == "" {
		body.Email = "admin@empresa.com"
	}
	if body.Name == "" {
		body.Name = "Administrador"
	}
	if body.Role == "" {
		body.Role = "PLATFORM_ADMIN"
	}

	session := map[string]any{
		"authenticated": true,
		"user": map[string]any{
			"id":          "usr_sso_session",
			"email":       body.Email,
			"name":        body.Name,
			"role":        body.Role,
			"provider":    body.Provider,
			"accessToken": "sso_token_" + randomID("tok"),
		},
	}
	writeJSON(w, http.StatusOK, session)
}

func (s *Server) resolveUserFromHeaders(r *http.Request) map[string]any {
	// 1. Extrai cabeçalhos corporativos de identidade (Reverse Proxy, API Gateway, VPN, ALB, OIDC)
	email := r.Header.Get("X-User-Email")
	if email == "" {
		email = r.Header.Get("X-Forwarded-Email")
	}
	if email == "" {
		email = r.Header.Get("X-Remote-User")
	}
	if email == "" {
		email = r.Header.Get("X-Forwarded-User")
	}
	if email == "" {
		email = r.Header.Get("X-Auth-Request-Email")
	}
	if email == "" {
		email = r.Header.Get("x-amzn-oidc-identity")
	}

	name := r.Header.Get("X-User-Name")
	if name == "" {
		name = r.Header.Get("X-Forwarded-Name")
	}
	if name == "" {
		name = r.Header.Get("X-Auth-Request-User")
	}

	role := r.Header.Get("X-User-Role")
	if role == "" {
		role = r.Header.Get("X-Forwarded-Role")
	}

	groupsHeader := r.Header.Get("X-User-Groups")
	var groups []string
	if groupsHeader != "" {
		for _, g := range strings.Split(groupsHeader, ",") {
			if tg := strings.TrimSpace(g); tg != "" {
				groups = append(groups, tg)
			}
		}
	}
	if len(groups) == 0 {
		groups = []string{"eng-core", "api-mock-studio-admins", "ag-api-mock-studio-consumers"}
	}

	// Fallback padrão corporativo para acesso direto/desenvolvimento
	isCorporateGateway := email != ""
	if email == "" {
		email = "adilson.cruz@empresa.com"
	}
	if name == "" {
		name = "Adilson Cruz"
	}
	if role == "" {
		role = "Owner"
	}

	provider := "corporate-sso"
	providerName := "Corporate SSO / Gateway IAM"
	if !isCorporateGateway {
		providerName = "Autenticação Transparente (Ambiente Corporativo)"
	}

	userPrefix := strings.ReplaceAll(strings.Split(email, "@")[0], ".", "_")

	return map[string]any{
		"id":           "usr_" + userPrefix,
		"email":        email,
		"name":         name,
		"role":         role,
		"studioRole":   role,
		"provider":     provider,
		"providerName": providerName,
		"protocol":     "OIDC",
		"groups":       groups,
		"tenantId":     "corp-internal",
		"sessionId":    "sess_auto_" + randomID("s"),
		"accessToken":  "tk_corp_sso_" + randomID("tok"),
		"issuedAt":     time.Now().UTC().Format(time.RFC3339),
		"expiresAt":    time.Now().Add(24 * time.Hour).UTC().Format(time.RFC3339),
		"idTokenClaims": map[string]any{
			"sub":           email,
			"email":         email,
			"name":          name,
			"access_groups": groups,
			"auth_method":   "HEADER_INHERITED",
			"environment":   "internal",
		},
	}
}

func (s *Server) handleAuthSession(w http.ResponseWriter, r *http.Request) {
	user := s.resolveUserFromHeaders(r)
	writeJSON(w, http.StatusOK, map[string]any{
		"authenticated": true,
		"user":          user,
	})
}

func (s *Server) handleAuthLogout(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (s *Server) handleRecoverPassword(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"ok":                true,
		"message":           "Se o e-mail informado estiver vinculado a uma conta ativa, você receberá instruções.",
		"resetTokenPreview": randomID("rst"),
	})
}

func (s *Server) handleRequestAccess(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"ok":        true,
		"requestId": randomID("acc"),
		"message":   "Solicitação enviada aos administradores do workspace.",
	})
}

type matchInspectorEvalRequest struct {
	ScenarioID      string            `json:"scenarioId"`
	IntegrationID   string            `json:"integrationId"`
	Method          string            `json:"method"`
	Endpoint        string            `json:"endpoint"`
	Headers         map[string]string `json:"headers"`
	Query           map[string]string `json:"query"`
	Body            string            `json:"body"`
	RecordInHistory bool              `json:"recordInHistory"`
}

func extractJSONPathField(data any, path string) (any, bool) {
	cleanPath := strings.TrimPrefix(path, "$.")
	cleanPath = strings.TrimPrefix(cleanPath, "$")
	cleanPath = strings.TrimPrefix(cleanPath, ".")
	parts := strings.Split(cleanPath, ".")

	current := data
	for _, part := range parts {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		m, ok := current.(map[string]any)
		if !ok {
			return nil, false
		}
		val, exists := m[part]
		if !exists {
			return nil, false
		}
		current = val
	}
	return current, true
}

func evalConditionMatch(cond domain.MatchingCondition, headers map[string]string, query map[string]string, parsedBody map[string]any) (bool, string, float64) {
	var actualStr string
	var found bool

	switch strings.ToUpper(cond.Source) {
	case "HEADER":
		for k, v := range headers {
			if strings.EqualFold(k, cond.Field) {
				actualStr = v
				found = true
				break
			}
		}
	case "QUERY_PARAM", "QUERY":
		if query != nil {
			actualStr = query[cond.Field]
			found = actualStr != ""
		}
	case "BODY_JSONPATH", "BODY":
		if parsedBody != nil {
			val, exists := extractJSONPathField(parsedBody, cond.Field)
			if exists {
				found = true
				actualStr = fmt.Sprintf("%v", val)
			}
		}
	default:
		if parsedBody != nil {
			val, exists := extractJSONPathField(parsedBody, cond.Field)
			if exists {
				found = true
				actualStr = fmt.Sprintf("%v", val)
			}
		}
	}

	op := strings.ToUpper(cond.Operator)
	if op == "" {
		op = "EQUALS"
	}

	matched := false
	switch op {
	case "EQUALS":
		matched = strings.EqualFold(strings.TrimSpace(actualStr), strings.TrimSpace(cond.ExpectedValue))
	case "NOT_EQUALS":
		matched = !strings.EqualFold(strings.TrimSpace(actualStr), strings.TrimSpace(cond.ExpectedValue))
	case "CONTAINS":
		matched = strings.Contains(strings.ToLower(actualStr), strings.ToLower(cond.ExpectedValue))
	case "REGEX":
		re, err := regexp.Compile(cond.ExpectedValue)
		if err == nil {
			matched = re.MatchString(actualStr)
		}
	case "EXISTS":
		matched = found
	case "GREATER_THAN":
		actNum, err1 := strconv.ParseFloat(actualStr, 64)
		expNum, err2 := strconv.ParseFloat(cond.ExpectedValue, 64)
		matched = err1 == nil && err2 == nil && actNum > expNum
	case "LESS_THAN":
		actNum, err1 := strconv.ParseFloat(actualStr, 64)
		expNum, err2 := strconv.ParseFloat(cond.ExpectedValue, 64)
		matched = err1 == nil && err2 == nil && actNum < expNum
	default:
		matched = strings.EqualFold(strings.TrimSpace(actualStr), strings.TrimSpace(cond.ExpectedValue))
	}

	w := cond.Weight
	if w <= 0 {
		w = 10.0
	}

	earned := 0.0
	if matched {
		earned = w
	}
	return matched, actualStr, earned
}

func (s *Server) handleMatchInspectorEvaluate(w http.ResponseWriter, r *http.Request) {
	start := time.Now()
	var req matchInspectorEvalRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	ctx := r.Context()
	mocks, _ := s.store.ListMocks(ctx)
	scenarios, _ := s.store.ListScenarios(ctx)
	apis, _ := s.store.ListApis(ctx)

	scenarioFilter := req.ScenarioID
	if scenarioFilter == "" || scenarioFilter == "ALL" {
		for k, v := range req.Headers {
			if strings.EqualFold(k, "X-Scenario-Id") && strings.TrimSpace(v) != "" {
				scenarioFilter = strings.TrimSpace(v)
				break
			}
		}
	}

	var currentScenario *domain.StudioScenario
	for _, sc := range scenarios {
		if sc.ID == scenarioFilter {
			scCopy := sc
			currentScenario = &scCopy
			break
		}
	}

	scenarioName := scenarioFilter
	if currentScenario != nil {
		scenarioName = currentScenario.Name
	} else if scenarioFilter == "" || scenarioFilter == "ALL" {
		scenarioName = "Todos os Cenários"
	}

	var parsedBody map[string]any
	if strings.TrimSpace(req.Body) != "" {
		_ = json.Unmarshal([]byte(req.Body), &parsedBody)
	}

	targetEndpoint := req.Endpoint
	if targetEndpoint != "" && !strings.HasPrefix(targetEndpoint, "/") {
		targetEndpoint = "/" + targetEndpoint
	}

	type evaluatedConditionDetail struct {
		ConditionID     string  `json:"conditionId"`
		GroupName       string  `json:"groupName"`
		LogicalOperator string  `json:"logicalOperator"`
		Source          string  `json:"source"`
		Field           string  `json:"field"`
		Operator        string  `json:"operator"`
		ExpectedValue   string  `json:"expectedValue"`
		ActualValue     string  `json:"actualValue"`
		Matched         bool    `json:"matched"`
		Required        bool    `json:"required"`
		Weight          float64 `json:"weight"`
		EarnedWeight    float64 `json:"earnedWeight"`
	}

	type evaluatedGroupSummary struct {
		GroupID         string `json:"groupId"`
		GroupName       string `json:"groupName"`
		LogicalOperator string `json:"logicalOperator"`
		Passed          bool   `json:"passed"`
		MatchedCount    int    `json:"matchedCount"`
		TotalCount      int    `json:"totalCount"`
	}

	type evaluatedMockCandidate struct {
		MockID                 string                     `json:"mockId"`
		MockName               string                     `json:"mockName"`
		HTTPStatus             int                        `json:"httpStatus"`
		Eligible               bool                       `json:"eligible"`
		Matched                bool                       `json:"matched"`
		TotalScore             float64                    `json:"totalScore"`
		MaxPossibleScore       float64                    `json:"maxPossibleScore"`
		Priority               int                        `json:"priority"`
		SelectionReason        string                     `json:"selectionReason"`
		RejectionReason        string                     `json:"rejectionReason,omitempty"`
		EvaluatedConditions    []evaluatedConditionDetail `json:"evaluatedConditions"`
		EvaluatedGroupsSummary []evaluatedGroupSummary    `json:"evaluatedGroupsSummary"`
	}

	candidates := make([]evaluatedMockCandidate, 0)

	for _, m := range mocks {
		// Filter by scenario
		if scenarioFilter != "" && scenarioFilter != "ALL" && m.ScenarioId != scenarioFilter {
			continue
		}

		mockEndpoint := m.Endpoint
		if !strings.HasPrefix(mockEndpoint, "/") {
			mockEndpoint = "/" + mockEndpoint
		}

		eligible := true
		rejection := ""

		if m.Status != "Ativo" && m.Status != "ACTIVE" && m.Status != "" {
			eligible = false
			rejection = "Mock desativado no Studio."
		} else if targetEndpoint != "" && mockEndpoint != targetEndpoint {
			eligible = false
			rejection = fmt.Sprintf("Endpoint divergente: esperado '%s', mock configurado para '%s'.", targetEndpoint, mockEndpoint)
		} else if req.Method != "" && !strings.EqualFold(m.Method, req.Method) {
			eligible = false
			rejection = fmt.Sprintf("Método HTTP divergente: esperado '%s', mock '%s'.", req.Method, m.Method)
		}

		condDetails := make([]evaluatedConditionDetail, 0)
		groupSummaries := make([]evaluatedGroupSummary, 0)
		totalEarned := 0.0
		maxScore := 0.0
		allGroupsPassed := true

		if len(m.MatchingGroups) > 0 {
			for _, grp := range m.MatchingGroups {
				isOr := strings.ToUpper(grp.LogicalOperator) == "OR"
				gPassed := true
				gMatchedCount := 0
				gTotal := len(grp.Conditions)

				for _, cond := range grp.Conditions {
					isMatched, actualVal, earned := evalConditionMatch(cond, req.Headers, req.Query, parsedBody)
					weight := cond.Weight
					if weight <= 0 {
						weight = 10.0
					}
					maxScore += weight
					totalEarned += earned

					condDetails = append(condDetails, evaluatedConditionDetail{
						ConditionID:     cond.ID,
						GroupName:       grp.Name,
						LogicalOperator: grp.LogicalOperator,
						Source:          cond.Source,
						Field:           cond.Field,
						Operator:        cond.Operator,
						ExpectedValue:   cond.ExpectedValue,
						ActualValue:     actualVal,
						Matched:         isMatched,
						Required:        cond.Required,
						Weight:          weight,
						EarnedWeight:    earned,
					})

					if isMatched {
						gMatchedCount++
					} else {
						if !isOr && cond.Required {
							gPassed = false
						}
					}
				}

				if isOr {
					gPassed = gMatchedCount > 0
				} else if gMatchedCount < gTotal {
					gPassed = false
				}

				if !gPassed {
					allGroupsPassed = false
				}

				groupSummaries = append(groupSummaries, evaluatedGroupSummary{
					GroupID:         grp.ID,
					GroupName:       grp.Name,
					LogicalOperator: grp.LogicalOperator,
					Passed:          gPassed,
					MatchedCount:    gMatchedCount,
					TotalCount:      gTotal,
				})
			}
		}

		matched := eligible && allGroupsPassed
		selReason := ""
		if matched {
			if len(m.MatchingGroups) > 0 {
				selReason = fmt.Sprintf("Regras de matching aprovadas com pontuação %.0f/%.0f.", totalEarned, maxScore)
			} else {
				selReason = "Mock de fallback aprovado por correspondência de rota e método."
			}
		} else if eligible && !allGroupsPassed {
			rejection = "Uma ou mais condições de matching (Header/Body/Query) não foram satisfeitas."
		}

		candidates = append(candidates, evaluatedMockCandidate{
			MockID:                 m.ID,
			MockName:               m.Name,
			HTTPStatus:             m.Response.Status,
			Eligible:               eligible,
			Matched:                matched,
			TotalScore:             totalEarned,
			MaxPossibleScore:       maxScore,
			Priority:               m.Priority,
			SelectionReason:        selReason,
			RejectionReason:        rejection,
			EvaluatedConditions:    condDetails,
			EvaluatedGroupsSummary: groupSummaries,
		})
	}

	// Sort candidates: matched DESC -> totalScore DESC -> priority DESC -> mockId ASC
	sort.Slice(candidates, func(i, j int) bool {
		if candidates[i].Matched != candidates[j].Matched {
			return candidates[i].Matched
		}
		if candidates[i].TotalScore != candidates[j].TotalScore {
			return candidates[i].TotalScore > candidates[j].TotalScore
		}
		if candidates[i].Priority != candidates[j].Priority {
			return candidates[i].Priority > candidates[j].Priority
		}
		return candidates[i].MockID < candidates[j].MockID
	})

	var selectedMock *domain.StudioMock
	if len(candidates) > 0 && candidates[0].Matched {
		for _, m := range mocks {
			if m.ID == candidates[0].MockID {
				mCopy := m
				selectedMock = &mCopy
				break
			}
		}
	}

	// Resolve target and origin API names
	targetApiName := "Serviço de Destino"
	originApiName := "Qualquer Origem"
	if selectedMock != nil {
		for _, a := range apis {
			if a.ID == selectedMock.TargetApiId {
				targetApiName = a.Name
			}
			if a.ID == selectedMock.OriginApiId {
				originApiName = a.Name
			}
		}
	}

	elapsed := time.Since(start).Milliseconds()

	// Optionally record execution telemetry in history if requested
	if req.RecordInHistory && selectedMock != nil {
		hostVal := targetApiName
		for _, a := range apis {
			if a.ID == selectedMock.TargetApiId {
				hostVal = strings.TrimPrefix(a.BaseUrl, "http://")
				hostVal = strings.TrimPrefix(hostVal, "https://")
				hostVal = strings.Split(hostVal, "/")[0]
			}
		}

		histItem := domain.StudioRequestHistoryItem{
			ID:                 randomID("req"),
			TraceId:            "trace-" + randomID("eval"),
			ExecutionId:        "exec-" + randomID("eval"),
			ExecutionMode:      "MOCKED",
			Timestamp:          time.Now().UTC().Format(time.RFC3339),
			FormattedTimestamp: time.Now().Format("02/01/2006 15:04:05"),
			ScenarioId:         req.ScenarioID,
			IntegrationId:      req.IntegrationID,
			OriginApiId:        originApiName,
			Host:               hostVal,
			TargetApiId:        selectedMock.TargetApiId,
			Method:             req.Method,
			Endpoint:           req.Endpoint,
			HttpStatus:         selectedMock.Response.Status,
			DurationMs:         float64(elapsed),
			SelectedMockId:     selectedMock.ID,
			MatchingResult:     "MATCHED",
			ResolutionStrategy: "AUTOMATIC_MATCHING",
			RequestBody:        req.Body,
			ResponseBody:       selectedMock.Response.Body,
			DiagnosticSummary:  fmt.Sprintf("Simulação de Match Inspector: selecionado mock %s.", selectedMock.ID),
		}
		_, _ = s.store.InsertHistoryItem(ctx, histItem)
	}

	res := map[string]any{
		"evaluatedAt":        time.Now().UTC().Format(time.RFC3339),
		"evaluationTimeMs":   elapsed,
		"scenarioId":         req.ScenarioID,
		"scenarioName":       scenarioName,
		"integrationId":      req.IntegrationID,
		"integrationName":    "Avaliação Automática",
		"originApiName":      originApiName,
		"targetApiName":      targetApiName,
		"resolutionStrategy": "AUTOMATIC_MATCHING",
		"selectedMock":       selectedMock,
		"candidatesCount":    len(candidates),
		"candidates":         candidates,
	}

	writeJSON(w, http.StatusOK, res)
}
