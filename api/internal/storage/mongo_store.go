package storage

import (
	"context"
	"fmt"
	"time"

	"github.com/org/scenario-mock-platform/api/internal/domain"
	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

type MongoStore struct {
	client *mongo.Client
	db     *mongo.Database
}

var _ Store = (*MongoStore)(nil)

func DefaultWorkspaceSettings() domain.WorkspaceSettingsConfig {
	return domain.WorkspaceSettingsConfig{
		WorkspaceName:                    "API Mock Studio Enterprise",
		WorkspaceSlug:                    "api-mock-studio-prod",
		OrganizationDomain:               "empresa.com",
		DefaultEnvironment:               "Staging",
		DefaultTtlSeconds:                604800,
		PropagateScenarioHeaderByDefault: true,
		ScenarioHeaderName:               "X-Scenario-Id",
		MockHeaderName:                   "X-Mock-Id",
		RequireSsoForMembers:             false,
		AllowPasswordLogin:               true,
		AllowAccessRequests:              true,
		SessionTimeoutHours:              8,
		HistoryRetentionDays:             30,
		MaxPayloadLogKb:                  256,
		AuditTrailEnabled:                true,
		CompactTables:                    true,
		MockApiHost:                      "https://api-mock-studio.internal.empresa.com",
		MockApiHostDev:                   "https://dev.api-mock-studio.internal.empresa.com",
		MockApiHostStaging:               "https://stg.api-mock-studio.internal.empresa.com",
		MockApiHostProd:                  "https://api-mock-studio.internal.empresa.com",
		MockApiResolvePath:               "/mock/resolve",
		MockApiHealthcheckPath:           "/health",
		MockLibTimeoutMs:                 150,
		MockLibFallbackToRealOnTimeout:   true,
		AccessGroupName:                  "ag-api-mock-studio-consumers",
		AccessGroupOwnerTeam:             "infra-platform-engineering",
		AccessGroupProvider:              "AWS_IAM",
		AccessGroupScopes:                "mock:resolve, scenario:read, telemetry:write",
		AccessRequestIntakeMode:          "PROVIDER_NATIVE_FLOW",
		AccessRequestWebhookUrl:          "https://api-mock-studio.internal.empresa.com/api/v1/access-group/webhook",
		AccessRequestPortalUrl:           "https://infra.internal.empresa.com/access-groups/ag-api-mock-studio-consumers",
		AccessRequestNotificationChannel: "#infra-mock-studio-access",
		AccessRequestAutoApproveNonProd:  true,
		AccessRequestRequiredMetadata: []string{
			"app_identifier",
			"project_name",
			"environment",
			"team_owner",
			"justification",
		},
		AccessGroupRequests:          []domain.ApiAccessGroupRequestItem{},
		NosqlEngine:                  "MONGODB",
		NosqlConnectionUri:           "mongodb://localhost:27017",
		NosqlRegion:                  "local",
		NosqlDatabaseName:            "scenario_mock_platform",
		NosqlAuthMode:                "SCRAM_SHA_256",
		NosqlCollectionMocks:         "mocks",
		NosqlCollectionScenarios:     "scenarios",
		NosqlCollectionHistory:       "request_history",
		NosqlCollectionAccessControl: "workspace_members",
		NosqlReadConsistency:         "PRIMARY_PREFERRED",
		NosqlWriteConcern:            "MAJORITY",
		NosqlMaxPoolSize:             64,
		NosqlOperationTimeoutMs:      250,
		NosqlTtlIndexEnabled:         true,
	}
}

func NewMongoStore(ctx context.Context, uri, dbName string) (*MongoStore, error) {
	opts := options.Client().ApplyURI(uri)
	opts.SetServerSelectionTimeout(5 * time.Second)
	opts.SetConnectTimeout(5 * time.Second)

	client, err := mongo.Connect(opts)
	if err != nil {
		return nil, fmt.Errorf("mongo connect failed: %w", err)
	}

	if err := client.Ping(ctx, nil); err != nil {
		return nil, fmt.Errorf("mongo ping failed: %w", err)
	}

	db := client.Database(dbName)
	store := &MongoStore{client: client, db: db}
	_ = store.EnsureIndexes(ctx)
	return store, nil
}

func (s *MongoStore) EnsureIndexes(ctx context.Context) error {
	colls := []string{"projects", "apis", "scenarios", "mocks", "workspace_members", "workspace_invitations"}
	for _, coll := range colls {
		idx := mongo.IndexModel{
			Keys:    bson.D{{Key: "id", Value: 1}},
			Options: options.Index().SetUnique(true),
		}
		_, _ = s.db.Collection(coll).Indexes().CreateOne(ctx, idx)
	}
	// history timestamp index
	_, _ = s.db.Collection("request_history").Indexes().CreateOne(ctx, mongo.IndexModel{
		Keys: bson.D{{Key: "timestamp", Value: -1}},
	})
	return nil
}

func (s *MongoStore) Close(ctx context.Context) error {
	return s.client.Disconnect(ctx)
}

// ==========================================
// Bootstrap
// ==========================================

func (s *MongoStore) GetBootstrap(ctx context.Context) (*domain.StudioBootstrapData, error) {
	projects, err := s.ListProjects(ctx)
	if err != nil {
		return nil, err
	}
	apis, err := s.ListApis(ctx)
	if err != nil {
		return nil, err
	}
	scenarios, err := s.ListScenarios(ctx)
	if err != nil {
		return nil, err
	}
	mocks, err := s.ListMocks(ctx)
	if err != nil {
		return nil, err
	}
	history, err := s.ListHistory(ctx, 100)
	if err != nil {
		return nil, err
	}
	users, err := s.ListUsers(ctx)
	if err != nil {
		return nil, err
	}
	invitations, err := s.ListInvitations(ctx)
	if err != nil {
		return nil, err
	}
	settings, err := s.GetSettings(ctx)
	if err != nil {
		return nil, err
	}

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

// ==========================================
// Projects
// ==========================================

func (s *MongoStore) ListProjects(ctx context.Context) ([]domain.StudioProject, error) {
	cur, err := s.db.Collection("projects").Find(ctx, bson.M{})
	if err != nil {
		return nil, err
	}
	defer cur.Close(ctx)

	var list []domain.StudioProject
	if err := cur.All(ctx, &list); err != nil {
		return nil, err
	}
	if list == nil {
		list = []domain.StudioProject{}
	}
	return list, nil
}

func (s *MongoStore) CreateProject(ctx context.Context, p domain.StudioProject) (*domain.StudioProject, error) {
	_, err := s.db.Collection("projects").InsertOne(ctx, p)
	if err != nil {
		return nil, err
	}
	return &p, nil
}

func (s *MongoStore) UpdateProject(ctx context.Context, id string, p domain.StudioProject) (*domain.StudioProject, error) {
	filter := bson.M{"id": id}
	update := bson.M{"$set": bson.M{
		"name":        p.Name,
		"description": p.Description,
		"status":      p.Status,
		"tags":        p.Tags,
		"updatedAt":   p.UpdatedAt,
	}}
	_, err := s.db.Collection("projects").UpdateOne(ctx, filter, update)
	if err != nil {
		return nil, err
	}
	p.ID = id
	return &p, nil
}

func (s *MongoStore) DeleteProject(ctx context.Context, id string) error {
	_, err := s.db.Collection("projects").DeleteOne(ctx, bson.M{"id": id})
	return err
}

// ==========================================
// APIs
// ==========================================

func (s *MongoStore) ListApis(ctx context.Context) ([]domain.StudioApi, error) {
	cur, err := s.db.Collection("apis").Find(ctx, bson.M{})
	if err != nil {
		return nil, err
	}
	defer cur.Close(ctx)

	var list []domain.StudioApi
	if err := cur.All(ctx, &list); err != nil {
		return nil, err
	}
	if list == nil {
		list = []domain.StudioApi{}
	}
	return list, nil
}

func (s *MongoStore) CreateApi(ctx context.Context, a domain.StudioApi) (*domain.StudioApi, error) {
	_, err := s.db.Collection("apis").InsertOne(ctx, a)
	if err != nil {
		return nil, err
	}
	return &a, nil
}

func (s *MongoStore) UpdateApi(ctx context.Context, id string, a domain.StudioApi) (*domain.StudioApi, error) {
	filter := bson.M{"id": id}
	update := bson.M{"$set": bson.M{
		"name":             a.Name,
		"projectId":        a.ProjectId,
		"apiType":          a.ApiType,
		"baseUrl":          a.BaseUrl,
		"description":      a.Description,
		"defaultTimeoutMs": a.DefaultTimeoutMs,
		"status":           a.Status,
		"onboarding":       a.Onboarding,
		"updatedAt":        a.UpdatedAt,
	}}
	_, err := s.db.Collection("apis").UpdateOne(ctx, filter, update)
	if err != nil {
		return nil, err
	}
	a.ID = id
	return &a, nil
}

func (s *MongoStore) DeleteApi(ctx context.Context, id string) error {
	_, err := s.db.Collection("apis").DeleteOne(ctx, bson.M{"id": id})
	return err
}

// ==========================================
// Scenarios
// ==========================================

func (s *MongoStore) ListScenarios(ctx context.Context) ([]domain.StudioScenario, error) {
	cur, err := s.db.Collection("scenarios").Find(ctx, bson.M{})
	if err != nil {
		return nil, err
	}
	defer cur.Close(ctx)

	var list []domain.StudioScenario
	if err := cur.All(ctx, &list); err != nil {
		return nil, err
	}
	if list == nil {
		list = []domain.StudioScenario{}
	}
	return list, nil
}

func (s *MongoStore) GetScenario(ctx context.Context, id string) (*domain.StudioScenario, error) {
	var sc domain.StudioScenario
	err := s.db.Collection("scenarios").FindOne(ctx, bson.M{"id": id}).Decode(&sc)
	if err != nil {
		return nil, err
	}
	return &sc, nil
}

func (s *MongoStore) CreateScenario(ctx context.Context, sc domain.StudioScenario) (*domain.StudioScenario, error) {
	_, err := s.db.Collection("scenarios").InsertOne(ctx, sc)
	if err != nil {
		return nil, err
	}
	return &sc, nil
}

func (s *MongoStore) UpdateScenario(ctx context.Context, id string, sc domain.StudioScenario) (*domain.StudioScenario, error) {
	filter := bson.M{"id": id}
	update := bson.M{"$set": bson.M{
		"name":         sc.Name,
		"description":  sc.Description,
		"projectId":    sc.ProjectId,
		"environment":  sc.Environment,
		"status":       sc.Status,
		"tags":         sc.Tags,
		"integrations": sc.Integrations,
		"updatedAt":    sc.UpdatedAt,
	}}
	_, err := s.db.Collection("scenarios").UpdateOne(ctx, filter, update)
	if err != nil {
		return nil, err
	}
	sc.ID = id
	return &sc, nil
}

func (s *MongoStore) DeleteScenario(ctx context.Context, id string) error {
	_, err := s.db.Collection("scenarios").DeleteOne(ctx, bson.M{"id": id})
	return err
}

// ==========================================
// Mocks
// ==========================================

func (s *MongoStore) ListMocks(ctx context.Context) ([]domain.StudioMock, error) {
	cur, err := s.db.Collection("mocks").Find(ctx, bson.M{})
	if err != nil {
		return nil, err
	}
	defer cur.Close(ctx)

	var list []domain.StudioMock
	if err := cur.All(ctx, &list); err != nil {
		return nil, err
	}
	if list == nil {
		list = []domain.StudioMock{}
	}
	return list, nil
}

func (s *MongoStore) GetMock(ctx context.Context, id string) (*domain.StudioMock, error) {
	var m domain.StudioMock
	err := s.db.Collection("mocks").FindOne(ctx, bson.M{"id": id}).Decode(&m)
	if err != nil {
		return nil, err
	}
	return &m, nil
}

func (s *MongoStore) CreateMock(ctx context.Context, m domain.StudioMock) (*domain.StudioMock, error) {
	_, err := s.db.Collection("mocks").InsertOne(ctx, m)
	if err != nil {
		return nil, err
	}
	return &m, nil
}

func (s *MongoStore) UpdateMock(ctx context.Context, id string, m domain.StudioMock) (*domain.StudioMock, error) {
	filter := bson.M{"id": id}
	m.ID = id
	update := bson.M{"$set": m}
	_, err := s.db.Collection("mocks").UpdateOne(ctx, filter, update)
	if err != nil {
		return nil, err
	}
	return &m, nil
}

func (s *MongoStore) DeleteMock(ctx context.Context, id string) error {
	_, err := s.db.Collection("mocks").DeleteOne(ctx, bson.M{"id": id})
	return err
}

func (s *MongoStore) FindMatchingMock(ctx context.Context, scenarioId, method, path string) (*domain.StudioMock, error) {
	filter := bson.M{
		"scenarioId": scenarioId,
		"method":     method,
		"endpoint":   path,
		"status":     "Ativo",
	}
	var m domain.StudioMock
	err := s.db.Collection("mocks").FindOne(ctx, filter).Decode(&m)
	if err != nil {
		return nil, err
	}
	return &m, nil
}

// ==========================================
// Request History / Telemetry
// ==========================================

func (s *MongoStore) ListHistory(ctx context.Context, limit int64) ([]domain.StudioRequestHistoryItem, error) {
	opts := options.Find().SetSort(bson.D{{Key: "timestamp", Value: -1}}).SetLimit(limit)
	cur, err := s.db.Collection("request_history").Find(ctx, bson.M{}, opts)
	if err != nil {
		return nil, err
	}
	defer cur.Close(ctx)

	var list []domain.StudioRequestHistoryItem
	if err := cur.All(ctx, &list); err != nil {
		return nil, err
	}
	if list == nil {
		list = []domain.StudioRequestHistoryItem{}
	}
	return list, nil
}

func (s *MongoStore) InsertHistoryItem(ctx context.Context, item domain.StudioRequestHistoryItem) (*domain.StudioRequestHistoryItem, error) {
	_, err := s.db.Collection("request_history").InsertOne(ctx, item)
	if err != nil {
		return nil, err
	}
	return &item, nil
}

// ==========================================
// Workspace Users & Invitations & Settings
// ==========================================

func (s *MongoStore) ListUsers(ctx context.Context) ([]domain.WorkspaceMember, error) {
	cur, err := s.db.Collection("workspace_members").Find(ctx, bson.M{})
	if err != nil {
		return nil, err
	}
	defer cur.Close(ctx)

	var list []domain.WorkspaceMember
	if err := cur.All(ctx, &list); err != nil {
		return nil, err
	}
	if list == nil {
		list = []domain.WorkspaceMember{}
	}
	return list, nil
}

func (s *MongoStore) UpdateUser(ctx context.Context, id string, u domain.WorkspaceMember) (*domain.WorkspaceMember, error) {
	filter := bson.M{"id": id}
	update := bson.M{"$set": bson.M{
		"name":       u.Name,
		"role":       u.Role,
		"status":     u.Status,
		"projectIds": u.ProjectIds,
	}}
	_, err := s.db.Collection("workspace_members").UpdateOne(ctx, filter, update)
	if err != nil {
		return nil, err
	}
	u.ID = id
	return &u, nil
}

func (s *MongoStore) DeleteUser(ctx context.Context, id string) error {
	_, err := s.db.Collection("workspace_members").DeleteOne(ctx, bson.M{"id": id})
	return err
}

func (s *MongoStore) ListInvitations(ctx context.Context) ([]domain.WorkspaceInvitation, error) {
	cur, err := s.db.Collection("workspace_invitations").Find(ctx, bson.M{})
	if err != nil {
		return nil, err
	}
	defer cur.Close(ctx)

	var list []domain.WorkspaceInvitation
	if err := cur.All(ctx, &list); err != nil {
		return nil, err
	}
	if list == nil {
		list = []domain.WorkspaceInvitation{}
	}
	return list, nil
}

func (s *MongoStore) CreateInvitation(ctx context.Context, inv domain.WorkspaceInvitation) (*domain.WorkspaceInvitation, error) {
	_, err := s.db.Collection("workspace_invitations").InsertOne(ctx, inv)
	if err != nil {
		return nil, err
	}
	return &inv, nil
}

func (s *MongoStore) DeleteInvitation(ctx context.Context, id string) error {
	_, err := s.db.Collection("workspace_invitations").DeleteOne(ctx, bson.M{"id": id})
	return err
}

func (s *MongoStore) GetSettings(ctx context.Context) (*domain.WorkspaceSettingsConfig, error) {
	var doc domain.WorkspaceSettingsDocument
	err := s.db.Collection("workspace_settings").FindOne(ctx, bson.M{"_id": "default"}).Decode(&doc)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			def := DefaultWorkspaceSettings()
			return &def, nil
		}
		return nil, err
	}
	return &doc.Config, nil
}

func (s *MongoStore) UpdateSettings(ctx context.Context, cfg domain.WorkspaceSettingsConfig) (*domain.WorkspaceSettingsConfig, error) {
	opts := options.UpdateOne().SetUpsert(true)
	_, err := s.db.Collection("workspace_settings").UpdateOne(
		ctx,
		bson.M{"_id": "default"},
		bson.M{"$set": bson.M{"config": cfg}},
		opts,
	)
	if err != nil {
		return nil, err
	}
	return &cfg, nil
}
