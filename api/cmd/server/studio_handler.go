package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/org/scenario-mock-platform/api/internal/domain"
	"github.com/org/scenario-mock-platform/api/internal/storage"
)

func randomID(prefix string) string {
	b := make([]byte, 4)
	_, _ = rand.Read(b)
	return fmt.Sprintf("%s_%s", prefix, hex.EncodeToString(b))
}

type StudioHandler struct {
	store *storage.MongoStore
}

func NewStudioHandler(store *storage.MongoStore) *StudioHandler {
	return &StudioHandler{store: store}
}

// GET /api/proxy/mocks - Snapshot endpoint for Mock Proxy
func (h *StudioHandler) handleProxyMocks(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	mocks, err := h.store.ListMocks(ctx)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	type proxyResponse struct {
		Status  int               `json:"status"`
		Headers map[string]string `json:"headers"`
		Body    string            `json:"body"`
		DelayMs float64           `json:"delayMs"`
	}

	type proxyMockItem struct {
		ID         string        `json:"id"`
		ScenarioID string        `json:"scenarioId"`
		ProjectID  string        `json:"projectId"`
		Method     string        `json:"method"`
		Endpoint   string        `json:"endpoint"`
		Status     string        `json:"status"`
		Priority   int           `json:"priority"`
		Response   proxyResponse `json:"response"`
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

		result = append(result, proxyMockItem{
			ID:         m.ID,
			ScenarioID: m.ScenarioId,
			ProjectID:  m.ProjectId,
			Method:     m.Method,
			Endpoint:   m.Endpoint,
			Status:     m.Status,
			Priority:   m.Priority,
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

// GET /api/studio/bootstrap
func (h *StudioHandler) handleBootstrap(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	data, err := h.store.GetBootstrap(ctx)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	// Seed initial demo data if empty
	nowStr := time.Now().UTC().Format(time.RFC3339)
	if len(data.Projects) == 0 {
		defProj := domain.StudioProject{
			ID:          "proj_demo",
			Name:        "E-Commerce Checkout & Pagamentos",
			Description: "Plataforma de checkout com microsserviços integrados via Mock Proxy",
			Status:      "Ativo",
			Tags:        []string{"checkout", "pagamento", "multi-hop"},
			CreatedAt:   nowStr,
			UpdatedAt:   nowStr,
			CreatedBy:   "Adilson Cruz",
		}
		_, _ = h.store.CreateProject(ctx, defProj)
		data.Projects = []domain.StudioProject{defProj}
	}

	if len(data.Apis) == 0 {
		seedApis := []domain.StudioApi{
			{
				ID:               "api_checkout",
				Name:             "Checkout Orchestrator",
				ProjectId:        "proj_demo",
				ApiType:          "Origem",
				BaseUrl:          "http://localhost:3000",
				Description:      "Orquestrador de checkout responsável por coordenar validação de estoque, antifraude e pagamento.",
				DefaultTimeoutMs: 5000,
				Status:           "Ativa",
				RecentEndpoints:  []domain.StudioApiEndpointSummary{{Method: "POST", Path: "/checkout", AvgLatencyMs: 45, RequestsCount: 12}},
				CreatedAt:        nowStr,
				UpdatedAt:        nowStr,
			},
			{
				ID:               "api_estoque",
				Name:             "Serviço de Estoque",
				ProjectId:        "proj_demo",
				ApiType:          "Destino",
				BaseUrl:          "http://localhost:8083",
				Description:      "API Real de estoque para consulta e reserva de produtos físicos.",
				DefaultTimeoutMs: 3000,
				Status:           "Ativa",
				RecentEndpoints:  []domain.StudioApiEndpointSummary{{Method: "GET", Path: "/v1/estoque/PROD_IPHONE_15", AvgLatencyMs: 14, RequestsCount: 8}},
				CreatedAt:        nowStr,
				UpdatedAt:        nowStr,
			},
			{
				ID:               "api_antifraude",
				Name:             "Serviço Antifraude",
				ProjectId:        "proj_demo",
				ApiType:          "Destino",
				BaseUrl:          "http://localhost:8084",
				Description:      "API de pontuação de risco e biometria com mock configurado no cenário.",
				DefaultTimeoutMs: 4000,
				Status:           "Ativa",
				RecentEndpoints:  []domain.StudioApiEndpointSummary{{Method: "POST", Path: "/v1/antifraude/analisar", AvgLatencyMs: 6, RequestsCount: 8}},
				CreatedAt:        nowStr,
				UpdatedAt:        nowStr,
			},
			{
				ID:               "api_pagamento",
				Name:             "Gateway de Pagamento",
				ProjectId:        "proj_demo",
				ApiType:          "Destino",
				BaseUrl:          "http://localhost:8082",
				Description:      "Gateway que processa cartões/PIX e propaga X-Scenario-Id para a adquirente.",
				DefaultTimeoutMs: 6000,
				Status:           "Ativa",
				RecentEndpoints:  []domain.StudioApiEndpointSummary{{Method: "POST", Path: "/v1/pagamentos/processar", AvgLatencyMs: 38, RequestsCount: 8}},
				CreatedAt:        nowStr,
				UpdatedAt:        nowStr,
			},
			{
				ID:               "api_adquirente",
				Name:             "Adquirente Bancária",
				ProjectId:        "proj_demo",
				ApiType:          "Destino",
				BaseUrl:          "http://localhost:8086",
				Description:      "Adquirente downstream chamada pelo gateway de pagamento, mockada via proxy.",
				DefaultTimeoutMs: 5000,
				Status:           "Ativa",
				RecentEndpoints:  []domain.StudioApiEndpointSummary{{Method: "POST", Path: "/v1/adquirente/autorizar", AvgLatencyMs: 8, RequestsCount: 8}},
				CreatedAt:        nowStr,
				UpdatedAt:        nowStr,
			},
		}
		for _, a := range seedApis {
			_, _ = h.store.CreateApi(ctx, a)
		}
		data.Apis = seedApis
	}

	writeJSON(w, http.StatusOK, data)
}

// Projects
func (h *StudioHandler) handleCreateProject(w http.ResponseWriter, r *http.Request) {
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
	res, err := h.store.CreateProject(r.Context(), p)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (h *StudioHandler) handleUpdateProject(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var p domain.StudioProject
	if err := json.NewDecoder(r.Body).Decode(&p); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	p.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	res, err := h.store.UpdateProject(r.Context(), id, p)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (h *StudioHandler) handleDeleteProject(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := h.store.DeleteProject(r.Context(), id); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// APIs
func (h *StudioHandler) handleCreateApi(w http.ResponseWriter, r *http.Request) {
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
	res, err := h.store.CreateApi(r.Context(), a)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (h *StudioHandler) handleUpdateApi(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var a domain.StudioApi
	if err := json.NewDecoder(r.Body).Decode(&a); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	a.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	res, err := h.store.UpdateApi(r.Context(), id, a)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (h *StudioHandler) handleDeleteApi(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := h.store.DeleteApi(r.Context(), id); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *StudioHandler) handleApiHealthCheck(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	apis, _ := h.store.ListApis(ctx)
	settings, _ := h.store.GetSettings(ctx)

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

// Scenarios
func (h *StudioHandler) handleCreateScenario(w http.ResponseWriter, r *http.Request) {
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
	res, err := h.store.CreateScenario(r.Context(), sc)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (h *StudioHandler) handleUpdateScenario(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var sc domain.StudioScenario
	if err := json.NewDecoder(r.Body).Decode(&sc); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	sc.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	res, err := h.store.UpdateScenario(r.Context(), id, sc)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (h *StudioHandler) handleDuplicateScenario(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	ctx := r.Context()
	existing, err := h.store.GetScenario(ctx, id)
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
	res, err := h.store.CreateScenario(ctx, dup)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (h *StudioHandler) handleDeleteScenario(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := h.store.DeleteScenario(r.Context(), id); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// Mocks
func (h *StudioHandler) handleCreateMock(w http.ResponseWriter, r *http.Request) {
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
	res, err := h.store.CreateMock(r.Context(), m)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (h *StudioHandler) handleUpdateMock(w http.ResponseWriter, r *http.Request) {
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
	res, err := h.store.UpdateMock(r.Context(), id, m)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (h *StudioHandler) handleDuplicateMock(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	ctx := r.Context()
	existing, err := h.store.GetMock(ctx, id)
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
	res, err := h.store.CreateMock(ctx, dup)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (h *StudioHandler) handleDeleteMock(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := h.store.DeleteMock(r.Context(), id); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// Request History & Telemetry
func (h *StudioHandler) handleListHistory(w http.ResponseWriter, r *http.Request) {
	list, err := h.store.ListHistory(r.Context(), 100)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (h *StudioHandler) handleRecordTelemetry(w http.ResponseWriter, r *http.Request) {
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

	res, err := h.store.InsertHistoryItem(r.Context(), item)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

// Users, Invitations, Settings
func (h *StudioHandler) handleUpdateUser(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var u domain.WorkspaceMember
	if err := json.NewDecoder(r.Body).Decode(&u); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	res, err := h.store.UpdateUser(r.Context(), id, u)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (h *StudioHandler) handleDeleteUser(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := h.store.DeleteUser(r.Context(), id); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *StudioHandler) handleCreateInvitation(w http.ResponseWriter, r *http.Request) {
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
	res, err := h.store.CreateInvitation(r.Context(), inv)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (h *StudioHandler) handleDeleteInvitation(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := h.store.DeleteInvitation(r.Context(), id); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *StudioHandler) handleUpdateSettings(w http.ResponseWriter, r *http.Request) {
	var cfg domain.WorkspaceSettingsConfig
	if err := json.NewDecoder(r.Body).Decode(&cfg); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	res, err := h.store.UpdateSettings(r.Context(), cfg)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, res)
}

// Auth endpoints
func (h *StudioHandler) handleSsoDirect(w http.ResponseWriter, r *http.Request) {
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

func (h *StudioHandler) handleAuthSession(w http.ResponseWriter, r *http.Request) {
	authHeader := r.Header.Get("Authorization")
	if strings.HasPrefix(authHeader, "Bearer ") {
		token := strings.TrimPrefix(authHeader, "Bearer ")
		writeJSON(w, http.StatusOK, map[string]any{
			"authenticated": true,
			"user": map[string]any{
				"id":          "usr_sso_session",
				"email":       "admin@empresa.com",
				"name":        "Administrador",
				"role":        "PLATFORM_ADMIN",
				"provider":    "google",
				"accessToken": token,
			},
		})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"authenticated": false,
		"user":          nil,
	})
}

func (h *StudioHandler) handleAuthLogout(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (h *StudioHandler) handleRecoverPassword(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"ok":                true,
		"message":           "Se o e-mail informado estiver vinculado a uma conta ativa, você receberá instruções.",
		"resetTokenPreview": randomID("rst"),
	})
}

func (h *StudioHandler) handleRequestAccess(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"ok":        true,
		"requestId": randomID("acc"),
		"message":   "Solicitação enviada aos administradores do workspace.",
	})
}

func (h *StudioHandler) handleMatchInspectorEvaluate(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"evaluatedAt":        time.Now().UTC().Format(time.RFC3339),
		"evaluationTimeMs":   2,
		"resolutionStrategy": "AUTOMATIC_MATCHING",
		"candidates":         []any{},
	})
}
