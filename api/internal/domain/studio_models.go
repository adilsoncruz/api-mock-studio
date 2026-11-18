package domain

type StudioProject struct {
	BSONID      any      `bson:"_id,omitempty" json:"_id,omitempty"`
	ID          string   `bson:"id" json:"id"`
	Name        string   `bson:"name" json:"name"`
	Description string   `bson:"description" json:"description"`
	Status      string   `bson:"status" json:"status"`
	Tags        []string `bson:"tags" json:"tags"`
	CreatedAt   string   `bson:"createdAt" json:"createdAt"`
	UpdatedAt   string   `bson:"updatedAt" json:"updatedAt"`
	CreatedBy   string   `bson:"createdBy" json:"createdBy"`
}

type StudioApiEndpointSummary struct {
	Method        string  `bson:"method" json:"method"`
	Path          string  `bson:"path" json:"path"`
	AvgLatencyMs  float64 `bson:"avgLatencyMs" json:"avgLatencyMs"`
	RequestsCount int     `bson:"requestsCount" json:"requestsCount"`
}

type StudioApiOnboarding struct {
	HostConfigured             bool   `bson:"hostConfigured" json:"hostConfigured"`
	AccessGroupStatus          string `bson:"accessGroupStatus" json:"accessGroupStatus"`
	AccessGroupProvider        string `bson:"accessGroupProvider,omitempty" json:"accessGroupProvider,omitempty"`
	AccessGroupRequestUrl      string `bson:"accessGroupRequestUrl,omitempty" json:"accessGroupRequestUrl,omitempty"`
	AccessGroupServiceIdentity string `bson:"accessGroupServiceIdentity,omitempty" json:"accessGroupServiceIdentity,omitempty"`
	SdkPrStatus                string `bson:"sdkPrStatus" json:"sdkPrStatus"`
	SdkLanguage                string `bson:"sdkLanguage,omitempty" json:"sdkLanguage,omitempty"`
	SdkPrUrl                   string `bson:"sdkPrUrl,omitempty" json:"sdkPrUrl,omitempty"`
	ReleaseStatus              string `bson:"releaseStatus" json:"releaseStatus"`
	ReleaseVersion             string `bson:"releaseVersion,omitempty" json:"releaseVersion,omitempty"`
	ReleaseDeployUrl           string `bson:"releaseDeployUrl,omitempty" json:"releaseDeployUrl,omitempty"`
}

type StudioApiProxyStatus struct {
	LastTrafficAt      string `bson:"lastTrafficAt,omitempty" json:"lastTrafficAt,omitempty"`
	TotalRequestsCount int    `bson:"totalRequestsCount,omitempty" json:"totalRequestsCount,omitempty"`
	LastHttpMethod     string `bson:"lastHttpMethod,omitempty" json:"lastHttpMethod,omitempty"`
	LastEndpoint       string `bson:"lastEndpoint,omitempty" json:"lastEndpoint,omitempty"`
	LastClientHost     string `bson:"lastClientHost,omitempty" json:"lastClientHost,omitempty"`
	IsRecent           bool   `bson:"isRecent,omitempty" json:"isRecent,omitempty"`
}

type StudioApi struct {
	BSONID           any                        `bson:"_id,omitempty" json:"_id,omitempty"`
	ID               string                     `bson:"id" json:"id"`
	Name             string                     `bson:"name" json:"name"`
	ProjectId        string                     `bson:"projectId" json:"projectId"`
	ApiType          string                     `bson:"apiType,omitempty" json:"apiType,omitempty"`
	BaseUrl          string                     `bson:"baseUrl" json:"baseUrl"`
	Description      string                     `bson:"description" json:"description"`
	DefaultTimeoutMs int                        `bson:"defaultTimeoutMs" json:"defaultTimeoutMs"`
	Status           string                     `bson:"status" json:"status"`
	ProxyStatus      *StudioApiProxyStatus      `bson:"proxyStatus,omitempty" json:"proxyStatus,omitempty"`
	Onboarding       *StudioApiOnboarding       `bson:"onboarding,omitempty" json:"onboarding,omitempty"`
	RecentEndpoints  []StudioApiEndpointSummary `bson:"recentEndpoints" json:"recentEndpoints"`
	CreatedAt        string                     `bson:"createdAt" json:"createdAt"`
	UpdatedAt        string                     `bson:"updatedAt" json:"updatedAt"`
}

