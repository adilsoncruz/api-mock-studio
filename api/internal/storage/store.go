package storage

import (
	"context"

	"github.com/org/scenario-mock-platform/api/internal/domain"
)

// Store defines the database-agnostic interface for the Scenario Mock Platform & Studio.
// Implementations can be backed by MongoDB, AWS DynamoDB, Fury NoSQL, In-Memory, or Embedded KV stores.
type Store interface {
	Close(ctx context.Context) error

	// Bootstrap
	GetBootstrap(ctx context.Context) (*domain.StudioBootstrapData, error)

	// Projects
	ListProjects(ctx context.Context) ([]domain.StudioProject, error)
	CreateProject(ctx context.Context, p domain.StudioProject) (*domain.StudioProject, error)
	UpdateProject(ctx context.Context, id string, p domain.StudioProject) (*domain.StudioProject, error)
	DeleteProject(ctx context.Context, id string) error

	// APIs
	ListApis(ctx context.Context) ([]domain.StudioApi, error)
	CreateApi(ctx context.Context, a domain.StudioApi) (*domain.StudioApi, error)
	UpdateApi(ctx context.Context, id string, a domain.StudioApi) (*domain.StudioApi, error)
	DeleteApi(ctx context.Context, id string) error

	// Scenarios
	ListScenarios(ctx context.Context) ([]domain.StudioScenario, error)
	GetScenario(ctx context.Context, id string) (*domain.StudioScenario, error)
	CreateScenario(ctx context.Context, sc domain.StudioScenario) (*domain.StudioScenario, error)
	UpdateScenario(ctx context.Context, id string, sc domain.StudioScenario) (*domain.StudioScenario, error)
	DeleteScenario(ctx context.Context, id string) error

	// Mocks
	ListMocks(ctx context.Context) ([]domain.StudioMock, error)
	GetMock(ctx context.Context, id string) (*domain.StudioMock, error)
	CreateMock(ctx context.Context, m domain.StudioMock) (*domain.StudioMock, error)
	UpdateMock(ctx context.Context, id string, m domain.StudioMock) (*domain.StudioMock, error)
	DeleteMock(ctx context.Context, id string) error
	FindMatchingMock(ctx context.Context, scenarioId, method, path string) (*domain.StudioMock, error)

	// History & Telemetry
	ListHistory(ctx context.Context, limit int64) ([]domain.StudioRequestHistoryItem, error)
	InsertHistoryItem(ctx context.Context, item domain.StudioRequestHistoryItem) (*domain.StudioRequestHistoryItem, error)

	// Users & Invitations
	ListUsers(ctx context.Context) ([]domain.WorkspaceMember, error)
	UpdateUser(ctx context.Context, id string, u domain.WorkspaceMember) (*domain.WorkspaceMember, error)
	DeleteUser(ctx context.Context, id string) error
	ListInvitations(ctx context.Context) ([]domain.WorkspaceInvitation, error)
	CreateInvitation(ctx context.Context, inv domain.WorkspaceInvitation) (*domain.WorkspaceInvitation, error)
	DeleteInvitation(ctx context.Context, id string) error

	// Settings
	GetSettings(ctx context.Context) (*domain.WorkspaceSettingsConfig, error)
	UpdateSettings(ctx context.Context, cfg domain.WorkspaceSettingsConfig) (*domain.WorkspaceSettingsConfig, error)
}
