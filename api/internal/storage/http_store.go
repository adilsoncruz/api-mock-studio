package storage

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/org/scenario-mock-platform/api/internal/domain"
)

// HTTPStore delega toda a persistência para um gateway HTTP corporativo.
// Nenhuma credencial fica no Studio: os headers de autenticação do usuário
// (VPN/SSO/Bearer) são repassados por requisição via context (WithForwardedHeaders).
//
// Contrato REST esperado no baseUrl:
//
//	GET    /{collection}            -> lista
//	GET    /{collection}/{id}       -> item
//	POST   /{collection}            -> cria
//	PUT    /{collection}/{id}       -> atualiza
//	DELETE /{collection}/{id}       -> remove
//	GET    /settings | PUT /settings
//
// Collections: projects, apis, scenarios, mocks, request-history, users, invitations.
type HTTPStore struct {
	baseURL    string
	httpClient *http.Client
}

var _ Store = (*HTTPStore)(nil)

// ErrUpstreamStatus é retornado quando o gateway responde com status >= 400.
type ErrUpstreamStatus struct {
	Method, URL string
	Status      int
	Body        string
}

func (e *ErrUpstreamStatus) Error() string {
	return fmt.Sprintf("storage gateway %s %s -> %d: %s", e.Method, e.URL, e.Status, e.Body)
}

func NewHTTPStore(baseURL string, timeout time.Duration) *HTTPStore {
	if timeout <= 0 {
		timeout = 5 * time.Second
	}
	return &HTTPStore{
		baseURL:    strings.TrimRight(strings.TrimSpace(baseURL), "/"),
		httpClient: &http.Client{Timeout: timeout},
	}
}

func (s *HTTPStore) Close(_ context.Context) error { return nil }

