package matcher

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/org/scenario-mock-platform/proxy/internal/cache"
	"github.com/org/scenario-mock-platform/proxy/internal/normalize"
)

type MatchResult struct {
	Matched            bool
	MockID             string
	MockName           string
	ResolutionStrategy string
	Score              float64
	MatchedRules       []string
	DiagnosticSummary  string
	Response           *MockResponse
}

type MockResponse struct {
	StatusCode int
	Headers    http.Header
	Body       []byte
	Delay      time.Duration
}

type Engine struct {
	localCache   *cache.LocalCache
	allowedHosts []string
}

func NewEngine(localCache *cache.LocalCache) *Engine {
	return &Engine{localCache: localCache}
}

func NewEngineWithAllowedHosts(localCache *cache.LocalCache, allowedHosts []string) *Engine {
	return &Engine{
		localCache:   localCache,
		allowedHosts: allowedHosts,
	}
}

type candidateMatch struct {
	mock         cache.MockDefinition
	score        float64
	matchedRules []string
}

func (e *Engine) isHostAllowed(targetHost string) bool {
	if len(e.allowedHosts) == 0 {
		return true
	}
	cleanTarget := strings.ToLower(strings.TrimSpace(strings.Split(targetHost, ":")[0]))
	if cleanTarget == "" {
		return false
	}
	for _, pattern := range e.allowedHosts {
		pat := strings.ToLower(strings.TrimSpace(pattern))
		if pat == "*" || pat == cleanTarget {
			return true
		}
		if strings.HasPrefix(pat, "*.") {
			suffix := strings.TrimPrefix(pat, "*.")
			if cleanTarget == suffix || strings.HasSuffix(cleanTarget, "."+suffix) {
				return true
			}
		}
	}
	return false
}

