package domain

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"sort"
	"strings"
	"time"
)

type ScenarioStatus string

const (
	ScenarioStatusDraft     ScenarioStatus = "DRAFT"
	ScenarioStatusActive    ScenarioStatus = "ACTIVE"
	ScenarioStatusPublished ScenarioStatus = "PUBLISHED"
	ScenarioStatusArchived  ScenarioStatus = "ARCHIVED"
)

type ResolutionMode string

const (
	ResolutionModeExplicit ResolutionMode = "EXPLICIT"
	ResolutionModeMatch    ResolutionMode = "MATCH"
	ResolutionModeGlobal   ResolutionMode = "GLOBAL"
	ResolutionModeNone     ResolutionMode = "NONE"
)

type RetentionPolicy string

const (
	RetentionTTL       RetentionPolicy = "TTL"
	RetentionPermanent RetentionPolicy = "PERMANENT"
)

// Scenario represents the behavioral execution context.
// It is never part of the specificity score; it groups mocks and bindings.
type Scenario struct {
	ID          string                         `json:"id" dynamodbav:"id"`
	Name        string                         `json:"name" dynamodbav:"name"`
	Description string                         `json:"description" dynamodbav:"description"`
	Status      ScenarioStatus                 `json:"status" dynamodbav:"status"`
	Version     int                            `json:"version" dynamodbav:"version"`
	Immutable   bool                           `json:"immutable" dynamodbav:"immutable"`
	DefaultTTL  int64                          `json:"defaultTtl" dynamodbav:"defaultTtl"` // seconds
	Bindings    map[string]ScenarioMockBinding `json:"bindings" dynamodbav:"bindings"`     // key: integrationId
	Mocks       []string                       `json:"mocks" dynamodbav:"mocks"`           // candidate mockIds in this scenario
	CreatedAt   time.Time                      `json:"createdAt" dynamodbav:"createdAt"`
	UpdatedAt   time.Time                      `json:"updatedAt" dynamodbav:"updatedAt"`
}

// Integration represents a logical external dependency (e.g., "payment.create").
type Integration struct {
	ID       string `json:"id" dynamodbav:"id"`
	Name     string `json:"name" dynamodbav:"name"`
	Protocol string `json:"protocol" dynamodbav:"protocol"` // HTTP, HTTPS, SOAP_1_1, SOAP_1_2
	Host     string `json:"host" dynamodbav:"host"`
	Method   string `json:"method" dynamodbav:"method"`
	Path     string `json:"path" dynamodbav:"path"`
}

// ScenarioMockBinding links a Scenario + Integration to either an Explicit MockID or Dynamic Matching.
type ScenarioMockBinding struct {
	ScenarioID     string         `json:"scenarioId" dynamodbav:"scenarioId"`
	IntegrationID  string         `json:"integrationId" dynamodbav:"integrationId"`
	ResolutionMode ResolutionMode `json:"resolutionMode" dynamodbav:"resolutionMode"` // EXPLICIT or MATCH
	MockID         string         `json:"mockId,omitempty" dynamodbav:"mockId,omitempty"`
}

type MatcherType string

const (
	MatcherExact    MatcherType = "EXACT"
	MatcherTemplate MatcherType = "TEMPLATE"
	MatcherRegex    MatcherType = "REGEX"
	MatcherJSONPath MatcherType = "JSONPATH"
	MatcherXPath    MatcherType = "XPATH"
	MatcherWildcard MatcherType = "WILDCARD"
)

type FieldMatcher struct {
	Matcher MatcherType `json:"matcher" dynamodbav:"matcher"`
	Value   string      `json:"value" dynamodbav:"value"`
}

