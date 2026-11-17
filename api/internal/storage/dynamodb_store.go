package storage

import (
	"context"
	"encoding/json"
	"fmt"
	"log"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
	"github.com/org/scenario-mock-platform/api/internal/domain"
)

type DynamoDBStore struct {
	client    *dynamodb.Client
	tableName string
	fallback  *MemoryStore // In-memory fallback if table is not configured or in local dev
}

var _ Store = (*DynamoDBStore)(nil)

type dynamoGenericItem struct {
	PK   string `dynamodbav:"PK"`
	SK   string `dynamodbav:"SK"`
	Data string `dynamodbav:"Data"`
}

func NewDynamoDBStore(client *dynamodb.Client, tableName string) *DynamoDBStore {
	return &DynamoDBStore{
		client:    client,
		tableName: tableName,
		fallback:  NewMemoryStore(),
	}
}

func (s *DynamoDBStore) Close(_ context.Context) error {
	return nil
}

func (s *DynamoDBStore) putItem(ctx context.Context, pk, sk string, obj any) error {
	if s.client == nil || s.tableName == "" {
		return nil
	}
	bytes, err := json.Marshal(obj)
	if err != nil {
		return err
	}
	_, err = s.client.PutItem(ctx, &dynamodb.PutItemInput{
		TableName: aws.String(s.tableName),
		Item: map[string]types.AttributeValue{
			"PK":   &types.AttributeValueMemberS{Value: pk},
			"SK":   &types.AttributeValueMemberS{Value: sk},
			"Data": &types.AttributeValueMemberS{Value: string(bytes)},
		},
	})
	if err != nil {
		log.Printf("[ERROR] DynamoDB PutItem (%s, %s): %v", pk, sk, err)
	}
	return err
}

func (s *DynamoDBStore) getItem(ctx context.Context, pk, sk string, target any) (bool, error) {
	if s.client == nil || s.tableName == "" {
		return false, nil
	}
	out, err := s.client.GetItem(ctx, &dynamodb.GetItemInput{
		TableName: aws.String(s.tableName),
		Key: map[string]types.AttributeValue{
			"PK": &types.AttributeValueMemberS{Value: pk},
			"SK": &types.AttributeValueMemberS{Value: sk},
		},
	})
	if err != nil {
		return false, err
	}
	if out.Item == nil {
		return false, nil
	}
	dataVal, ok := out.Item["Data"].(*types.AttributeValueMemberS)
	if !ok || dataVal.Value == "" {
		return false, nil
	}
	if err := json.Unmarshal([]byte(dataVal.Value), target); err != nil {
		return false, err
	}
	return true, nil
}

func (s *DynamoDBStore) deleteItem(ctx context.Context, pk, sk string) error {
	if s.client == nil || s.tableName == "" {
		return nil
	}
	_, err := s.client.DeleteItem(ctx, &dynamodb.DeleteItemInput{
		TableName: aws.String(s.tableName),
		Key: map[string]types.AttributeValue{
			"PK": &types.AttributeValueMemberS{Value: pk},
			"SK": &types.AttributeValueMemberS{Value: sk},
		},
	})
	return err
}

func (s *DynamoDBStore) scanItems(ctx context.Context, pkPrefix string) ([]string, error) {
	if s.client == nil || s.tableName == "" {
		return nil, nil
	}
	out, err := s.client.Scan(ctx, &dynamodb.ScanInput{
		TableName:        aws.String(s.tableName),
		FilterExpression: aws.String("begins_with(PK, :prefix)"),
		ExpressionAttributeValues: map[string]types.AttributeValue{
			":prefix": &types.AttributeValueMemberS{Value: pkPrefix},
		},
	})
	if err != nil {
		log.Printf("[ERROR] DynamoDB Scan (%s): %v", pkPrefix, err)
		return nil, err
	}
	results := make([]string, 0, len(out.Items))
	for _, item := range out.Items {
		if dataVal, ok := item["Data"].(*types.AttributeValueMemberS); ok && dataVal.Value != "" {
			results = append(results, dataVal.Value)
		}
	}
	return results, nil
}

// Bootstrap
func (s *DynamoDBStore) GetBootstrap(ctx context.Context) (*domain.StudioBootstrapData, error) {
	projects, _ := s.ListProjects(ctx)
	apis, _ := s.ListApis(ctx)
	scenarios, _ := s.ListScenarios(ctx)
	mocks, _ := s.ListMocks(ctx)

	fallbackBoot, err := s.fallback.GetBootstrap(ctx)
	if err != nil {
		fallbackBoot = &domain.StudioBootstrapData{}
	}
	fallbackBoot.Projects = projects
	fallbackBoot.Apis = apis
	fallbackBoot.Scenarios = scenarios
	fallbackBoot.Mocks = mocks
	return fallbackBoot, nil
}

