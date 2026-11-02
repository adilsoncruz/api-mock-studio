package storage

import (
	"context"
	"fmt"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/attributevalue"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
	"github.com/org/scenario-mock-platform/api/internal/domain"
)

// DynamoDBSingleTableRepository implements the single-table design specified in System Design §29:
// - PK = SCENARIO#{scenarioId} | SK = META
// - PK = SCENARIO#{scenarioId} | SK = INTEGRATION#{integrationId}
// - PK = SCENARIO#{scenarioId} | SK = MOCK#{mockId}
// - PK = MATCH#{scenarioId}#{host}#{method} | SK = MOCK#{mockId}
type DynamoDBSingleTableRepository struct {
	client    *dynamodb.Client
	tableName string
}

func NewDynamoDBRepository(client *dynamodb.Client, tableName string) *DynamoDBSingleTableRepository {
	return &DynamoDBSingleTableRepository{
		client:    client,
		tableName: tableName,
	}
}

type dynamoScenarioItem struct {
	PK string `dynamodbav:"PK"`
	SK string `dynamodbav:"SK"`
	domain.Scenario
}

func (r *DynamoDBSingleTableRepository) SaveScenario(ctx context.Context, scenario domain.Scenario) error {
	item := dynamoScenarioItem{
		PK:       fmt.Sprintf("SCENARIO#%s", scenario.ID),
		SK:       "META",
		Scenario: scenario,
	}
	av, err := attributevalue.MarshalMap(item)
	if err != nil {
		return err
	}
	_, err = r.client.PutItem(ctx, &dynamodb.PutItemInput{
		TableName: aws.String(r.tableName),
		Item:      av,
	})
	return err
}

func (r *DynamoDBSingleTableRepository) GetScenario(ctx context.Context, scenarioID string) (*domain.Scenario, error) {
	out, err := r.client.GetItem(ctx, &dynamodb.GetItemInput{
		TableName: aws.String(r.tableName),
		Key: map[string]types.AttributeValue{
			"PK": &types.AttributeValueMemberS{Value: fmt.Sprintf("SCENARIO#%s", scenarioID)},
			"SK": &types.AttributeValueMemberS{Value: "META"},
		},
	})
	if err != nil || out.Item == nil {
		return nil, err
	}
	var item dynamoScenarioItem
	if err := attributevalue.UnmarshalMap(out.Item, &item); err != nil {
		return nil, err
	}
	return &item.Scenario, nil
}
