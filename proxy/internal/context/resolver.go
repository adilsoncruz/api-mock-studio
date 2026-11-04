package context

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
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

func generateTraceID() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return fmt.Sprintf("trace-%s", hex.EncodeToString(b))
}

func (cr *Resolver) Resolve(req *normalize.ProxyRequest) {
	req.ProjectID = cr.cfg.ProjectID

	// 1. Resolve Scenario ID
	scenario := req.Headers.Get(cr.cfg.HeaderName)
	if scenario == "" {
		scenario = req.Headers.Get("x-mock-scenario-id")
	}

	if scenario != "" {
		req.ScenarioID = strings.TrimSpace(scenario)
	} else if cr.cfg.DefaultScenarioID != "" {
		req.ScenarioID = cr.cfg.DefaultScenarioID
	}

	// 2. Resolve or generate Trace ID
	traceID := req.Headers.Get("X-Trace-Id")
	if traceID == "" {
		traceID = req.Headers.Get("x-trace-id")
	}
	if traceID == "" {
		traceID = req.Headers.Get("X-Correlation-Id")
	}
	if traceID == "" {
		traceID = req.Headers.Get("x-correlation-id")
	}
	if traceID == "" {
		traceID = req.Headers.Get("X-Execution-Id")
	}
	if traceID == "" {
		tp := req.Headers.Get("traceparent")
		if parts := strings.Split(tp, "-"); len(parts) >= 2 && len(parts[1]) > 0 {
			traceID = "trace-" + parts[1]
		}
	}

	if traceID == "" {
		traceID = generateTraceID()
	}

	req.TraceID = strings.TrimSpace(traceID)
	// Ensure normalized headers carry the trace ID
	req.Headers.Set("X-Trace-Id", req.TraceID)
}