type ScenarioIntegrationConfig struct {
	ID                  string  `bson:"id" json:"id"`
	Name                string  `bson:"name" json:"name"`
	OriginApiId         string  `bson:"originApiId" json:"originApiId"`
	TargetApiId         string  `bson:"targetApiId" json:"targetApiId"`
	Method              string  `bson:"method" json:"method"`
	Endpoint            string  `bson:"endpoint" json:"endpoint"`
	Mode                string  `bson:"mode" json:"mode"`
	ResolutionStrategy  string  `bson:"resolutionStrategy" json:"resolutionStrategy"`
	DirectMockId        string  `bson:"directMockId,omitempty" json:"directMockId,omitempty"`
	PropagateScenarioId bool    `bson:"propagateScenarioId" json:"propagateScenarioId"`
	AvgLatencyMs        float64 `bson:"avgLatencyMs" json:"avgLatencyMs"`
}

type StudioScenario struct {
	BSONID       any                         `bson:"_id,omitempty" json:"_id,omitempty"`
	ID           string                      `bson:"id" json:"id"`
	Name         string                      `bson:"name" json:"name"`
	Description  string                      `bson:"description" json:"description"`
	ProjectId    string                      `bson:"projectId" json:"projectId"`
	Environment  string                      `bson:"environment" json:"environment"`
	Status       string                      `bson:"status" json:"status"`
	Tags         []string                    `bson:"tags" json:"tags"`
	Integrations []ScenarioIntegrationConfig `bson:"integrations" json:"integrations"`
	CreatedAt    string                      `bson:"createdAt" json:"createdAt"`
	UpdatedAt    string                      `bson:"updatedAt" json:"updatedAt"`
	CreatedBy    string                      `bson:"createdBy" json:"createdBy"`
}

type MatchingCondition struct {
	ID            string  `bson:"id" json:"id"`
	Source        string  `bson:"source" json:"source"`
	Field         string  `bson:"field" json:"field"`
	Operator      string  `bson:"operator" json:"operator"`
	ExpectedValue string  `bson:"expectedValue" json:"expectedValue"`
	Weight        float64 `bson:"weight" json:"weight"`
	Required      bool    `bson:"required" json:"required"`
}

type MatchingRuleGroup struct {
	ID              string              `bson:"id" json:"id"`
	Name            string              `bson:"name" json:"name"`
	LogicalOperator string              `bson:"logicalOperator" json:"logicalOperator"`
	Conditions      []MatchingCondition `bson:"conditions" json:"conditions"`
	SubGroups       []MatchingRuleGroup `bson:"subGroups,omitempty" json:"subGroups,omitempty"`
}

type StudioMockDelay struct {
	Type    string  `bson:"type" json:"type"`
	FixedMs float64 `bson:"fixedMs,omitempty" json:"fixedMs,omitempty"`
	MinMs   float64 `bson:"minMs,omitempty" json:"minMs,omitempty"`
	MaxMs   float64 `bson:"maxMs,omitempty" json:"maxMs,omitempty"`
}

type HeaderKeyValue struct {
	Key   string `bson:"key" json:"key"`
	Value string `bson:"value" json:"value"`
}

type StudioMockResponse struct {
	Status   int              `bson:"status" json:"status"`
	BodyType string           `bson:"bodyType" json:"bodyType"`
	Headers  []HeaderKeyValue `bson:"headers" json:"headers"`
	Delay    StudioMockDelay  `bson:"delay" json:"delay"`
	Body     string           `bson:"body" json:"body"`
}

type StudioMock struct {
	BSONID         any                  `bson:"_id,omitempty" json:"_id,omitempty"`
	ID             string               `bson:"id" json:"id"`
	Name           string               `bson:"name" json:"name"`
	Description    string               `bson:"description" json:"description"`
	ProjectId      string               `bson:"projectId" json:"projectId"`
	ScenarioId     string               `bson:"scenarioId" json:"scenarioId"`
	OriginApiId    string               `bson:"originApiId,omitempty" json:"originApiId,omitempty"`
	TargetApiId    string               `bson:"targetApiId" json:"targetApiId"`
	Method         string               `bson:"method" json:"method"`
	Endpoint       string               `bson:"endpoint" json:"endpoint"`
	Tags           []string             `bson:"tags" json:"tags"`
	Status         string               `bson:"status" json:"status"`
	TtlSeconds     int64                `bson:"ttlSeconds" json:"ttlSeconds"`
	ExpiresAt      string               `bson:"expiresAt,omitempty" json:"expiresAt,omitempty"`
	Priority       int                  `bson:"priority" json:"priority"`
	MatchingGroups []MatchingRuleGroup  `bson:"matchingGroups" json:"matchingGroups"`
	Response       StudioMockResponse   `bson:"response" json:"response"`
	CreatedAt      string               `bson:"createdAt" json:"createdAt"`
	UpdatedAt      string               `bson:"updatedAt" json:"updatedAt"`
	CreatedBy      string               `bson:"createdBy" json:"createdBy"`
}