// Projects
func (s *DynamoDBStore) ListProjects(ctx context.Context) ([]domain.StudioProject, error) {
	if s.client != nil && s.tableName != "" {
		raws, err := s.scanItems(ctx, "PROJECT#")
		if err == nil && len(raws) > 0 {
			list := make([]domain.StudioProject, 0, len(raws))
			for _, r := range raws {
				var p domain.StudioProject
				if err := json.Unmarshal([]byte(r), &p); err == nil {
					list = append(list, p)
				}
			}
			return list, nil
		}
	}
	return s.fallback.ListProjects(ctx)
}

func (s *DynamoDBStore) CreateProject(ctx context.Context, p domain.StudioProject) (*domain.StudioProject, error) {
	_ = s.putItem(ctx, fmt.Sprintf("PROJECT#%s", p.ID), "META", p)
	return s.fallback.CreateProject(ctx, p)
}

func (s *DynamoDBStore) UpdateProject(ctx context.Context, id string, p domain.StudioProject) (*domain.StudioProject, error) {
	_ = s.putItem(ctx, fmt.Sprintf("PROJECT#%s", id), "META", p)
	return s.fallback.UpdateProject(ctx, id, p)
}

func (s *DynamoDBStore) DeleteProject(ctx context.Context, id string) error {
	_ = s.deleteItem(ctx, fmt.Sprintf("PROJECT#%s", id), "META")
	return s.fallback.DeleteProject(ctx, id)
}

// APIs
func (s *DynamoDBStore) ListApis(ctx context.Context) ([]domain.StudioApi, error) {
	if s.client != nil && s.tableName != "" {
		raws, err := s.scanItems(ctx, "API#")
		if err == nil && len(raws) > 0 {
			list := make([]domain.StudioApi, 0, len(raws))
			for _, r := range raws {
				var a domain.StudioApi
				if err := json.Unmarshal([]byte(r), &a); err == nil {
					list = append(list, a)
				}
			}
			return list, nil
		}
	}
	return s.fallback.ListApis(ctx)
}

func (s *DynamoDBStore) CreateApi(ctx context.Context, a domain.StudioApi) (*domain.StudioApi, error) {
	_ = s.putItem(ctx, fmt.Sprintf("API#%s", a.ID), "META", a)
	return s.fallback.CreateApi(ctx, a)
}

func (s *DynamoDBStore) UpdateApi(ctx context.Context, id string, a domain.StudioApi) (*domain.StudioApi, error) {
	_ = s.putItem(ctx, fmt.Sprintf("API#%s", id), "META", a)
	return s.fallback.UpdateApi(ctx, id, a)
}

func (s *DynamoDBStore) DeleteApi(ctx context.Context, id string) error {
	_ = s.deleteItem(ctx, fmt.Sprintf("API#%s", id), "META")
	return s.fallback.DeleteApi(ctx, id)
}

// Scenarios
func (s *DynamoDBStore) ListScenarios(ctx context.Context) ([]domain.StudioScenario, error) {
	if s.client != nil && s.tableName != "" {
		raws, err := s.scanItems(ctx, "SCENARIO#")
		if err == nil && len(raws) > 0 {
			list := make([]domain.StudioScenario, 0, len(raws))
			for _, r := range raws {
				var sc domain.StudioScenario
				if err := json.Unmarshal([]byte(r), &sc); err == nil {
					list = append(list, sc)
				}
			}
			return list, nil
		}
	}
	return s.fallback.ListScenarios(ctx)
}

func (s *DynamoDBStore) GetScenario(ctx context.Context, id string) (*domain.StudioScenario, error) {
	var sc domain.StudioScenario
	found, err := s.getItem(ctx, fmt.Sprintf("SCENARIO#%s", id), "META", &sc)
	if err == nil && found {
		return &sc, nil
	}
	return s.fallback.GetScenario(ctx, id)
}

func (s *DynamoDBStore) CreateScenario(ctx context.Context, sc domain.StudioScenario) (*domain.StudioScenario, error) {
	_ = s.putItem(ctx, fmt.Sprintf("SCENARIO#%s", sc.ID), "META", sc)
	return s.fallback.CreateScenario(ctx, sc)
}

func (s *DynamoDBStore) UpdateScenario(ctx context.Context, id string, sc domain.StudioScenario) (*domain.StudioScenario, error) {
	_ = s.putItem(ctx, fmt.Sprintf("SCENARIO#%s", id), "META", sc)
	return s.fallback.UpdateScenario(ctx, id, sc)
}

func (s *DynamoDBStore) DeleteScenario(ctx context.Context, id string) error {
	_ = s.deleteItem(ctx, fmt.Sprintf("SCENARIO#%s", id), "META")
	return s.fallback.DeleteScenario(ctx, id)
}

