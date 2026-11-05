package storage

import (
	"context"
	"os"
	"testing"

	"github.com/org/scenario-mock-platform/api/internal/domain"
)

func TestMemoryStore_CRUDAndMatching(t *testing.T) {
	ctx := context.Background()
	store := NewMemoryStore()

	// 1. Bootstrap
	b, err := store.GetBootstrap(ctx)
	if err != nil {
		t.Fatalf("failed to get bootstrap: %v", err)
	}
	if len(b.Projects) == 0 {
		t.Fatalf("expected seeded projects in bootstrap, got 0")
	}

	// 2. Project CRUD
	p := domain.StudioProject{
		ID:          "prj_test_123",
		Name:        "Projeto Unit Test",
		Description: "Teste de MemoryStore",
		Status:      "Ativo",
	}
	_, err = store.CreateProject(ctx, p)
	if err != nil {
		t.Fatalf("failed to create project: %v", err)
	}

	projs, err := store.ListProjects(ctx)
	if err != nil || len(projs) < 2 {
		t.Fatalf("expected at least 2 projects, got %d", len(projs))
	}

	// 3. Mock CRUD & Matching
	mock := domain.StudioMock{
		ID:         "mck_pix_unit",
		ScenarioId: "scn_pix",
		Method:     "POST",
		Endpoint:   "/v1/payments/pix",
		Status:     "Ativo",
		Response: domain.StudioMockResponse{
			Status: 200,
			Body:   `{"status":"APPROVED"}`,
		},
	}
	_, err = store.CreateMock(ctx, mock)
	if err != nil {
		t.Fatalf("failed to create mock: %v", err)
	}

	matched, err := store.FindMatchingMock(ctx, "scn_pix", "POST", "/v1/payments/pix")
	if err != nil || matched.ID != "mck_pix_unit" {
		t.Fatalf("expected matching mock mck_pix_unit, got err=%v matched=%+v", err, matched)
	}

	// 4. Telemetry History
	histItem := domain.StudioRequestHistoryItem{
		ID:            "req_test",
		ScenarioId:    "scn_pix",
		Method:        "POST",
		Endpoint:      "/v1/payments/pix",
		ExecutionMode: "MOCKED",
		DurationMs:    15,
	}
	_, err = store.InsertHistoryItem(ctx, histItem)
	if err != nil {
		t.Fatalf("failed to insert history item: %v", err)
	}

	hists, err := store.ListHistory(ctx, 10)
	if err != nil || len(hists) == 0 {
		t.Fatalf("expected history items, got %d", len(hists))
	}

	// 5. Delete
	err = store.DeleteProject(ctx, "prj_test_123")
	if err != nil {
		t.Fatalf("failed to delete project: %v", err)
	}
}

func TestStoreFactory_EnvSelection(t *testing.T) {
	ctx := context.Background()

	// Memory mode
	os.Setenv("STORAGE_TYPE", "memory")
	s1 := NewStoreFromEnv(ctx)
	if _, ok := s1.(*MemoryStore); !ok {
		t.Fatalf("expected *MemoryStore for STORAGE_TYPE=memory, got %T", s1)
	}

	// DynamoDB mode
	os.Setenv("STORAGE_TYPE", "dynamodb")
	s2 := NewStoreFromEnv(ctx)
	if _, ok := s2.(*DynamoDBStore); !ok {
		t.Fatalf("expected *DynamoDBStore for STORAGE_TYPE=dynamodb, got %T", s2)
	}
}
