package config

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/org/scenario-mock-platform/proxy/internal/cache"
	"gopkg.in/yaml.v3"
)

type FileWrapper struct {
	Mocks []cache.MockDefinition `json:"mocks" yaml:"mocks"`
}

// LoadMocksFromFile loads mock definitions from a JSON or YAML file.
// It supports either a root array of mocks or an object containing a "mocks" array.
func LoadMocksFromFile(filePath string) ([]cache.MockDefinition, error) {
	data, err := os.ReadFile(filePath)
	if err != nil {
		return nil, fmt.Errorf("read mocks file: %w", err)
	}

	ext := strings.ToLower(filepath.Ext(filePath))
	var mocks []cache.MockDefinition

	if ext == ".yaml" || ext == ".yml" {
		// Try root array first
		if err := yaml.Unmarshal(data, &mocks); err == nil && len(mocks) > 0 {
			return filterActiveMocks(mocks), nil
		}
		// Try wrapped object
		var wrapper FileWrapper
		if err := yaml.Unmarshal(data, &wrapper); err != nil {
			return nil, fmt.Errorf("unmarshal YAML mocks: %w", err)
		}
		return filterActiveMocks(wrapper.Mocks), nil
	}

	// Default to JSON
	// Try root array first
	if err := json.Unmarshal(data, &mocks); err == nil && len(mocks) > 0 {
		return filterActiveMocks(mocks), nil
	}

	// Try wrapped object
	var wrapper FileWrapper
	if err := json.Unmarshal(data, &wrapper); err != nil {
		return nil, fmt.Errorf("unmarshal JSON mocks: %w", err)
	}

	return filterActiveMocks(wrapper.Mocks), nil
}

func filterActiveMocks(mocks []cache.MockDefinition) []cache.MockDefinition {
	active := make([]cache.MockDefinition, 0, len(mocks))
	for _, m := range mocks {
		if strings.EqualFold(m.Status, "INACTIVE") {
			continue
		}
		if m.ScenarioID == "" {
			m.ScenarioID = "default"
		}
		active = append(active, m)
	}
	return active
}