type StudioRequestHistoryItem struct {
	BSONID                any               `bson:"_id,omitempty" json:"_id,omitempty"`
	ID                    string            `bson:"id" json:"id"`
	TraceId               string            `bson:"traceId,omitempty" json:"traceId,omitempty"`
	ExecutionId           string            `bson:"executionId,omitempty" json:"executionId,omitempty"`
	StepOrder             int               `bson:"stepOrder,omitempty" json:"stepOrder,omitempty"`
	ExecutionMode         string            `bson:"executionMode,omitempty" json:"executionMode,omitempty"`
	Timestamp             string            `bson:"timestamp" json:"timestamp"`
	FormattedTimestamp    string            `bson:"formattedTimestamp,omitempty" json:"formattedTimestamp,omitempty"`
	ProjectId             string            `bson:"projectId" json:"projectId"`
	ScenarioId            string            `bson:"scenarioId" json:"scenarioId"`
	IntegrationId         string            `bson:"integrationId" json:"integrationId"`
	IntegrationShortLabel string            `bson:"integrationShortLabel,omitempty" json:"integrationShortLabel,omitempty"`
	IntegrationFullLabel  string            `bson:"integrationFullLabel,omitempty" json:"integrationFullLabel,omitempty"`
	OriginApiId           string            `bson:"originApiId,omitempty" json:"originApiId,omitempty"`
	ParentEndpoint        string            `bson:"parentEndpoint,omitempty" json:"parentEndpoint,omitempty"`
	Host                  string            `bson:"host,omitempty" json:"host,omitempty"`
	Scheme                string            `bson:"scheme,omitempty" json:"scheme,omitempty"`
	Protocol              string            `bson:"protocol,omitempty" json:"protocol,omitempty"`
	TargetApiId           string            `bson:"targetApiId" json:"targetApiId"`
	Method                string            `bson:"method" json:"method"`
	Endpoint              string            `bson:"endpoint" json:"endpoint"`
	HttpStatus            int               `bson:"httpStatus" json:"httpStatus"`
	DurationMs            float64           `bson:"durationMs" json:"durationMs"`
	ResponseSizeBytes     int               `bson:"responseSizeBytes" json:"responseSizeBytes"`
	MatchingResult        string            `bson:"matchingResult" json:"matchingResult"`
	ResolutionStrategy    string            `bson:"resolutionStrategy" json:"resolutionStrategy"`
	SelectedMockId        string            `bson:"selectedMockId,omitempty" json:"selectedMockId,omitempty"`
	SelectedMockName      string            `bson:"selectedMockName,omitempty" json:"selectedMockName,omitempty"`
	Score                 float64           `bson:"score,omitempty" json:"score,omitempty"`
	RequestHeaders        map[string]string `bson:"requestHeaders" json:"requestHeaders"`
	RequestQuery          map[string]string `bson:"requestQuery" json:"requestQuery"`
	RequestBody           string            `bson:"requestBody" json:"requestBody"`
	ResponseHeaders       map[string]string `bson:"responseHeaders" json:"responseHeaders"`
	ResponseBody          string            `bson:"responseBody" json:"responseBody"`
	DiagnosticSummary     string            `bson:"diagnosticSummary" json:"diagnosticSummary"`
	EvaluatedRulesCount   int               `bson:"evaluatedRulesCount" json:"evaluatedRulesCount"`
}

type WorkspaceMember struct {
	BSONID       any      `bson:"_id,omitempty" json:"_id,omitempty"`
	ID           string   `bson:"id" json:"id"`
	Name         string   `bson:"name" json:"name"`
	Email        string   `bson:"email" json:"email"`
	Role         string   `bson:"role" json:"role"`
	Status       string   `bson:"status" json:"status"`
	ProjectIds   []string `bson:"projectIds" json:"projectIds"`
	LastAccessAt string   `bson:"lastAccessAt" json:"lastAccessAt"`
	AuthMethod   string   `bson:"authMethod" json:"authMethod"`
}

