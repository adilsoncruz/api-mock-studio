package resolver

import (
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/org/scenario-mock-platform/api/internal/domain"
)

// SpecificityWeights defines the configurable weights for dynamic matching.
// Host and Method NEVER participate in the score (they are mandatory deterministic filters).
type SpecificityWeights struct {
	PathExact    int
	PathTemplate int
	QueryParam   int
	Header       int
	BodyField    int
	JSONPath     int
	Regex        int
	Wildcard     int
	SOAPAction   int
	XPath        int
}

func DefaultWeights() SpecificityWeights {
	return SpecificityWeights{
		PathExact:    30,
		PathTemplate: 20,
		QueryParam:   10,
		Header:       10,
		BodyField:    20,
		JSONPath:     20,
		Regex:        5,
		Wildcard:     2,
		SOAPAction:   30,
		XPath:        20,
	}
}

type ResolverService struct {
	weights SpecificityWeights
}

func NewResolverService(weights SpecificityWeights) *ResolverService {
	return &ResolverService{weights: weights}
}

// Resolve executes the 3-tier resolution order:
// 1. Explicit Mock Resolution (Scenario -> Integration -> MockID or explicitMockId)
// 2. Scenario Dynamic Matching (Host + Method filter -> Matcher -> Score DESC -> Priority DESC -> MockID ASC)
// 3. Global Dynamic Matching (when no Scenario is active)
func (r *ResolverService) Resolve(
	req domain.ResolveRequest,
	scenario *domain.Scenario,
	allMocks []domain.MockDefinition,
	now time.Time,
) domain.ResolutionResult {
	start := time.Now()
	fingerprint := req.Request.ComputeFingerprint(req.ScenarioID)

	result := domain.ResolutionResult{
		Matched:        false,
		ScenarioID:     req.ScenarioID,
		IntegrationID:  req.IntegrationID,
		ResolutionMode: domain.ResolutionModeNone,
		Engine:         "DirectResponseEngine",
		Fingerprint:    fingerprint,
		Candidates:     []domain.CandidateEvaluation{},
	}

	if scenario != nil {
		result.ScenarioVersion = scenario.Version
	}

	// Step 1: Check Explicit Mock Resolution
	explicitID := req.ExplicitMockID
	if explicitID == "" && scenario != nil && req.IntegrationID != "" {
		if binding, exists := scenario.Bindings[req.IntegrationID]; exists {
			if binding.ResolutionMode == domain.ResolutionModeExplicit && binding.MockID != "" {
				explicitID = binding.MockID
			}
		}
	}

	if explicitID != "" {
		for _, m := range allMocks {
			if m.ID == explicitID {
				if m.IsExpired(now) {
					result.MockExpired = true
					result.Candidates = append(result.Candidates, domain.CandidateEvaluation{
						MockID:   m.ID,
						MockName: m.Name,
						Matched:  false,
						Expired:  true,
						Priority: m.Priority,
					})
					result.LatencyMs = time.Since(start).Milliseconds()
					return result
				}
				respCopy := m.Response
				result.Matched = true
				result.SelectedMockID = m.ID
				result.ResolutionMode = domain.ResolutionModeExplicit
				result.Score = 100 // Explicit deterministic resolution
				result.Priority = m.Priority
				result.Response = &respCopy
				result.Candidates = append(result.Candidates, domain.CandidateEvaluation{
					MockID:          m.ID,
					MockName:        m.Name,
					Matched:         true,
					Score:           100,
					Priority:        m.Priority,
					MatchedCriteria: map[string]string{"explicitBinding": m.ID},
				})
				result.LatencyMs = time.Since(start).Milliseconds()
				return result
			}
		}
	}

	// Step 2: Deterministic Filter (Host + Method + Scenario scope)
	reqHost := strings.ToLower(strings.TrimSpace(req.Request.Host))
	reqMethod := strings.ToUpper(strings.TrimSpace(req.Request.Method))

	var matchedEvaluations []domain.CandidateEvaluation
	mockByID := make(map[string]domain.MockDefinition)

	for _, m := range allMocks {
		// Filter by Scenario scope if Scenario is active
		if scenario != nil {
			inScenario := m.ScenarioID == scenario.ID
			for _, smID := range scenario.Mocks {
				if smID == m.ID {
					inScenario = true
					break
				}
			}
			if !inScenario {
				continue
			}
		}

		// Mandatory Deterministic Filter: Host == mock.Host AND Method == mock.Method
		if strings.ToLower(strings.TrimSpace(m.Request.Host)) != reqHost ||
			strings.ToUpper(strings.TrimSpace(m.Request.Method)) != reqMethod {
			continue
		}

		if m.IsExpired(now) {
			result.Candidates = append(result.Candidates, domain.CandidateEvaluation{
				MockID:   m.ID,
				MockName: m.Name,
				Matched:  false,
				Expired:  true,
				Priority: m.Priority,
			})
			continue
		}

		eval := r.evaluateCandidate(req.Request, m)
		result.Candidates = append(result.Candidates, eval)
		if eval.Matched {
			matchedEvaluations = append(matchedEvaluations, eval)
			mockByID[m.ID] = m
		}
	}

	if len(matchedEvaluations) == 0 {
		result.LatencyMs = time.Since(start).Milliseconds()
		return result
	}

	// Step 3: Sort by Specificity Score DESC -> Priority DESC -> MockID ASC
	domain.SortCandidates(matchedEvaluations)
	domain.SortCandidates(result.Candidates)

	winner := matchedEvaluations[0]
	winnerMock := mockByID[winner.MockID]
	respCopy := winnerMock.Response

	result.Matched = true
	result.SelectedMockID = winner.MockID
	if scenario != nil {
		result.ResolutionMode = domain.ResolutionModeMatch
	} else {
		result.ResolutionMode = domain.ResolutionModeGlobal
	}
	result.Score = winner.Score
	result.Priority = winner.Priority
	result.Response = &respCopy
	result.LatencyMs = time.Since(start).Milliseconds()

	return result
}

