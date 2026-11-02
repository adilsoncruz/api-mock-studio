package engine

import (
	"context"
	"fmt"
	"math/rand"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/org/scenario-mock-platform/api/internal/domain"
)

// MockEngine separates Mock Resolution ("which mock?") from Mock Execution ("how to execute it?").
type MockEngine interface {
	Name() string
	Execute(ctx context.Context, def domain.ResponseDefinition, reqCtx *domain.ResolveRequest) (*ExecutedResponse, error)
}

type ExecutedResponse struct {
	Status                int                           `json:"status"`
	Headers               map[string]string             `json:"headers"`
	Body                  any                           `json:"body,omitempty"`
	AppliedDelay          int                           `json:"appliedDelayMs"`
	FaultTriggered        string                        `json:"faultTriggered,omitempty"`
	InterpolatedVariables []domain.InterpolatedVariable `json:"interpolatedVariables,omitempty"`
}

// DirectResponseEngine is the native Go execution engine for the Scenario Mocking Platform.
// Supports template-based dynamic response bodies with Handlebars ({{request.body.*}}, {{request.query.*}}, {{request.headers.*}})
// and JSONPath ({{$.customerId}}, ${$.paymentMethod.type}) variable interpolation.
type DirectResponseEngine struct{}

func NewDirectResponseEngine() *DirectResponseEngine {
	return &DirectResponseEngine{}
}

func (e *DirectResponseEngine) Name() string {
	return "DirectResponseEngine"
}

var templateTokenRegex = regexp.MustCompile(`\{\{\s*([^}]+?)\s*\}\}|\$\{\s*([^}]+?)\s*\}`)

// RenderDynamicResponse evaluates Handlebars and JSONPath expressions recursively across response headers and body.
func RenderDynamicResponse(
	def domain.ResponseDefinition,
	req *domain.ResolveRequest,
) (domain.ResponseDefinition, []domain.InterpolatedVariable) {
	if req == nil {
		return def, nil
	}

	var vars []domain.InterpolatedVariable
	seen := make(map[string]bool)

	recordVar := func(expr, source, val string) {
		key := expr + "|" + val
		if !seen[key] {
			seen[key] = true
			vars = append(vars, domain.InterpolatedVariable{
				Expression:    expr,
				Source:        source,
				ResolvedValue: val,
			})
		}
	}

	renderedHeaders := make(map[string]string, len(def.Headers))
	for k, v := range def.Headers {
		renderedHeaders[k] = interpolateString(v, req, recordVar)
	}

	renderedBody := interpolateValue(def.Body, req, recordVar)

	return domain.ResponseDefinition{
		Status:  def.Status,
		Headers: renderedHeaders,
		Body:    renderedBody,
		Delay:   def.Delay,
		Fault:   def.Fault,
	}, vars
}

func interpolateValue(
	val any,
	req *domain.ResolveRequest,
	recordVar func(expr, source, val string),
) any {
	switch typed := val.(type) {
	case string:
		return interpolateString(typed, req, recordVar)
	case map[string]any:
		out := make(map[string]any, len(typed))
		for k, v := range typed {
			out[k] = interpolateValue(v, req, recordVar)
		}
		return out
	case []any:
		out := make([]any, len(typed))
		for i, v := range typed {
			out[i] = interpolateValue(v, req, recordVar)
		}
		return out
	default:
		return val
	}
}

func interpolateString(
	input string,
	req *domain.ResolveRequest,
	recordVar func(expr, source, val string),
) string {
	return templateTokenRegex.ReplaceAllStringFunc(input, func(fullMatch string) string {
		submatches := templateTokenRegex.FindStringSubmatch(fullMatch)
		rawExpr := strings.TrimSpace(submatches[1])
		if rawExpr == "" {
			rawExpr = strings.TrimSpace(submatches[2])
		}

		// Optional fallback default syntax: e.g. {{$.customerId || "guest"}}
		fallback := ""
		hasFallback := false
		if parts := strings.SplitN(rawExpr, "||", 2); len(parts) == 2 {
			rawExpr = strings.TrimSpace(parts[0])
			fallback = strings.Trim(strings.TrimSpace(parts[1]), `"'`)
			hasFallback = true
		}

		val, source, ok := evaluateExpression(rawExpr, req)
		if !ok {
			if hasFallback {
				recordVar(fullMatch, source, fallback)
				return fallback
			}
			return fullMatch
		}

		recordVar(fullMatch, source, val)
		return val
	})
}