func (e *Engine) Match(_ context.Context, req *normalize.ProxyRequest) (*MatchResult, error) {
	// If it's an egress call and allowedHosts is configured, only mock if the host is allowed
	if req.Direction != normalize.DirectionIngress && len(e.allowedHosts) > 0 {
		if !e.isHostAllowed(req.Host) {
			return &MatchResult{Matched: false}, nil
		}
	}

	snap := e.localCache.GetSnapshot()
	if snap == nil || len(snap.Mocks) == 0 {
		return &MatchResult{Matched: false}, nil
	}

	reqPath := req.Path
	if reqPath == "" {
		reqPath = "/"
	}
	reqMethod := strings.ToUpper(req.Method)

	now := time.Now()

	// Parse body as JSON once if present
	var parsedBody map[string]any
	if len(req.Body) > 0 {
		_ = json.Unmarshal(req.Body, &parsedBody)
	}

	// Parse query params once if present
	var parsedQuery url.Values
	if req.RawQuery != "" {
		parsedQuery, _ = url.ParseQuery(req.RawQuery)
	}

	var candidates []candidateMatch

	for _, m := range snap.Mocks {
		// 1. Status check
		if m.Status != "Ativo" && m.Status != "ACTIVE" && m.Status != "" {
			continue
		}

		// 2. Expiration check
		if m.ExpiresAt != nil && m.ExpiresAt.Before(now) {
			continue
		}

		// 3. Scenario match:
		// If mock defines a scenario, request MUST match it.
		// If mock does not define a scenario (or scenario is empty/"default"/"*"), it matches requests without scenario.
		if m.ScenarioID != "" && m.ScenarioID != "*" && m.ScenarioID != "default" {
			if m.ScenarioID != req.ScenarioID {
				continue
			}
		} else if req.ScenarioID != "" && req.ScenarioID != "default" && m.ScenarioID != "" {
			if m.ScenarioID != req.ScenarioID {
				continue
			}
		}

		// 4. Method match
		if strings.ToUpper(m.Method) != reqMethod {
			continue
		}

		// 5. Endpoint match (exact or prefix match)
		mockEndpoint := m.Endpoint
		if !strings.HasPrefix(mockEndpoint, "/") {
			mockEndpoint = "/" + mockEndpoint
		}
		if mockEndpoint != reqPath {
			continue
		}

		// 6. TargetHost match (on Egress or when Host is not an IP/generic port)
		if req.Direction != normalize.DirectionIngress && m.TargetHost != "" && req.Host != "" {
			reqHostClean := strings.ToLower(strings.Split(req.Host, ":")[0])
			targetHostClean := strings.ToLower(strings.Split(m.TargetHost, ":")[0])
			if reqHostClean != targetHostClean && !strings.Contains(reqHostClean, targetHostClean) {
				continue
			}
		}

		// 7. Origin match (if specified, match against X-Origin-Api header)
		if m.OriginHost != "" || m.OriginApiID != "" {
			reqOrigin := strings.ToLower(strings.TrimSpace(req.Headers.Get("X-Origin-Api")))
			originHost := strings.ToLower(strings.TrimSpace(m.OriginHost))
			originApiId := strings.ToLower(strings.TrimSpace(m.OriginApiID))
			matchedOrigin := false
			if originHost != "" && (reqOrigin == originHost || strings.Contains(reqOrigin, originHost) || strings.Contains(originHost, reqOrigin)) {
				matchedOrigin = true
			}
			if originApiId != "" && (reqOrigin == originApiId || strings.Contains(reqOrigin, originApiId) || strings.Contains(originApiId, reqOrigin)) {
				matchedOrigin = true
			}
			if !matchedOrigin {
				continue
			}
		}

		// 8. Dynamic Matching Rules evaluation (Body, Headers, Query)
		if len(m.MatchingGroups) > 0 {
			allGroupsPassed := true
			totalMockScore := 0.0
			var mockMatchedRules []string

			for _, group := range m.MatchingGroups {
				passed, groupScore, groupRules := evaluateRuleGroup(group, req, parsedBody, parsedQuery)
				if !passed {
					allGroupsPassed = false
					break
				}
				totalMockScore += groupScore
				mockMatchedRules = append(mockMatchedRules, groupRules...)
			}

			if !allGroupsPassed {
				continue
			}

			candidates = append(candidates, candidateMatch{
				mock:         m,
				score:        totalMockScore,
				matchedRules: mockMatchedRules,
			})
		} else {
			// Mock without explicit conditions acts as fallback (score 0)
			candidates = append(candidates, candidateMatch{
				mock:         m,
				score:        0.0,
				matchedRules: nil,
			})
		}
	}

	if len(candidates) == 0 {
		return &MatchResult{Matched: false}, nil
	}

	// Deterministic sorting: Score DESC -> Priority DESC -> ID ASC
	sort.Slice(candidates, func(i, j int) bool {
		if candidates[i].score != candidates[j].score {
			return candidates[i].score > candidates[j].score
		}
		if candidates[i].mock.Priority != candidates[j].mock.Priority {
			return candidates[i].mock.Priority > candidates[j].mock.Priority
		}
		return candidates[i].mock.ID < candidates[j].mock.ID
	})

	winningCandidate := candidates[0]
	winningMock := winningCandidate.mock

	resolutionStrategy := "FALLBACK"
	mockName := winningMock.Name
	if mockName == "" {
		mockName = winningMock.ID
	}
	var diagnosticSummary string

	if winningCandidate.score > 0 || len(winningCandidate.matchedRules) > 0 {
		resolutionStrategy = "DYNAMIC_RULES"
		ruleDesc := strings.Join(winningCandidate.matchedRules, ", ")
		if ruleDesc == "" {
			ruleDesc = "Critérios de matching satisfeitos"
		}
		diagnosticSummary = fmt.Sprintf("Match dinâmico aprovado: %s | Score: %.0f | Mock: %s",
			ruleDesc, winningCandidate.score, mockName)
	} else {
		resolutionStrategy = "FALLBACK"
		diagnosticSummary = fmt.Sprintf("Mock fallback padrão '%s' selecionado por rota e método (Score: 0).", mockName)
	}

	// Match found! Build MockResponse
	headers := make(http.Header)
	headers.Set("Content-Type", "application/json")
	headers.Set("X-Scenario-Id", winningMock.ScenarioID)

	for k, v := range winningMock.Response.Headers {
		headers.Set(k, v)
	}

	status := winningMock.Response.Status
	if status == 0 {
		status = http.StatusOK
	}

	var delay time.Duration
	if winningMock.Response.DelayMs > 0 {
		delay = time.Duration(winningMock.Response.DelayMs) * time.Millisecond
	}

	return &MatchResult{
		Matched:             true,
		MockID:              winningMock.ID,
		MockName:            mockName,
		ResolutionStrategy:  resolutionStrategy,
		Score:               winningCandidate.score,
		MatchedRules:        winningCandidate.matchedRules,
		DiagnosticSummary:   diagnosticSummary,
		Response: &MockResponse{
			StatusCode: status,
			Headers:    headers,
			Body:       []byte(winningMock.Response.Body),
			Delay:      delay,
		},
	}, nil
}

