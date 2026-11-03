package context

import (
	"strings"

	"github.com/org/scenario-mock-platform/proxy/internal/normalize"
)

type Config struct {
	HeaderName        string
	DefaultScenarioID string
	ProjectID         string
}

type Resolver struct {
	cfg Config
}

func NewResolver(cfg Config) *Resolver {
	if cfg.HeaderName == "" {
		cfg.HeaderName = "X-Scenario-Id"
	}
	return &Resolver{cfg: cfg}
}

func (cr *Resolver) Resolve(req *normalize.ProxyRequest) {
	req.ProjectID = cr.cfg.ProjectID

	// 1. Check primary header
	scenario := req.Headers.Get(cr.cfg.HeaderName)
	if scenario == "" {
		// 2. Check alternative common casing / conventions
		scenario = req.Headers.Get("x-mock-scenario-id")
	}

	if scenario != "" {
		req.ScenarioID = strings.TrimSpace(scenario)
	} else if cr.cfg.DefaultScenarioID != "" {
		req.ScenarioID = cr.cfg.DefaultScenarioID
	}
}
