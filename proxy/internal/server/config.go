package server

import (
	"os"
	"time"

	"gopkg.in/yaml.v3"
)

type Config struct {
	Proxy struct {
		ID     string `yaml:"id"`
		Studio struct {
			URL          string        `yaml:"url"`
			SyncInterval time.Duration `yaml:"syncInterval"`
		} `yaml:"studio"`
		Project struct {
			ID string `yaml:"id"`
		} `yaml:"project"`
		Listeners struct {
			Ingress struct {
				Enabled  bool   `yaml:"enabled"`
				Address  string `yaml:"address"`
				Upstream string `yaml:"upstream"`
			} `yaml:"ingress"`
			Egress struct {
				Enabled bool   `yaml:"enabled"`
				Address string `yaml:"address"`
			} `yaml:"egress"`
		} `yaml:"listeners"`
		Context struct {
			ScenarioHeader    string `yaml:"scenarioHeader"`
			DefaultScenarioID string `yaml:"defaultScenarioId"`
		} `yaml:"context"`
	} `yaml:"proxy"`
}

func LoadConfig(path string) (*Config, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}

	var cfg Config
	if err := yaml.Unmarshal(data, &cfg); err != nil {
		return nil, err
	}

	return &cfg, nil
}