func evaluateExpression(expr string, req *domain.ResolveRequest) (string, string, bool) {
	switch expr {
	case "uuid", "randomUUID":
		return fmt.Sprintf("tx-%d-%d", time.Now().UnixNano()%100000, rand.Intn(9000)+1000), "SYSTEM", true
	case "now", "timestamp":
		return time.Now().UTC().Format(time.RFC3339), "SYSTEM", true
	case "scenarioId", "scenario.id":
		if req.ScenarioID != "" {
			return req.ScenarioID, "SYSTEM", true
		}
		return "GLOBAL", "SYSTEM", true
	case "request.host", "host":
		return req.Request.Host, "HANDLEBARS_REQUEST", true
	case "request.method", "method":
		return req.Request.Method, "HANDLEBARS_REQUEST", true
	case "request.path", "path":
		return req.Request.Path, "HANDLEBARS_REQUEST", true
	}

	// 1. JSONPath syntax: $.field.subfield or $.items.0.id
	if strings.HasPrefix(expr, "$.") {
		val, ok := lookupNestedBody(req.Request.Body, strings.TrimPrefix(expr, "$."))
		return val, "JSONPATH", ok
	}

	// 2. Handlebars request.body.* or body.*
	if strings.HasPrefix(expr, "request.body.") {
		val, ok := lookupNestedBody(req.Request.Body, strings.TrimPrefix(expr, "request.body."))
		return val, "HANDLEBARS_BODY", ok
	}
	if strings.HasPrefix(expr, "body.") {
		val, ok := lookupNestedBody(req.Request.Body, strings.TrimPrefix(expr, "body."))
		return val, "HANDLEBARS_BODY", ok
	}

	// 3. Handlebars request.query.* or query.*
	if strings.HasPrefix(expr, "request.query.") {
		qKey := strings.TrimPrefix(expr, "request.query.")
		val, ok := req.Request.Query[qKey]
		return val, "HANDLEBARS_QUERY", ok
	}
	if strings.HasPrefix(expr, "query.") {
		qKey := strings.TrimPrefix(expr, "query.")
		val, ok := req.Request.Query[qKey]
		return val, "HANDLEBARS_QUERY", ok
	}

	// 4. Handlebars request.headers.* or headers.* (case-insensitive)
	if strings.HasPrefix(expr, "request.headers.") {
		hKey := strings.TrimPrefix(expr, "request.headers.")
		val, ok := lookupHeaderInsensitive(req.Request.Headers, hKey)
		return val, "HANDLEBARS_HEADER", ok
	}
	if strings.HasPrefix(expr, "headers.") {
		hKey := strings.TrimPrefix(expr, "headers.")
		val, ok := lookupHeaderInsensitive(req.Request.Headers, hKey)
		return val, "HANDLEBARS_HEADER", ok
	}

	// Fallback: direct body field lookup
	if val, ok := lookupNestedBody(req.Request.Body, expr); ok {
		return val, "HANDLEBARS_BODY", true
	}

	return "", "UNKNOWN", false
}

func lookupHeaderInsensitive(headers map[string]string, target string) (string, bool) {
	for k, v := range headers {
		if strings.EqualFold(k, target) {
			return v, true
		}
	}
	return "", false
}

func lookupNestedBody(body map[string]any, dottedPath string) (string, bool) {
	if body == nil || dottedPath == "" {
		return "", false
	}
	parts := strings.Split(dottedPath, ".")
	var curr any = body
	for _, part := range parts {
		switch node := curr.(type) {
		case map[string]any:
			next, exists := node[part]
			if !exists {
				return "", false
			}
			curr = next
		case []any:
			idx, err := strconv.Atoi(part)
			if err != nil || idx < 0 || idx >= len(node) {
				return "", false
			}
			curr = node[idx]
		default:
			return "", false
		}
	}
	if curr == nil {
		return "", false
	}
	return fmt.Sprintf("%v", curr), true
}

func (e *DirectResponseEngine) Execute(
	ctx context.Context,
	def domain.ResponseDefinition,
	reqCtx *domain.ResolveRequest,
) (*ExecutedResponse, error) {
	appliedDelay := 0

	// 1. Simulate latency if configured (FIXED or RANDOM)
	if def.Delay != nil {
		switch def.Delay.Type {
		case domain.DelayFixed:
			appliedDelay = def.Delay.Value
		case domain.DelayRandom:
			if def.Delay.Max > def.Delay.Min {
				appliedDelay = def.Delay.Min + rand.Intn(def.Delay.Max-def.Delay.Min)
			} else {
				appliedDelay = def.Delay.Min
			}
		}

		if appliedDelay > 0 {
			select {
			case <-time.After(time.Duration(appliedDelay) * time.Millisecond):
			case <-ctx.Done():
				return nil, ctx.Err()
			}
		}
	}

	renderedDef, vars := RenderDynamicResponse(def, reqCtx)

	// 2. Check Fault Injection
	if renderedDef.Fault != nil && renderedDef.Fault.Type != domain.FaultNone {
		return &ExecutedResponse{
			Status:                renderedDef.Status,
			Headers:               renderedDef.Headers,
			Body:                  renderedDef.Body,
			AppliedDelay:          appliedDelay,
			FaultTriggered:        string(renderedDef.Fault.Type),
			InterpolatedVariables: vars,
		}, nil
	}

	return &ExecutedResponse{
		Status:                renderedDef.Status,
		Headers:               renderedDef.Headers,
		Body:                  renderedDef.Body,
		AppliedDelay:          appliedDelay,
		InterpolatedVariables: vars,
	}, nil
}
