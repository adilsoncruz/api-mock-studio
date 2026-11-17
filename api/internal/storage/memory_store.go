package storage

import (
	"context"
	"errors"
	"sort"
	"sync"
	"time"

	"github.com/org/scenario-mock-platform/api/internal/domain"
)

type MemoryStore struct {
	mu          sync.RWMutex
	projects    map[string]domain.StudioProject
	apis        map[string]domain.StudioApi
	scenarios   map[string]domain.StudioScenario
	mocks       map[string]domain.StudioMock
	history     []domain.StudioRequestHistoryItem
	users       map[string]domain.WorkspaceMember
	invitations map[string]domain.WorkspaceInvitation
	settings    domain.WorkspaceSettingsConfig
}

var _ Store = (*MemoryStore)(nil)

func NewMemoryStore() *MemoryStore {
	nowStr := time.Now().UTC().Format(time.RFC3339)
	s := &MemoryStore{
		projects:    make(map[string]domain.StudioProject),
		apis:        make(map[string]domain.StudioApi),
		scenarios:   make(map[string]domain.StudioScenario),
		mocks:       make(map[string]domain.StudioMock),
		history:     make([]domain.StudioRequestHistoryItem, 0),
		users:       make(map[string]domain.WorkspaceMember),
		invitations: make(map[string]domain.WorkspaceInvitation),
		settings:    DefaultWorkspaceSettings(),
	}

	// Seed demo data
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
	s.projects[defProj.ID] = defProj

	seedApis := []domain.StudioApi{
		{
			ID:               "api_checkout",
			Name:             "Serviço de Checkout",
			ProjectId:        "proj_demo",
			ApiType:          "Origem",
			BaseUrl:          "http://checkout.empresa.interno",
			Description:      "Orquestrador de checkout e pedidos (porta externa 4001).",
			DefaultTimeoutMs: 5000,
			Status:           "Ativa",
			RecentEndpoints:  []domain.StudioApiEndpointSummary{{Method: "POST", Path: "/process", AvgLatencyMs: 25, RequestsCount: 15}},
			CreatedAt:        nowStr,
			UpdatedAt:        nowStr,
		},
		{
			ID:               "api_estoque",
			Name:             "Serviço de Estoque",
			ProjectId:        "proj_demo",
			ApiType:          "Destino",
			BaseUrl:          "http://estoque.empresa.interno",
			Description:      "Serviço de consulta e reserva de produtos em estoque (porta externa 4002).",
			DefaultTimeoutMs: 3000,
			Status:           "Ativa",
			RecentEndpoints:  []domain.StudioApiEndpointSummary{{Method: "POST", Path: "/process", AvgLatencyMs: 12, RequestsCount: 15}},
			CreatedAt:        nowStr,
			UpdatedAt:        nowStr,
		},
		{
			ID:               "api_pagamentos",
			Name:             "Serviço de Pagamentos",
			ProjectId:        "proj_demo",
			ApiType:          "Destino",
			BaseUrl:          "http://pagamentos.empresa.interno",
			Description:      "Gateway e autorização de transações financeiras (porta externa 4003).",
			DefaultTimeoutMs: 4000,
			Status:           "Ativa",
			RecentEndpoints:  []domain.StudioApiEndpointSummary{{Method: "POST", Path: "/process", AvgLatencyMs: 18, RequestsCount: 15}},
			CreatedAt:        nowStr,
			UpdatedAt:        nowStr,
		},
	}
	for _, a := range seedApis {
		s.apis[a.ID] = a
	}

	defScenario := domain.StudioScenario{
		ID:          "cenario_falha_pagamentos",
		Name:        "Simulação de Indisponibilidade de Pagamentos",
		Description: "Simula falha 503 no gateway de pagamentos durante o fluxo de checkout",
		ProjectId:   "proj_demo",
		Environment: "AWS",
		Status:      "Ativo",
		Tags:        []string{"pagamentos", "resiliencia", "503"},
		Integrations: []domain.ScenarioIntegrationConfig{
			{
				ID:           "int_pagamentos_503",
				Name:         "Pagamentos Indisponível",
				TargetApiId:  "api_pagamentos",
				Endpoint:     "/process",
				Method:       "POST",
				DirectMockId: "mck_pagamentos_503",
				Mode:         "MOCK",
			},
		},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	s.scenarios[defScenario.ID] = defScenario

	defMock := domain.StudioMock{
		ID:          "mck_pagamentos_503",
		Name:        "Simulação de Erro 503 no Pagamento",
		Description: "Retorna 503 quando qualquer serviço chama pagamentos na rota /process",
		ProjectId:   "proj_demo",
		ScenarioId:  "cenario_falha_pagamentos",
		OriginApiId: "",
		TargetApiId: "api_pagamentos",
		Method:      "POST",
		Endpoint:    "/process",
		Status:      "Ativo",
		Response: domain.StudioMockResponse{
			Status:   503,
			BodyType: "JSON",
			Headers: []domain.HeaderKeyValue{
				{Key: "Content-Type", Value: "application/json"},
			},
			Body: `{"status":"MOCKED_ERROR","service":"pagamentos.empresa.interno","nature":"MOCKED_SERVICE_DOWN","error":"Gateway de pagamento temporariamente fora do ar na AWS","codigo":"ERR_PAYMENT_UNAVAILABLE","timestamp":"` + nowStr + `"}`,
		},
		Priority:  1,
		Tags:      []string{"pagamentos", "503", "aws"},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	s.mocks[defMock.ID] = defMock

	return s
}

func (s *MemoryStore) Close(_ context.Context) error {
	return nil
}

// Bootstrap
func (s *MemoryStore) GetBootstrap(ctx context.Context) (*domain.StudioBootstrapData, error) {
	projects, _ := s.ListProjects(ctx)
	apis, _ := s.ListApis(ctx)
	scenarios, _ := s.ListScenarios(ctx)
	mocks, _ := s.ListMocks(ctx)
	history, _ := s.ListHistory(ctx, 100)
	users, _ := s.ListUsers(ctx)
	invitations, _ := s.ListInvitations(ctx)
	settings, _ := s.GetSettings(ctx)

	return &domain.StudioBootstrapData{
		Projects:       projects,
		Apis:           apis,
		Scenarios:      scenarios,
		Mocks:          mocks,
		RequestHistory: history,
		Users:          users,
		Invitations:    invitations,
		Settings:       *settings,
	}, nil
}

// Projects
func (s *MemoryStore) ListProjects(_ context.Context) ([]domain.StudioProject, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	list := make([]domain.StudioProject, 0, len(s.projects))
	for _, p := range s.projects {
		list = append(list, p)
	}
	return list, nil
}

func (s *MemoryStore) CreateProject(_ context.Context, p domain.StudioProject) (*domain.StudioProject, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.projects[p.ID] = p
	return &p, nil
}

func (s *MemoryStore) UpdateProject(_ context.Context, id string, p domain.StudioProject) (*domain.StudioProject, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	existing, ok := s.projects[id]
	if !ok {
		return nil, errors.New("PROJECT_NOT_FOUND")
	}
	existing.Name = p.Name
	existing.Description = p.Description
	existing.Status = p.Status
	existing.Tags = p.Tags
	existing.UpdatedAt = p.UpdatedAt
	s.projects[id] = existing
	return &existing, nil
}

func (s *MemoryStore) DeleteProject(_ context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.projects, id)
	return nil
}

// APIs
func (s *MemoryStore) ListApis(_ context.Context) ([]domain.StudioApi, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	list := make([]domain.StudioApi, 0, len(s.apis))
	for _, a := range s.apis {
		list = append(list, a)
	}
	return list, nil
}

func (s *MemoryStore) CreateApi(_ context.Context, a domain.StudioApi) (*domain.StudioApi, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.apis[a.ID] = a
	return &a, nil
}

func (s *MemoryStore) UpdateApi(_ context.Context, id string, a domain.StudioApi) (*domain.StudioApi, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	existing, ok := s.apis[id]
	if !ok {
		return nil, errors.New("API_NOT_FOUND")
	}
	existing.Name = a.Name
	existing.ProjectId = a.ProjectId
	existing.ApiType = a.ApiType
	existing.BaseUrl = a.BaseUrl
	existing.Description = a.Description
	existing.DefaultTimeoutMs = a.DefaultTimeoutMs
	existing.Status = a.Status
	existing.Onboarding = a.Onboarding
	existing.UpdatedAt = a.UpdatedAt
	s.apis[id] = existing
	return &existing, nil
}

func (s *MemoryStore) DeleteApi(_ context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.apis, id)
	return nil
}

