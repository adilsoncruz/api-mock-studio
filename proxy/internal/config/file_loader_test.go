package config

import (
	"os"
	"path/filepath"
	"testing"
)

func TestLoadMocksFromFile_JSON_Array(t *testing.T) {
	tmpDir := t.TempDir()
	filePath := filepath.Join(tmpDir, "mocks.json")
	content := `[
		{
			"id": "mock-1",
			"method": "POST",
			"endpoint": "/pagamentos/autorizar",
			"status": "ACTIVE",
			"response": { "status": 200, "body": "{\"ok\":true}" }
		},
		{
			"id": "mock-2",
			"method": "GET",
			"endpoint": "/pagamentos/status",
			"status": "INACTIVE",
			"response": { "status": 500 }
		}
	]`
	if err := os.WriteFile(filePath, []byte(content), 0644); err != nil {
		t.Fatalf("failed to write test file: %v", err)
	}

	mocks, err := LoadMocksFromFile(filePath)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if len(mocks) != 1 {
		t.Fatalf("expected 1 active mock, got %d", len(mocks))
	}
	if mocks[0].ID != "mock-1" {
		t.Errorf("expected ID mock-1, got %s", mocks[0].ID)
	}
}

func TestLoadMocksFromFile_YAML_Wrapper(t *testing.T) {
	tmpDir := t.TempDir()
	filePath := filepath.Join(tmpDir, "mocks.yaml")
	content := `
mocks:
  - id: mock-yaml-1
    method: GET
    endpoint: /produtos
    status: ACTIVE
    response:
      status: 200
      body: '[]'
`
	if err := os.WriteFile(filePath, []byte(content), 0644); err != nil {
		t.Fatalf("failed to write test file: %v", err)
	}

	mocks, err := LoadMocksFromFile(filePath)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if len(mocks) != 1 {
		t.Fatalf("expected 1 active mock, got %d", len(mocks))
	}
	if mocks[0].ID != "mock-yaml-1" {
		t.Errorf("expected ID mock-yaml-1, got %s", mocks[0].ID)
	}
}
