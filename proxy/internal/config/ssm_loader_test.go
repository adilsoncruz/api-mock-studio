package config

import (
	"context"
	"fmt"
	"testing"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/ssm"
	ssmtypes "github.com/aws/aws-sdk-go-v2/service/ssm/types"
	"github.com/org/scenario-mock-platform/proxy/internal/cache"
)

type mockSSMClient struct {
	parameterValue   string
	parameterVersion int64
	err              error
}

func (m *mockSSMClient) GetParameter(ctx context.Context, params *ssm.GetParameterInput, optFns ...func(*ssm.Options)) (*ssm.GetParameterOutput, error) {
	if m.err != nil {
		return nil, m.err
	}
	return &ssm.GetParameterOutput{
		Parameter: &ssmtypes.Parameter{
			Name:    params.Name,
			Value:   aws.String(m.parameterValue),
			Version: m.parameterVersion,
		},
	}, nil
}

func TestSSMLoader_FetchOnce(t *testing.T) {
	jsonPayload := `[
		{
			"id": "ssm-mock-1",
			"method": "POST",
			"endpoint": "/pagamentos/autorizar",
			"status": "ACTIVE",
			"response": { "status": 201, "body": "{\"id\":\"123\"}" }
		},
		{
			"id": "ssm-mock-2",
			"method": "GET",
			"endpoint": "/pagamentos/status",
			"status": "INACTIVE",
			"response": { "status": 500 }
		}
	]`

	client := &mockSSMClient{
		parameterValue:   jsonPayload,
		parameterVersion: 4,
	}

	localCache := cache.NewLocalCache()
	loader := NewSSMLoaderWithClient(SSMConfig{
		Service: "pagamentos",
		Prefix:  "/apps",
	}, client, localCache)

	if loader.ParameterPath() != "/apps/pagamentos/mocks" {
		t.Errorf("expected path /apps/pagamentos/mocks, got %s", loader.ParameterPath())
	}

	err := loader.FetchOnce(context.Background())
	if err != nil {
		t.Fatalf("unexpected fetch error: %v", err)
	}

	snap := localCache.GetSnapshot()
	if snap.Version != 4 {
		t.Errorf("expected version 4, got %d", snap.Version)
	}
	if len(snap.Mocks) != 1 {
		t.Fatalf("expected 1 active mock, got %d", len(snap.Mocks))
	}
	if snap.Mocks[0].ID != "ssm-mock-1" {
		t.Errorf("expected ID ssm-mock-1, got %s", snap.Mocks[0].ID)
	}
}

func TestSSMLoader_Error(t *testing.T) {
	client := &mockSSMClient{
		err: fmt.Errorf("access denied"),
	}

	localCache := cache.NewLocalCache()
	loader := NewSSMLoaderWithClient(SSMConfig{
		Service: "pagamentos",
	}, client, localCache)

	err := loader.FetchOnce(context.Background())
	if err == nil {
		t.Fatal("expected error, got nil")
	}
}