type RequestMatcher struct {
	Host       string                  `json:"host" dynamodbav:"host"`     // Mandatory deterministic filter
	Method     string                  `json:"method" dynamodbav:"method"` // Mandatory deterministic filter
	Path       *FieldMatcher           `json:"path,omitempty" dynamodbav:"path,omitempty"`
	Query      map[string]FieldMatcher `json:"query,omitempty" dynamodbav:"query,omitempty"`
	Headers    map[string]FieldMatcher `json:"headers,omitempty" dynamodbav:"headers,omitempty"`
	BodyFields map[string]FieldMatcher `json:"bodyFields,omitempty" dynamodbav:"bodyFields,omitempty"` // JSONPath or key->value
	SOAPAction *FieldMatcher           `json:"soapAction,omitempty" dynamodbav:"soapAction,omitempty"`
	XPath      map[string]FieldMatcher `json:"xpath,omitempty" dynamodbav:"xpath,omitempty"`
}

type DelayType string

const (
	DelayFixed  DelayType = "FIXED"
	DelayRandom DelayType = "RANDOM"
)

type DelayDefinition struct {
	Type  DelayType `json:"type" dynamodbav:"type"`
	Value int       `json:"value,omitempty" dynamodbav:"value,omitempty"` // ms for FIXED
	Min   int       `json:"min,omitempty" dynamodbav:"min,omitempty"`     // ms for RANDOM
	Max   int       `json:"max,omitempty" dynamodbav:"max,omitempty"`     // ms for RANDOM
	Unit  string    `json:"unit" dynamodbav:"unit"`                       // MILLISECONDS
}

type FaultType string

const (
	FaultNone            FaultType = "NONE"
	FaultTimeout         FaultType = "TIMEOUT"
	FaultConnectionReset FaultType = "CONNECTION_RESET"
	FaultSOAPFault       FaultType = "SOAP_FAULT"
	FaultHTTP503         FaultType = "HTTP_503"
)

type FaultDefinition struct {
	Type    FaultType `json:"type" dynamodbav:"type"`
	Message string    `json:"message,omitempty" dynamodbav:"message,omitempty"`
}

type ResponseDefinition struct {
	Status  int               `json:"status" dynamodbav:"status"`
	Headers map[string]string `json:"headers" dynamodbav:"headers"`
	Body    any               `json:"body,omitempty" dynamodbav:"body,omitempty"`
	Delay   *DelayDefinition  `json:"delay,omitempty" dynamodbav:"delay,omitempty"`
	Fault   *FaultDefinition  `json:"fault,omitempty" dynamodbav:"fault,omitempty"`
}

// MockDefinition is engine-agnostic and defines both matching criteria and behavioral response.
type MockDefinition struct {
	ID            string             `json:"id" dynamodbav:"id"`
	Name          string             `json:"name" dynamodbav:"name"`
	ScenarioID    string             `json:"scenarioId,omitempty" dynamodbav:"scenarioId,omitempty"`
	IntegrationID string             `json:"integrationId,omitempty" dynamodbav:"integrationId,omitempty"`
	Request       RequestMatcher     `json:"request" dynamodbav:"request"`
	Response      ResponseDefinition `json:"response" dynamodbav:"response"`
	Priority      int                `json:"priority" dynamodbav:"priority"`
	Retention     RetentionPolicy    `json:"retention" dynamodbav:"retention"`
	TTLSeconds    int64              `json:"ttlSeconds" dynamodbav:"ttlSeconds"`
	Fingerprint   string             `json:"fingerprint" dynamodbav:"fingerprint"`
	CreatedAt     time.Time          `json:"createdAt" dynamodbav:"createdAt"`
	ExpiresAt     *time.Time         `json:"expiresAt,omitempty" dynamodbav:"expiresAt,omitempty"`
}

// IsExpired performs logical expiration validation independent of physical DB TTL cleanup.
func (m *MockDefinition) IsExpired(now time.Time) bool {
	if m.Retention == RetentionPermanent || m.ExpiresAt == nil {
		return false
	}
	return !m.ExpiresAt.After(now)
}