// Mocks
func (s *DynamoDBStore) ListMocks(ctx context.Context) ([]domain.StudioMock, error) {
	if s.client != nil && s.tableName != "" {
		raws, err := s.scanItems(ctx, "MOCK#")
		if err == nil && len(raws) > 0 {
			list := make([]domain.StudioMock, 0, len(raws))
			for _, r := range raws {
				var m domain.StudioMock
				if err := json.Unmarshal([]byte(r), &m); err == nil {
					list = append(list, m)
				}
			}
			return list, nil
		}
	}
	return s.fallback.ListMocks(ctx)
}

func (s *DynamoDBStore) GetMock(ctx context.Context, id string) (*domain.StudioMock, error) {
	var m domain.StudioMock
	found, err := s.getItem(ctx, fmt.Sprintf("MOCK#%s", id), "META", &m)
	if err == nil && found {
		return &m, nil
	}
	return s.fallback.GetMock(ctx, id)
}

func (s *DynamoDBStore) CreateMock(ctx context.Context, m domain.StudioMock) (*domain.StudioMock, error) {
	_ = s.putItem(ctx, fmt.Sprintf("MOCK#%s", m.ID), "META", m)
	return s.fallback.CreateMock(ctx, m)
}

func (s *DynamoDBStore) UpdateMock(ctx context.Context, id string, m domain.StudioMock) (*domain.StudioMock, error) {
	_ = s.putItem(ctx, fmt.Sprintf("MOCK#%s", id), "META", m)
	return s.fallback.UpdateMock(ctx, id, m)
}

func (s *DynamoDBStore) DeleteMock(ctx context.Context, id string) error {
	_ = s.deleteItem(ctx, fmt.Sprintf("MOCK#%s", id), "META")
	return s.fallback.DeleteMock(ctx, id)
}

func (s *DynamoDBStore) FindMatchingMock(ctx context.Context, scenarioId, method, path string) (*domain.StudioMock, error) {
	return s.fallback.FindMatchingMock(ctx, scenarioId, method, path)
}

// History & Telemetry
func (s *DynamoDBStore) ListHistory(ctx context.Context, limit int64) ([]domain.StudioRequestHistoryItem, error) {
	return s.fallback.ListHistory(ctx, limit)
}

func (s *DynamoDBStore) InsertHistoryItem(ctx context.Context, item domain.StudioRequestHistoryItem) (*domain.StudioRequestHistoryItem, error) {
	_ = s.putItem(ctx, fmt.Sprintf("HISTORY#%s", item.ID), item.Timestamp, item)
	return s.fallback.InsertHistoryItem(ctx, item)
}

// Users, Invitations, Settings
func (s *DynamoDBStore) ListUsers(ctx context.Context) ([]domain.WorkspaceMember, error) {
	return s.fallback.ListUsers(ctx)
}

func (s *DynamoDBStore) UpdateUser(ctx context.Context, id string, u domain.WorkspaceMember) (*domain.WorkspaceMember, error) {
	_ = s.putItem(ctx, fmt.Sprintf("USER#%s", id), "META", u)
	return s.fallback.UpdateUser(ctx, id, u)
}

func (s *DynamoDBStore) DeleteUser(ctx context.Context, id string) error {
	_ = s.deleteItem(ctx, fmt.Sprintf("USER#%s", id), "META")
	return s.fallback.DeleteUser(ctx, id)
}

func (s *DynamoDBStore) ListInvitations(ctx context.Context) ([]domain.WorkspaceInvitation, error) {
	return s.fallback.ListInvitations(ctx)
}

func (s *DynamoDBStore) CreateInvitation(ctx context.Context, inv domain.WorkspaceInvitation) (*domain.WorkspaceInvitation, error) {
	_ = s.putItem(ctx, fmt.Sprintf("INVITATION#%s", inv.ID), "META", inv)
	return s.fallback.CreateInvitation(ctx, inv)
}

func (s *DynamoDBStore) DeleteInvitation(ctx context.Context, id string) error {
	_ = s.deleteItem(ctx, fmt.Sprintf("INVITATION#%s", id), "META")
	return s.fallback.DeleteInvitation(ctx, id)
}

func (s *DynamoDBStore) GetSettings(ctx context.Context) (*domain.WorkspaceSettingsConfig, error) {
	var cfg domain.WorkspaceSettingsConfig
	found, err := s.getItem(ctx, "SETTINGS", "DEFAULT", &cfg)
	if err == nil && found {
		return &cfg, nil
	}
	return s.fallback.GetSettings(ctx)
}

func (s *DynamoDBStore) UpdateSettings(ctx context.Context, cfg domain.WorkspaceSettingsConfig) (*domain.WorkspaceSettingsConfig, error) {
	_ = s.putItem(ctx, "SETTINGS", "DEFAULT", cfg)
	return s.fallback.UpdateSettings(ctx, cfg)
}