func evaluateRuleGroup(group cache.MatchingRuleGroup, req *normalize.ProxyRequest, parsedBody map[string]any, query url.Values) (bool, float64, []string) {
	if len(group.Conditions) == 0 && len(group.SubGroups) == 0 {
		return true, 0, nil
	}

	isOr := strings.ToUpper(group.LogicalOperator) == "OR"
	totalScore := 0.0
	anyMatched := false
	allMatched := true
	var matchedRules []string

	for _, cond := range group.Conditions {
		m, s, ruleDesc := evaluateCondition(cond, req, parsedBody, query)
		if m {
			anyMatched = true
			totalScore += s
			if ruleDesc != "" {
				matchedRules = append(matchedRules, ruleDesc)
			}
		} else {
			allMatched = false
			if !isOr && cond.Required {
				return false, 0, nil
			}
		}
	}

	for _, sub := range group.SubGroups {
		m, s, subRules := evaluateRuleGroup(sub, req, parsedBody, query)
		if m {
			anyMatched = true
			totalScore += s
			matchedRules = append(matchedRules, subRules...)
		} else {
			allMatched = false
		}
	}

	if isOr {
		if anyMatched {
			return true, totalScore, matchedRules
		}
		return false, 0, nil
	}
	if allMatched {
		return true, totalScore, matchedRules
	}
	return false, 0, nil
}

func evaluateCondition(cond cache.MatchingCondition, req *normalize.ProxyRequest, parsedBody map[string]any, query url.Values) (bool, float64, string) {
	var actualStr string
	var found bool

	switch strings.ToUpper(cond.Source) {
	case "HEADER":
		actualStr = req.Headers.Get(cond.Field)
		found = actualStr != ""
	case "QUERY_PARAM", "QUERY":
		if query != nil {
			actualStr = query.Get(cond.Field)
			found = actualStr != ""
		}
	case "METHOD":
		actualStr = req.Method
		found = true
	case "ENDPOINT", "PATH":
		actualStr = req.Path
		found = true
	case "BODY_JSONPATH", "BODY":
		if parsedBody != nil {
			val, exists := extractJSONField(parsedBody, cond.Field)
			if exists {
				found = true
				actualStr = fmt.Sprintf("%v", val)
			}
		}
	default:
		if parsedBody != nil {
			val, exists := extractJSONField(parsedBody, cond.Field)
			if exists {
				found = true
				actualStr = fmt.Sprintf("%v", val)
			}
		}
	}

	op := strings.ToUpper(cond.Operator)
	if op == "" {
		op = "EQUALS"
	}

	matched := false
	switch op {
	case "EQUALS":
		matched = strings.EqualFold(strings.TrimSpace(actualStr), strings.TrimSpace(cond.ExpectedValue))
	case "NOT_EQUALS":
		matched = !strings.EqualFold(strings.TrimSpace(actualStr), strings.TrimSpace(cond.ExpectedValue))
	case "CONTAINS":
		matched = strings.Contains(strings.ToLower(actualStr), strings.ToLower(cond.ExpectedValue))
	case "REGEX":
		re, err := regexp.Compile(cond.ExpectedValue)
		if err == nil {
			matched = re.MatchString(actualStr)
		}
	case "EXISTS":
		matched = found
	case "GREATER_THAN":
		actNum, err1 := strconv.ParseFloat(actualStr, 64)
		expNum, err2 := strconv.ParseFloat(cond.ExpectedValue, 64)
		matched = err1 == nil && err2 == nil && actNum > expNum
	case "LESS_THAN":
		actNum, err1 := strconv.ParseFloat(actualStr, 64)
		expNum, err2 := strconv.ParseFloat(cond.ExpectedValue, 64)
		matched = err1 == nil && err2 == nil && actNum < expNum
	default:
		matched = strings.EqualFold(strings.TrimSpace(actualStr), strings.TrimSpace(cond.ExpectedValue))
	}

	score := 0.0
	ruleDesc := ""
	if matched {
		score = cond.Weight
		if score <= 0 {
			score = 10.0
		}
		ruleDesc = fmt.Sprintf("%s %s %q", cond.Field, op, cond.ExpectedValue)
	}
	return matched, score, ruleDesc
}

func extractJSONField(data any, path string) (any, bool) {
	cleanPath := strings.TrimPrefix(path, "$.")
	cleanPath = strings.TrimPrefix(cleanPath, "$")
	cleanPath = strings.TrimPrefix(cleanPath, ".")
	parts := strings.Split(cleanPath, ".")

	current := data
	for _, part := range parts {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		m, ok := current.(map[string]any)
		if !ok {
			return nil, false
		}
		val, exists := m[part]
		if !exists {
			return nil, false
		}
		current = val
	}
	return current, true
}