// IncomingOutboundRequest represents the outbound call intercepted by a Client SDK.
type ResolveRequest struct {
	ScenarioID      string            `json:"scenarioId,omitempty"`
	ScenarioVersion int               `json:"scenarioVersion,omitempty"`
	IntegrationID   string            `json:"integrationId,omitempty"`
	ExplicitMockID  string            `json:"explicitMockId,omitempty"`
	Request         InterceptedCall   `json:"request"`
}

type InterceptedCall struct {
	Host       string            `json:"host"`
	Method     string            `json:"method"`
	Path       string            `json:"path"`
	Query      map[string]string `json:"query,omitempty"`
	Headers    map[string]string `json:"headers,omitempty"`
	Body       map[string]any    `json:"body,omitempty"`
	RawXMLBody string            `json:"rawXmlBody,omitempty"`
	SOAPAction string            `json:"soapAction,omitempty"`
}

// ComputeFingerprint generates a normalized SHA-256 fingerprint for exact matching.
func (c *InterceptedCall) ComputeFingerprint(scenarioID string) string {
	normQuery, _ := json.Marshal(c.Query)
	// Redact sensitive headers from fingerprint
	safeHeaders := make(map[string]string)
	for k, v := range c.Headers {
		lower := strings.ToLower(k)
		if lower == "authorization" || lower == "cookie" || lower == "x-api-key" {
			continue
		}
		safeHeaders[lower] = v
	}
	normHeaders, _ := json.Marshal(safeHeaders)
	normBody, _ := json.Marshal(c.Body)

	raw := fmt.Sprintf("%s|%s|%s|%s|%s|%s|%s",
		strings.TrimSpace(scenarioID),
		strings.ToLower(strings.TrimSpace(c.Host)),
		strings.ToUpper(strings.TrimSpace(c.Method)),
		strings.TrimSpace(c.Path),
		string(normQuery),
		string(normHeaders),
		string(normBody),
	)
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

type CandidateEvaluation struct {
	MockID          string            `json:"mockId"`
	MockName        string            `json:"mockName"`
	Matched         bool              `json:"matched"`
	Expired         bool              `json:"expired"`
	Score           int               `json:"score"`
	Priority        int               `json:"priority"`
	MatchedCriteria map[string]string `json:"matchedCriteria"`
}

type InterpolatedVariable struct {
	Expression    string `json:"expression"`
	Source        string `json:"source"`
	ResolvedValue string `json:"resolvedValue"`
}

type ResolutionResult struct {
	Matched               bool                   `json:"matched"`
	MockExpired           bool                   `json:"mockExpired,omitempty"`
	ScenarioID            string                 `json:"scenarioId,omitempty"`
	ScenarioVersion       int                    `json:"scenarioVersion,omitempty"`
	IntegrationID         string                 `json:"integrationId,omitempty"`
	SelectedMockID        string                 `json:"selectedMockId,omitempty"`
	ResolutionMode        ResolutionMode         `json:"resolutionMode"`
	Score                 int                    `json:"score"`
	Priority              int                    `json:"priority"`
	Engine                string                 `json:"engine"`
	LatencyMs             int64                  `json:"latencyMs"`
	Fingerprint           string                 `json:"fingerprint"`
	Candidates            []CandidateEvaluation  `json:"candidates"`
	Response              *ResponseDefinition    `json:"response,omitempty"`
	InterpolatedVariables []InterpolatedVariable `json:"interpolatedVariables,omitempty"`
}

// SortCandidates enforces:
// 1. Specificity Score DESC
// 2. Priority DESC
// 3. MockID ASC (Deterministic tie-breaker)
func SortCandidates(candidates []CandidateEvaluation) {
	sort.SliceStable(candidates, func(i, j int) bool {
		if candidates[i].Score != candidates[j].Score {
			return candidates[i].Score > candidates[j].Score
		}
		if candidates[i].Priority != candidates[j].Priority {
			return candidates[i].Priority > candidates[j].Priority
		}
		return candidates[i].MockID < candidates[j].MockID
	})
}