type WorkspaceInvitation struct {
	BSONID     any      `bson:"_id,omitempty" json:"_id,omitempty"`
	ID         string   `bson:"id" json:"id"`
	Email      string   `bson:"email" json:"email"`
	Role       string   `bson:"role" json:"role"`
	ProjectIds []string `bson:"projectIds" json:"projectIds"`
	InvitedBy  string   `bson:"invitedBy" json:"invitedBy"`
	CreatedAt  string   `bson:"createdAt" json:"createdAt"`
	ExpiresAt  string   `bson:"expiresAt" json:"expiresAt"`
	Status     string   `bson:"status" json:"status"`
}

type ApiAccessGroupRequestItem struct {
	ID                string `bson:"id" json:"id"`
	ApiName           string `bson:"apiName" json:"apiName"`
	ServiceIdentifier string `bson:"serviceIdentifier" json:"serviceIdentifier"`
	ProjectName       string `bson:"projectName" json:"projectName"`
	Environment       string `bson:"environment" json:"environment"`
	Provider          string `bson:"provider" json:"provider"`
	RequestedBy       string `bson:"requestedBy" json:"requestedBy"`
	RequesterTeam     string `bson:"requesterTeam" json:"requesterTeam"`
	Justification     string `bson:"justification" json:"justification"`
	RequestedAt       string `bson:"requestedAt" json:"requestedAt"`
	Status            string `bson:"status" json:"status"`
	AccessGroupTarget string `bson:"accessGroupTarget" json:"accessGroupTarget"`
}