// Scenarios
func (s *MemoryStore) ListScenarios(_ context.Context) ([]domain.StudioScenario, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	list := make([]domain.StudioScenario, 0, len(s.scenarios))
	for _, sc := range s.scenarios {
		list = append(list, sc)
	}
	return list, nil
}

func (s *MemoryStore) GetScenario(_ context.Context, id string) (*domain.StudioScenario, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	sc, ok := s.scenarios[id]
	if !ok {
		return nil, errors.New("SCENARIO_NOT_FOUND")
	}
	return &sc, nil
}

func (s *MemoryStore) CreateScenario(_ context.Context, sc domain.StudioScenario) (*domain.StudioScenario, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.scenarios[sc.ID] = sc
	return &sc, nil
}

func (s *MemoryStore) UpdateScenario(_ context.Context, id string, sc domain.StudioScenario) (*domain.StudioScenario, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	existing, ok := s.scenarios[id]
	if !ok {
		return nil, errors.New("SCENARIO_NOT_FOUND")
	}
	existing.Name = sc.Name
	existing.Description = sc.Description
	existing.ProjectId = sc.ProjectId
	existing.Environment = sc.Environment
	existing.Status = sc.Status
	existing.Tags = sc.Tags
	existing.Integrations = sc.Integrations
	existing.UpdatedAt = sc.UpdatedAt
	s.scenarios[id] = existing
	return &existing, nil
}