func (s *HTTPStore) do(ctx context.Context, method, subPath string, in, out any) error {
	if s.baseURL == "" {
		return errors.New("HTTPStore: baseUrl não configurado")
	}
	target := s.baseURL + subPath

	var body io.Reader
	if in != nil {
		buf, err := json.Marshal(in)
		if err != nil {
			return err
		}
		body = bytes.NewReader(buf)
	}

	req, err := http.NewRequestWithContext(ctx, method, target, body)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/json")
	if in != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	for k, v := range GetForwardedHeaders(ctx) {
		if v != "" {
			req.Header.Set(k, v)
		}
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 400 {
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
		return &ErrUpstreamStatus{Method: method, URL: target, Status: resp.StatusCode, Body: string(b)}
	}
	if out == nil || resp.StatusCode == http.StatusNoContent {
		return nil
	}
	return json.NewDecoder(resp.Body).Decode(out)
}

func itemPath(collection, id string) string { return "/" + collection + "/" + url.PathEscape(id) }

// ---- genéricos ----

func httpList[T any](s *HTTPStore, ctx context.Context, path string) ([]T, error) {
	var list []T
	if err := s.do(ctx, http.MethodGet, path, nil, &list); err != nil {
		return nil, err
	}
	if list == nil {
		list = []T{}
	}
	return list, nil
}

func httpOne[T any](s *HTTPStore, ctx context.Context, method, path string, in any) (*T, error) {
	var out T
	if err := s.do(ctx, method, path, in, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// ---- Bootstrap ----

func (s *HTTPStore) GetBootstrap(ctx context.Context) (*domain.StudioBootstrapData, error) {
	var (
		b   domain.StudioBootstrapData
		err error
	)
	if b.Projects, err = s.ListProjects(ctx); err != nil {
		return nil, err
	}
	if b.Apis, err = s.ListApis(ctx); err != nil {
		return nil, err
	}
	if b.Scenarios, err = s.ListScenarios(ctx); err != nil {
		return nil, err
	}
	if b.Mocks, err = s.ListMocks(ctx); err != nil {
		return nil, err
	}
	if b.RequestHistory, err = s.ListHistory(ctx, 100); err != nil {
		return nil, err
	}
	if b.Users, err = s.ListUsers(ctx); err != nil {
		return nil, err
	}
	if b.Invitations, err = s.ListInvitations(ctx); err != nil {
		return nil, err
	}
	settings, err := s.GetSettings(ctx)
	if err != nil {
		return nil, err
	}
	b.Settings = *settings
	return &b, nil
}

// ---- Projects ----

func (s *HTTPStore) ListProjects(ctx context.Context) ([]domain.StudioProject, error) {
	return httpList[domain.StudioProject](s, ctx, "/projects")
}
func (s *HTTPStore) CreateProject(ctx context.Context, p domain.StudioProject) (*domain.StudioProject, error) {
	return httpOne[domain.StudioProject](s, ctx, http.MethodPost, "/projects", p)
}
func (s *HTTPStore) UpdateProject(ctx context.Context, id string, p domain.StudioProject) (*domain.StudioProject, error) {
	return httpOne[domain.StudioProject](s, ctx, http.MethodPut, itemPath("projects", id), p)
}
func (s *HTTPStore) DeleteProject(ctx context.Context, id string) error {
	return s.do(ctx, http.MethodDelete, itemPath("projects", id), nil, nil)
}

// ---- APIs ----

func (s *HTTPStore) ListApis(ctx context.Context) ([]domain.StudioApi, error) {
	return httpList[domain.StudioApi](s, ctx, "/apis")
}
func (s *HTTPStore) CreateApi(ctx context.Context, a domain.StudioApi) (*domain.StudioApi, error) {
	return httpOne[domain.StudioApi](s, ctx, http.MethodPost, "/apis", a)
}
func (s *HTTPStore) UpdateApi(ctx context.Context, id string, a domain.StudioApi) (*domain.StudioApi, error) {
	return httpOne[domain.StudioApi](s, ctx, http.MethodPut, itemPath("apis", id), a)
}
func (s *HTTPStore) DeleteApi(ctx context.Context, id string) error {
	return s.do(ctx, http.MethodDelete, itemPath("apis", id), nil, nil)
}

// ---- Scenarios ----

func (s *HTTPStore) ListScenarios(ctx context.Context) ([]domain.StudioScenario, error) {
	return httpList[domain.StudioScenario](s, ctx, "/scenarios")
}
func (s *HTTPStore) GetScenario(ctx context.Context, id string) (*domain.StudioScenario, error) {
	return httpOne[domain.StudioScenario](s, ctx, http.MethodGet, itemPath("scenarios", id), nil)
}
func (s *HTTPStore) CreateScenario(ctx context.Context, sc domain.StudioScenario) (*domain.StudioScenario, error) {
	return httpOne[domain.StudioScenario](s, ctx, http.MethodPost, "/scenarios", sc)
}
func (s *HTTPStore) UpdateScenario(ctx context.Context, id string, sc domain.StudioScenario) (*domain.StudioScenario, error) {
	return httpOne[domain.StudioScenario](s, ctx, http.MethodPut, itemPath("scenarios", id), sc)
}
func (s *HTTPStore) DeleteScenario(ctx context.Context, id string) error {
	return s.do(ctx, http.MethodDelete, itemPath("scenarios", id), nil, nil)
}

// ---- Mocks ----

func (s *HTTPStore) ListMocks(ctx context.Context) ([]domain.StudioMock, error) {
	return httpList[domain.StudioMock](s, ctx, "/mocks")
}
func (s *HTTPStore) GetMock(ctx context.Context, id string) (*domain.StudioMock, error) {
	return httpOne[domain.StudioMock](s, ctx, http.MethodGet, itemPath("mocks", id), nil)
}
func (s *HTTPStore) CreateMock(ctx context.Context, m domain.StudioMock) (*domain.StudioMock, error) {
	return httpOne[domain.StudioMock](s, ctx, http.MethodPost, "/mocks", m)
}
func (s *HTTPStore) UpdateMock(ctx context.Context, id string, m domain.StudioMock) (*domain.StudioMock, error) {
	return httpOne[domain.StudioMock](s, ctx, http.MethodPut, itemPath("mocks", id), m)
}
func (s *HTTPStore) DeleteMock(ctx context.Context, id string) error {
	return s.do(ctx, http.MethodDelete, itemPath("mocks", id), nil, nil)
}

// FindMatchingMock filtra localmente para não exigir endpoint de busca no gateway.
func (s *HTTPStore) FindMatchingMock(ctx context.Context, scenarioId, method, path string) (*domain.StudioMock, error) {
	mocks, err := s.ListMocks(ctx)
	if err != nil {
		return nil, err
	}
	for _, m := range mocks {
		if m.ScenarioId == scenarioId && m.Method == method && m.Endpoint == path && m.Status == "Ativo" {
			mc := m
			return &mc, nil
		}
	}
	return nil, errors.New("MOCK_NOT_FOUND")
}

// ---- History ----

func (s *HTTPStore) ListHistory(ctx context.Context, limit int64) ([]domain.StudioRequestHistoryItem, error) {
	return httpList[domain.StudioRequestHistoryItem](s, ctx, fmt.Sprintf("/request-history?limit=%d", limit))
}
func (s *HTTPStore) InsertHistoryItem(ctx context.Context, item domain.StudioRequestHistoryItem) (*domain.StudioRequestHistoryItem, error) {
	return httpOne[domain.StudioRequestHistoryItem](s, ctx, http.MethodPost, "/request-history", item)
}

// ---- Users / Invitations ----

func (s *HTTPStore) ListUsers(ctx context.Context) ([]domain.WorkspaceMember, error) {
	return httpList[domain.WorkspaceMember](s, ctx, "/users")
}
func (s *HTTPStore) UpdateUser(ctx context.Context, id string, u domain.WorkspaceMember) (*domain.WorkspaceMember, error) {
	return httpOne[domain.WorkspaceMember](s, ctx, http.MethodPut, itemPath("users", id), u)
}
func (s *HTTPStore) DeleteUser(ctx context.Context, id string) error {
	return s.do(ctx, http.MethodDelete, itemPath("users", id), nil, nil)
}
func (s *HTTPStore) ListInvitations(ctx context.Context) ([]domain.WorkspaceInvitation, error) {
	return httpList[domain.WorkspaceInvitation](s, ctx, "/invitations")
}
func (s *HTTPStore) CreateInvitation(ctx context.Context, inv domain.WorkspaceInvitation) (*domain.WorkspaceInvitation, error) {
	return httpOne[domain.WorkspaceInvitation](s, ctx, http.MethodPost, "/invitations", inv)
}
func (s *HTTPStore) DeleteInvitation(ctx context.Context, id string) error {
	return s.do(ctx, http.MethodDelete, itemPath("invitations", id), nil, nil)
}

// ---- Settings ----

func (s *HTTPStore) GetSettings(ctx context.Context) (*domain.WorkspaceSettingsConfig, error) {
	cfg, err := httpOne[domain.WorkspaceSettingsConfig](s, ctx, http.MethodGet, "/settings", nil)
	var up *ErrUpstreamStatus
	if errors.As(err, &up) && up.Status == http.StatusNotFound {
		def := DefaultWorkspaceSettings()
		return &def, nil
	}
	return cfg, err
}
func (s *HTTPStore) UpdateSettings(ctx context.Context, cfg domain.WorkspaceSettingsConfig) (*domain.WorkspaceSettingsConfig, error) {
	return httpOne[domain.WorkspaceSettingsConfig](s, ctx, http.MethodPut, "/settings", cfg)
}