func (r *ResolverService) evaluateCandidate(call domain.InterceptedCall, mock domain.MockDefinition) domain.CandidateEvaluation {
	eval := domain.CandidateEvaluation{
		MockID:          mock.ID,
		MockName:        mock.Name,
		Matched:         true,
		Score:           0,
		Priority:        mock.Priority,
		MatchedCriteria: make(map[string]string),
	}

	// 1. Path matching
	if mock.Request.Path != nil {
		ok, weight, desc := r.matchField(call.Path, *mock.Request.Path, true)
		if !ok {
			eval.Matched = false
			return eval
		}
		eval.Score += weight
		eval.MatchedCriteria["path"] = desc
	}

	// 2. SOAPAction matching
	if mock.Request.SOAPAction != nil {
		ok, _, _ := r.matchField(call.SOAPAction, *mock.Request.SOAPAction, false)
		if !ok {
			eval.Matched = false
			return eval
		}
		eval.Score += r.weights.SOAPAction
		eval.MatchedCriteria["soapAction"] = fmt.Sprintf("+%d (%s)", r.weights.SOAPAction, mock.Request.SOAPAction.Value)
	}

	// 3. Query parameters
	for qKey, qMatcher := range mock.Request.Query {
		actualVal, exists := call.Query[qKey]
		if !exists {
			eval.Matched = false
			return eval
		}
		ok, _, _ := r.matchField(actualVal, qMatcher, false)
		if !ok {
			eval.Matched = false
			return eval
		}
		eval.Score += r.weights.QueryParam
		eval.MatchedCriteria["query."+qKey] = fmt.Sprintf("+%d", r.weights.QueryParam)
	}

	// 4. Headers (case-insensitive key lookup)
	for hKey, hMatcher := range mock.Request.Headers {
		actualVal, exists := findHeaderCaseInsensitive(call.Headers, hKey)
		if !exists {
			eval.Matched = false
			return eval
		}
		ok, _, _ := r.matchField(actualVal, hMatcher, false)
		if !ok {
			eval.Matched = false
			return eval
		}
		eval.Score += r.weights.Header
		eval.MatchedCriteria["header."+hKey] = fmt.Sprintf("+%d", r.weights.Header)
	}

	// 5. JSON Body / JSONPath fields
	for bKey, bMatcher := range mock.Request.BodyFields {
		actualVal, exists := extractBodyField(call.Body, bKey)
		if !exists {
			eval.Matched = false
			return eval
		}
		ok, _, _ := r.matchField(actualVal, bMatcher, false)
		if !ok {
			eval.Matched = false
			return eval
		}
		weight := r.weights.BodyField
		if bMatcher.Matcher == domain.MatcherJSONPath || strings.HasPrefix(bKey, "$.") {
			weight = r.weights.JSONPath
		}
		eval.Score += weight
		eval.MatchedCriteria["body."+bKey] = fmt.Sprintf("+%d", weight)
	}

	// 6. XML / XPath matching
	for xKey, xMatcher := range mock.Request.XPath {
		if !strings.Contains(call.RawXMLBody, xMatcher.Value) {
			eval.Matched = false
			return eval
		}
		eval.Score += r.weights.XPath
		eval.MatchedCriteria["xpath."+xKey] = fmt.Sprintf("+%d", r.weights.XPath)
	}

	return eval
}