func (s *MemoryStore) DeleteScenario(_ context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.scenarios, id)
	return nil
}

// Mocks
func (s *MemoryStore) ListMocks(_ context.Context) ([]domain.StudioMock, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	list := make([]domain.StudioMock, 0, len(s.mocks))
	for _, m := range s.mocks {
		list = append(list, m)
	}
	return list, nil
}

func (s *MemoryStore) GetMock(_ context.Context, id string) (*domain.StudioMock, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	m, ok := s.mocks[id]
	if !ok {
		return nil, errors.New("MOCK_NOT_FOUND")
	}
	return &m, nil
}

func (s *MemoryStore) CreateMock(_ context.Context, m domain.StudioMock) (*domain.StudioMock, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.mocks[m.ID] = m
	return &m, nil
}

func (s *MemoryStore) UpdateMock(_ context.Context, id string, m domain.StudioMock) (*domain.StudioMock, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	m.ID = id
	s.mocks[id] = m
	return &m, nil
}

func (s *MemoryStore) DeleteMock(_ context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.mocks, id)
	return nil
}

func (s *MemoryStore) FindMatchingMock(_ context.Context, scenarioId, method, path string) (*domain.StudioMock, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, m := range s.mocks {
		if m.ScenarioId == scenarioId && m.Method == method && m.Endpoint == path && m.Status == "Ativo" {
			mCopy := m
			return &mCopy, nil
		}
	}
	return nil, errors.New("MOCK_NOT_FOUND")
}

// History / Telemetry
func (s *MemoryStore) ListHistory(_ context.Context, limit int64) ([]domain.StudioRequestHistoryItem, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	result := make([]domain.StudioRequestHistoryItem, len(s.history))
	copy(result, s.history)

	sort.Slice(result, func(i, j int) bool {
		return result[i].Timestamp > result[j].Timestamp
	})

	if limit > 0 && int64(len(result)) > limit {
		result = result[:limit]
	}
	return result, nil
}

func (s *MemoryStore) InsertHistoryItem(_ context.Context, item domain.StudioRequestHistoryItem) (*domain.StudioRequestHistoryItem, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.history = append(s.history, item)
	return &item, nil
}

// Users, Invitations, Settings
func (s *MemoryStore) ListUsers(_ context.Context) ([]domain.WorkspaceMember, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	list := make([]domain.WorkspaceMember, 0, len(s.users))
	for _, u := range s.users {
		list = append(list, u)
	}
	return list, nil
}

func (s *MemoryStore) UpdateUser(_ context.Context, id string, u domain.WorkspaceMember) (*domain.WorkspaceMember, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	u.ID = id
	s.users[id] = u
	return &u, nil
}

func (s *MemoryStore) DeleteUser(_ context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.users, id)
	return nil
}

func (s *MemoryStore) ListInvitations(_ context.Context) ([]domain.WorkspaceInvitation, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	list := make([]domain.WorkspaceInvitation, 0, len(s.invitations))
	for _, inv := range s.invitations {
		list = append(list, inv)
	}
	return list, nil
}

func (s *MemoryStore) CreateInvitation(_ context.Context, inv domain.WorkspaceInvitation) (*domain.WorkspaceInvitation, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.invitations[inv.ID] = inv
	return &inv, nil
}

func (s *MemoryStore) DeleteInvitation(_ context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.invitations, id)
	return nil
}

func (s *MemoryStore) GetSettings(_ context.Context) (*domain.WorkspaceSettingsConfig, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	cfg := s.settings
	return &cfg, nil
}

func (s *MemoryStore) UpdateSettings(_ context.Context, cfg domain.WorkspaceSettingsConfig) (*domain.WorkspaceSettingsConfig, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.settings = cfg
	return &cfg, nil
}