type WorkspaceSettingsConfig struct {
	WorkspaceName                    string                      `bson:"workspaceName" json:"workspaceName"`
	WorkspaceSlug                    string                      `bson:"workspaceSlug" json:"workspaceSlug"`
	OrganizationDomain               string                      `bson:"organizationDomain" json:"organizationDomain"`
	DefaultEnvironment               string                      `bson:"defaultEnvironment" json:"defaultEnvironment"`
	DefaultTtlSeconds                int64                       `bson:"defaultTtlSeconds" json:"defaultTtlSeconds"`
	PropagateScenarioHeaderByDefault bool                        `bson:"propagateScenarioHeaderByDefault" json:"propagateScenarioHeaderByDefault"`
	ScenarioHeaderName               string                      `bson:"scenarioHeaderName" json:"scenarioHeaderName"`
	MockHeaderName                   string                      `bson:"mockHeaderName" json:"mockHeaderName"`
	RequireSsoForMembers             bool                        `bson:"requireSsoForMembers" json:"requireSsoForMembers"`
	AllowPasswordLogin               bool                        `bson:"allowPasswordLogin" json:"allowPasswordLogin"`
	AllowAccessRequests              bool                        `bson:"allowAccessRequests" json:"allowAccessRequests"`
	SessionTimeoutHours              int                         `bson:"sessionTimeoutHours" json:"sessionTimeoutHours"`
	HistoryRetentionDays             int                         `bson:"historyRetentionDays" json:"historyRetentionDays"`
	MaxPayloadLogKb                  int                         `bson:"maxPayloadLogKb" json:"maxPayloadLogKb"`
	AuditTrailEnabled                bool                        `bson:"auditTrailEnabled" json:"auditTrailEnabled"`
	CompactTables                    bool                        `bson:"compactTables" json:"compactTables"`
	MockApiHost                      string                      `bson:"mockApiHost" json:"mockApiHost"`
	MockApiHostDev                   string                      `bson:"mockApiHostDev" json:"mockApiHostDev"`
	MockApiHostStaging               string                      `bson:"mockApiHostStaging" json:"mockApiHostStaging"`
	MockApiHostProd                  string                      `bson:"mockApiHostProd" json:"mockApiHostProd"`
	MockApiResolvePath               string                      `bson:"mockApiResolvePath" json:"mockApiResolvePath"`
	MockApiHealthcheckPath           string                      `bson:"mockApiHealthcheckPath" json:"mockApiHealthcheckPath"`
	MockLibTimeoutMs                 int                         `bson:"mockLibTimeoutMs" json:"mockLibTimeoutMs"`
	MockLibFallbackToRealOnTimeout   bool                        `bson:"mockLibFallbackToRealOnTimeout" json:"mockLibFallbackToRealOnTimeout"`
	AccessGroupName                  string                      `bson:"accessGroupName" json:"accessGroupName"`
	AccessGroupOwnerTeam             string                      `bson:"accessGroupOwnerTeam" json:"accessGroupOwnerTeam"`
	AccessGroupProvider              string                      `bson:"accessGroupProvider" json:"accessGroupProvider"`
	AccessGroupScopes                string                      `bson:"accessGroupScopes" json:"accessGroupScopes"`
	AccessRequestIntakeMode          string                      `bson:"accessRequestIntakeMode" json:"accessRequestIntakeMode"`
	AccessRequestWebhookUrl          string                      `bson:"accessRequestWebhookUrl" json:"accessRequestWebhookUrl"`
	AccessRequestPortalUrl           string                      `bson:"accessRequestPortalUrl" json:"accessRequestPortalUrl"`
	AccessRequestNotificationChannel string                      `bson:"accessRequestNotificationChannel" json:"accessRequestNotificationChannel"`
	AccessRequestAutoApproveNonProd  bool                        `bson:"accessRequestAutoApproveNonProd" json:"accessRequestAutoApproveNonProd"`
	AccessRequestRequiredMetadata    []string                    `bson:"accessRequestRequiredMetadata" json:"accessRequestRequiredMetadata"`
	AccessGroupRequests              []ApiAccessGroupRequestItem `bson:"accessGroupRequests" json:"accessGroupRequests"`
	NosqlEngine                      string                      `bson:"nosqlEngine" json:"nosqlEngine"`
	NosqlConnectionUri               string                      `bson:"nosqlConnectionUri" json:"nosqlConnectionUri"`
	NosqlRegion                      string                      `bson:"nosqlRegion" json:"nosqlRegion"`
	NosqlDatabaseName                string                      `bson:"nosqlDatabaseName" json:"nosqlDatabaseName"`
	NosqlAuthMode                    string                      `bson:"nosqlAuthMode" json:"nosqlAuthMode"`
	NosqlPrincipalOrUser             string                      `bson:"nosqlPrincipalOrUser" json:"nosqlPrincipalOrUser"`
	NosqlSecretReference             string                      `bson:"nosqlSecretReference" json:"nosqlSecretReference"`
	NosqlCollectionMocks             string                      `bson:"nosqlCollectionMocks" json:"nosqlCollectionMocks"`
	NosqlCollectionScenarios         string                      `bson:"nosqlCollectionScenarios" json:"nosqlCollectionScenarios"`
	NosqlCollectionHistory           string                      `bson:"nosqlCollectionHistory" json:"nosqlCollectionHistory"`
	NosqlCollectionAccessControl     string                      `bson:"nosqlCollectionAccessControl" json:"nosqlCollectionAccessControl"`
	NosqlReadConsistency             string                      `bson:"nosqlReadConsistency" json:"nosqlReadConsistency"`
	NosqlWriteConcern                string                      `bson:"nosqlWriteConcern" json:"nosqlWriteConcern"`
	NosqlMaxPoolSize                 int                         `bson:"nosqlMaxPoolSize" json:"nosqlMaxPoolSize"`
	NosqlOperationTimeoutMs          int                         `bson:"nosqlOperationTimeoutMs" json:"nosqlOperationTimeoutMs"`
	NosqlTtlIndexEnabled             bool                        `bson:"nosqlTtlIndexEnabled" json:"nosqlTtlIndexEnabled"`
	NosqlTlsRequired                 bool                        `bson:"nosqlTlsRequired" json:"nosqlTlsRequired"`
}

type WorkspaceSettingsDocument struct {
	ID     string                  `bson:"_id" json:"id"`
	Config WorkspaceSettingsConfig `bson:"config" json:"config"`
}

type StudioBootstrapData struct {
	Projects       []StudioProject          `json:"projects"`
	Apis           []StudioApi              `json:"apis"`
	Scenarios      []StudioScenario         `json:"scenarios"`
	Mocks          []StudioMock             `json:"mocks"`
	RequestHistory []StudioRequestHistoryItem `json:"requestHistory"`
	Users          []WorkspaceMember        `json:"users"`
	Invitations    []WorkspaceInvitation    `json:"invitations"`
	Settings       WorkspaceSettingsConfig  `json:"settings"`
	CurrentUser    any                      `json:"currentUser,omitempty"`
}
