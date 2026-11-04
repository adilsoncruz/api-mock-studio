package server

import (
	"os"
	"strings"
	"time"

	"gopkg.in/yaml.v3"
)

type Config struct {
	// Simple root "mock" format (recommended for mock-proxy.yml)
	Mock struct {
		Enabled           *bool         `yaml:"enabled"`
		StudioURL         string        `yaml:"studioUrl"`
		ProjectID         string        `yaml:"projectId"`
		SyncInterval      time.Duration `yaml:"syncInterval"`
		ScenarioHeader    string        `yaml:"scenarioHeader"`
		DefaultScenarioID string        `yaml:"defaultScenarioId"`
		Ingress           struct {
			Enabled    *bool  `yaml:"enabled"`
			PublicPort string `yaml:"publicPort"`
			AppPort    string `yaml:"appPort"`
		} `yaml:"ingress"`
		Egress struct {
			Enabled *bool  `yaml:"enabled"`
			Port    string `yaml:"port"`
		} `yaml:"egress"`
	} `yaml:"mock"`

	// Full "proxy" format (configs/config.yaml)
	Proxy struct {
		Enabled *bool  `yaml:"enabled"`
		ID      string `yaml:"id"`
		Studio  struct {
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

func (c *Config) IsEnabled() bool {
	if c.Mock.Enabled != nil {
		return *c.Mock.Enabled
	}
	if c.Proxy.Enabled != nil {
		return *c.Proxy.Enabled
	}
	return true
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

	// Normalize Mock format -> Proxy format
	if cfg.Mock.StudioURL != "" || cfg.Mock.ProjectID != "" || cfg.Mock.Ingress.PublicPort != "" {
		if cfg.Mock.StudioURL != "" {
			cfg.Proxy.Studio.URL = cfg.Mock.StudioURL
		}
		if cfg.Mock.ProjectID != "" {
			cfg.Proxy.Project.ID = cfg.Mock.ProjectID
		}
		if cfg.Mock.SyncInterval > 0 {
			cfg.Proxy.Studio.SyncInterval = cfg.Mock.SyncInterval
		}
		if cfg.Mock.ScenarioHeader != "" {
			cfg.Proxy.Context.ScenarioHeader = cfg.Mock.ScenarioHeader
		}
		if cfg.Mock.DefaultScenarioID != "" {
			cfg.Proxy.Context.DefaultScenarioID = cfg.Mock.DefaultScenarioID
		}

		// Ingress
		if cfg.Mock.Ingress.PublicPort != "" {
			cfg.Proxy.Listeners.Ingress.Enabled = true
			if cfg.Mock.Ingress.Enabled != nil {
				cfg.Proxy.Listeners.Ingress.Enabled = *cfg.Mock.Ingress.Enabled
			}
			cfg.Proxy.Listeners.Ingress.Address = ":" + cleanPortStr(cfg.Mock.Ingress.PublicPort)
			appPort := cleanPortStr(cfg.Mock.Ingress.AppPort)
			if appPort == "" {
				appPort = "8081"
			}
			cfg.Proxy.Listeners.Ingress.Upstream = "http://127.0.0.1:" + appPort
		}

		// Egress
		if cfg.Mock.Egress.Port != "" {
			cfg.Proxy.Listeners.Egress.Enabled = true
			if cfg.Mock.Egress.Enabled != nil {
				cfg.Proxy.Listeners.Egress.Enabled = *cfg.Mock.Egress.Enabled
			}
			cfg.Proxy.Listeners.Egress.Address = ":" + cleanPortStr(cfg.Mock.Egress.Port)
		}
	}

	return &cfg, nil
}

func cleanPortStr(p string) string {
	p = strings.TrimSpace(p)
	p = strings.TrimPrefix(p, ":")
	return p
}