func (r *ResolverService) matchField(actual string, matcher domain.FieldMatcher, isPath bool) (bool, int, string) {
	switch matcher.Matcher {
	case domain.MatcherExact:
		if actual == matcher.Value {
			w := r.weights.BodyField
			if isPath {
				w = r.weights.PathExact
			}
			return true, w, fmt.Sprintf("EXACT +%d", w)
		}
		return false, 0, ""

	case domain.MatcherTemplate:
		// e.g. /payments/{id}
		pattern := "^" + regexp.MustCompile(`\{[^/]+\}`).ReplaceAllString(regexp.QuoteMeta(matcher.Value), `[^/]+`) + "$"
		pattern = strings.ReplaceAll(pattern, `\{`, `{`)
		pattern = strings.ReplaceAll(pattern, `\}`, `}`)
		matched, err := regexp.MatchString(pattern, actual)
		if err == nil && matched {
			return true, r.weights.PathTemplate, fmt.Sprintf("TEMPLATE +%d", r.weights.PathTemplate)
		}
		return false, 0, ""

	case domain.MatcherRegex:
		matched, err := regexp.MatchString(matcher.Value, actual)
		if err == nil && matched {
			return true, r.weights.Regex, fmt.Sprintf("REGEX +%d", r.weights.Regex)
		}
		return false, 0, ""

	case domain.MatcherWildcard:
		if matcher.Value == "*" || strings.Contains(actual, strings.Trim(matcher.Value, "*")) {
			return true, r.weights.Wildcard, fmt.Sprintf("WILDCARD +%d", r.weights.Wildcard)
		}
		return false, 0, ""

	default:
		if actual == matcher.Value {
			w := r.weights.BodyField
			if isPath {
				w = r.weights.PathExact
			}
			return true, w, fmt.Sprintf("EXACT +%d", w)
		}
		return false, 0, ""
	}
}

func findHeaderCaseInsensitive(headers map[string]string, target string) (string, bool) {
	targetLower := strings.ToLower(target)
	for k, v := range headers {
		if strings.ToLower(k) == targetLower {
			return v, true
		}
	}
	return "", false
}

func extractBodyField(body map[string]any, key string) (string, bool) {
	if body == nil {
		return "", false
	}
	cleanKey := strings.TrimPrefix(key, "$.")
	parts := strings.Split(cleanKey, ".")
	var current any = body
	for _, p := range parts {
		m, ok := current.(map[string]any)
		if !ok {
			return "", false
		}
		val, exists := m[p]
		if !exists {
			return "", false
		}
		current = val
	}
	return fmt.Sprintf("%v", current), true
}
