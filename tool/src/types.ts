export type MatcherType = 'EXACT' | 'TEMPLATE' | 'REGEX' | 'JSONPATH' | 'XPATH' | 'WILDCARD';

export type ActiveSection = 'scenarios' | 'mocks' | 'simulator' | 'monorepo' | 'observability';

export type StudioNavSection =
  | 'dashboard'
  | 'projects'
  | 'apis'
  | 'scenarios'
  | 'mocks'
  | 'match-inspector'
  | 'request-history'
  | 'users'
  | 'settings';

export type StudioUserRole = 'Owner' | 'Admin' | 'Member';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type StudioEntityStatus = 'Ativo' | 'Pausado' | 'Inativo' | 'Expirando' | 'Erro';

export type ScenarioEnvironment = 'Development' | 'Staging' | 'QA' | 'Sandbox';

export type ResolutionStrategy = 'AUTOMATIC_MATCHING' | 'DIRECT_MOCK_ID';

export interface StudioProject {
  id: string;
  name: string;
  description: string;
  status: 'Ativo' | 'Pausado' | 'Inativo' | 'Arquivado';
  tags: string[];
  scenariosCount?: number;
  apisCount?: number;
  mocksCount?: number;
  formattedUpdatedAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface StudioApiEndpointSummary {
  method: HttpMethod;
  path: string;
  avgLatencyMs: number;
  requestsCount: number;
  lastUsedLabel?: string;
}

export type ApiOnboardingStepState = 'PENDENTE' | 'EM_ANDAMENTO' | 'CONCLUIDO';

export interface StudioApiOnboarding {
  // Etapa 1: Host da API informado
  hostConfigured: boolean;

  // Etapa 2: Solicitação e liberação no Access Group da API de Mock
  accessGroupStatus: ApiOnboardingStepState;
  accessGroupProvider?:
    | 'FURY'
    | 'AWS_IAM'
    | 'GCP_IAM'
    | 'AZURE_ENTRA'
    | 'K8S_ISTIO'
    | 'CUSTOM_WEBHOOK';
  accessGroupRequestUrl?: string; // URL customizada: Fury link, PR Terraform AWS/GCP, GCP PAM URL, etc.
  accessGroupServiceIdentity?: string; // Ex: fury://apps/..., arn:aws:iam::..., sa-...@...iam.gserviceaccount.com

  // Etapa 3: PR de implementação do SDK (Lib de Mock)
  sdkPrStatus: ApiOnboardingStepState;
  sdkLanguage?:
    | 'Kotlin / Spring'
    | 'Java / Spring'
    | 'Go'
    | 'Node.js / TypeScript'
    | 'Python';
  sdkPrUrl?: string; // Ex: https://github.com/empresa/api-ecommerce/pull/482

  // Etapa 4: Versão Release publicada com SDK configurado
  releaseStatus: ApiOnboardingStepState;
  releaseVersion?: string; // Ex: v2.18.0
  releaseDeployUrl?: string; // Ex: URL da release / pipeline deploy
}

export interface StudioApiProxyStatus {
  lastTrafficAt?: string;
  totalRequestsCount?: number;
  lastHttpMethod?: string;
  lastEndpoint?: string;
  lastClientHost?: string;
  isRecent?: boolean;
}

export interface StudioApi {
  id: string;
  name: string;
  projectId: string;
  apiType?: 'Origem' | 'Destino';
  baseUrl: string;
  description: string;
  defaultTimeoutMs: number;
  status: 'Ativa' | 'Aguardando Tráfego' | 'Em Onboarding' | 'Pendente' | 'Inativa';
  proxyStatus?: StudioApiProxyStatus;
  onboarding?: StudioApiOnboarding;
  recentEndpoints: StudioApiEndpointSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface ApiHealthDiagnostic {
  apiId: string;
  apiName: string;
  baseUrl: string;
  host?: string;
  proxyTrafficOk?: boolean;
  totalRequestsCount?: number;
  lastTrafficAt?: string;
  lastEndpoint?: string;
  hostHealthOk: boolean;
  accessGroupReady: boolean;
  sdkConfigured: boolean;
  releaseHeartbeatOk: boolean;
  completedSteps: number;
  totalSteps: number;
  ready: boolean;
  status: StudioApi['status'];
  probeLatencyMs: number;
  lastCheckedAt: string;
  diagnosticMessage: string;
}

export interface ApiHealthMonitorResponse {
  checkedAt: string;
  mockApiHost: string;
  healthcheckEndpoint: string;
  accessGroupName: string;
  totalProbed: number;
  readyCount: number;
  onboardingCount: number;
  apis: StudioApi[];
  diagnostics: ApiHealthDiagnostic[];
}

export interface ScenarioIntegrationConfig {
  id: string;
  name: string;
  originApiId: string;
  targetApiId: string;
  method: HttpMethod;
  endpoint: string;
  mode: 'MOCKED' | 'REAL_PASSTHROUGH';
  resolutionStrategy: ResolutionStrategy;
  directMockId?: string;
  propagateScenarioId: boolean;
  avgLatencyMs: number;
}

export interface StudioScenario {
  id: string; // X-Scenario-Id
  name: string;
  description: string;
  projectId: string;
  environment: ScenarioEnvironment;
  status: StudioEntityStatus;
  tags: string[];
  integrationsCountOverride?: number;
  mocksCountOverride?: number;
  integrations: ScenarioIntegrationConfig[];
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export type MatchingConditionSource =
  | 'HEADER'
  | 'QUERY_PARAM'
  | 'PATH_PARAM'
  | 'BODY_JSONPATH'
  | 'METHOD'
  | 'ENDPOINT'
  | 'ORIGIN_API';

export type MatchingConditionOperator =
  | 'EQUALS'
  | 'NOT_EQUALS'
  | 'CONTAINS'
  | 'REGEX'
  | 'EXISTS'
  | 'GREATER_THAN'
  | 'LESS_THAN';

export interface MatchingCondition {
  id: string;
  source: MatchingConditionSource;
  field: string;
  operator: MatchingConditionOperator;
  expectedValue: string;
  weight: number;
  required: boolean;
}

export interface MatchingRuleGroup {
  id: string;
  name: string;
  logicalOperator: 'AND' | 'OR';
  conditions: MatchingCondition[];
  subGroups?: MatchingRuleGroup[];
}

export interface StudioMockDelay {
  type: 'NONE' | 'FIXED' | 'RANDOM';
  fixedMs?: number;
  minMs?: number;
  maxMs?: number;
}

export interface StudioMockResponse {
  status: number;
  bodyType: 'JSON' | 'TEXT' | 'BINARY' | 'EMPTY';
  headers: Array<{ key: string; value: string }>;
  delay: StudioMockDelay;
  body: string;
}

export interface StudioMock {
  id: string; // X-Mock-Id
  name: string;
  description: string;
  projectId: string;
  scenarioId: string;
  originApiId?: string; // Optional; empty means any origin
  targetApiId: string; // Mandatory
  method: HttpMethod;
  endpoint: string;
  tags: string[];
  status: StudioEntityStatus;
  ttlSeconds: number; // 0 = no expiration
  expiresAt?: string;
  priority: number;
  matchingGroups: MatchingRuleGroup[];
  response: StudioMockResponse;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface EvaluatedConditionDetail {
  conditionId: string;
  groupName: string;
  logicalOperator: 'AND' | 'OR';
  source: MatchingConditionSource;
  field: string;
  operator: MatchingConditionOperator;
  expectedValue: string;
  actualValue: string;
  matched: boolean;
  required: boolean;
  weight: number;
  earnedWeight: number;
}

export interface EvaluatedMockCandidate {
  mockId: string;
  mockName: string;
  httpStatus: number;
  eligible: boolean;
  matched: boolean;
  totalScore: number;
  maxPossibleScore: number;
  priority: number;
  selectionReason: string;
  rejectionReason?: string;
  evaluatedConditions: EvaluatedConditionDetail[];
  evaluatedGroupsSummary: Array<{
    groupId: string;
    groupName: string;
    logicalOperator: 'AND' | 'OR';
    passed: boolean;
    matchedCount: number;
    totalCount: number;
  }>;
}

export interface MatchInspectorEvaluationResult {
  evaluatedAt: string;
  evaluationTimeMs: number;
  scenarioId: string;
  scenarioName: string;
  integrationId: string;
  integrationName: string;
  originApiName: string;
  targetApiName: string;
  resolutionStrategy: ResolutionStrategy;
  directMockIdInput?: string;
  selectedMock: StudioMock | null;
  candidatesCount: number;
  candidates: EvaluatedMockCandidate[];
  directLookupDiagnostic?: {
    requestedMockId: string;
    found: boolean;
    belongsToScenario: boolean;
    status: string;
    explanation: string;
  };
}

export interface StudioRequestHistoryItem {
  id: string;
  traceId?: string;
  executionId?: string;
  stepOrder?: number;
  executionMode?: 'INBOUND_ENTRY' | 'MOCKED' | 'REAL_CALL';
  timestamp: string;
  formattedTimestamp?: string;
  projectId: string;
  scenarioId: string;
  integrationId: string;
  integrationShortLabel?: string;
  integrationFullLabel?: string;
  originApiId?: string;
  parentEndpoint?: string;
  host?: string;
  targetApiId: string;
  method: HttpMethod;
  endpoint: string;
  httpStatus: number;
  durationMs: number;
  responseSizeBytes: number;
  matchingResult: 'MATCHED' | 'DIRECT_ID' | 'REAL_CALL' | 'INBOUND_ENTRY' | 'NO_MATCH' | 'ERROR';
  resolutionStrategy: ResolutionStrategy;
  selectedMockId?: string;
  selectedMockName?: string;
  score?: number;
  requestHeaders: Record<string, string>;
  requestQuery: Record<string, string>;
  requestBody: string;
  responseHeaders: Record<string, string>;
  responseBody: string;
  diagnosticSummary: string;
  evaluatedRulesCount: number;
}

export interface StudioTraceSession {
  traceId: string;
  scenarioId?: string;
  projectId?: string;
  startedAt: string;
  durationMs: number;
  totalSteps: number;
  mockedCount: number;
  realCount: number;
  status: 'SUCCESS' | 'ERROR' | 'PARTIAL';
  steps: StudioRequestHistoryItem[];
}

export interface WorkspaceMember {
  id: string;
  name: string;
  email: string;
  role: StudioUserRole;
  status: 'Ativo' | 'Inativo' | 'Pendente';
  projectIds: string[];
  lastAccessAt: string;
  authMethod: 'SSO_GOOGLE' | 'SSO_GITHUB' | 'PASSWORD';
}

export interface WorkspaceInvitation {
  id: string;
  email: string;
  role: StudioUserRole;
  projectIds: string[];
  invitedBy: string;
  createdAt: string;
  expiresAt: string;
  status: 'Pendente' | 'Expirado';
}

export type AccessGroupProviderType =
  | 'FURY'
  | 'AWS_IAM'
  | 'GCP_IAM'
  | 'AZURE_ENTRA'
  | 'K8S_ISTIO'
  | 'CUSTOM_WEBHOOK';

export type AccessGroupRequestIntakeMode =
  | 'PLATFORM_API_WEBHOOK'
  | 'PROVIDER_NATIVE_FLOW'
  | 'PORTAL_APPROVAL_QUEUE'
  | 'CHATOPS_SLACK_TEAMS';

export interface ApiAccessGroupRequestItem {
  id: string;
  apiName: string;
  serviceIdentifier: string; // Ex: fury_app_id, AWS Role ARN, GCP Service Account, etc.
  projectName: string;
  environment: 'Desenvolvimento' | 'Homologação' | 'Produção';
  provider: AccessGroupProviderType;
  requestedBy: string;
  requesterTeam: string;
  justification: string;
  requestedAt: string;
  status: 'Pendente' | 'Aprovado' | 'Rejeitado';
  accessGroupTarget: string;
}

export type NoSqlEngineType =
  | 'MONGODB'
  | 'DYNAMODB'
  | 'FIRESTORE'
  | 'REDIS'
  | 'CASSANDRA'
  | 'FURY_NOSQL';

export type NoSqlAuthMode =
  | 'SCRAM_SHA_256'
  | 'CLOUD_IAM_ROLE'
  | 'FURY_SERVICE_TOKEN'
  | 'MTLS_CERTIFICATE'
  | 'VAULT_SECRET_REF';

export interface WorkspaceSettingsConfig {
  workspaceName: string;
  workspaceSlug: string;
  organizationDomain: string;
  defaultEnvironment: ScenarioEnvironment;
  defaultTtlSeconds: number;
  propagateScenarioHeaderByDefault: boolean;
  scenarioHeaderName: string;
  mockHeaderName: string;
  requireSsoForMembers: boolean;
  allowPasswordLogin: boolean;
  allowAccessRequests: boolean;
  sessionTimeoutHours: number;
  historyRetentionDays: number;
  maxPayloadLogKb: number;
  auditTrailEnabled: boolean;
  compactTables: boolean;

  // 1. Host da API de Mock & SDK Runtime
  mockApiHost?: string;
  mockApiHostDev?: string;
  mockApiHostStaging?: string;
  mockApiHostProd?: string;
  mockApiResolvePath?: string;
  mockApiHealthcheckPath?: string;
  mockLibTimeoutMs?: number;
  mockLibFallbackToRealOnTimeout?: boolean;

  // 2. Access Group da API de Mock & Fluxo de Solicitação (Fury / AWS / Cloud / etc.)
  accessGroupName?: string;
  accessGroupOwnerTeam?: string;
  accessGroupProvider?: AccessGroupProviderType;
  accessGroupScopes?: string;
  accessRequestIntakeMode?: AccessGroupRequestIntakeMode;
  accessRequestWebhookUrl?: string;
  accessRequestPortalUrl?: string;
  accessRequestNotificationChannel?: string;
  accessRequestAutoApproveNonProd?: boolean;
  accessRequestRequiredMetadata?: string[];
  accessGroupRequests?: ApiAccessGroupRequestItem[];

  // 3. Configuração do Banco de Dados NoSQL da API de Mock
  nosqlEngine?: NoSqlEngineType;
  nosqlConnectionUri?: string;
  nosqlRegion?: string;
  nosqlDatabaseName?: string;
  nosqlAuthMode?: NoSqlAuthMode;
  nosqlPrincipalOrUser?: string;
  nosqlSecretReference?: string;
  nosqlCollectionMocks?: string;
  nosqlCollectionScenarios?: string;
  nosqlCollectionHistory?: string;
  nosqlCollectionAccessControl?: string;
  nosqlReadConsistency?: 'EVENTUAL' | 'STRONG' | 'PRIMARY_PREFERRED';
  nosqlWriteConcern?: 'W1' | 'MAJORITY' | 'QUORUM';
  nosqlMaxPoolSize?: number;
  nosqlOperationTimeoutMs?: number;
  nosqlTtlIndexEnabled?: boolean;
  nosqlTlsRequired?: boolean;
}

// Legacy / SDK compatibility types
export type SdkLanguage = 'KOTLIN' | 'JAVA' | 'GO' | 'NODE' | 'PYTHON';

export type MonorepoFilterGroup =
  | 'ALL'
  | 'GO_API'
  | 'KOTLIN_SPRING'
  | 'JAVA_SPRING'
  | 'GO_SDK'
  | 'NODE_RESTIFY';

export interface RuleRow {
  key: string;
  matcher: MatcherType;
  value: string;
}

export interface KeyValueRow {
  key: string;
  value: string;
}

export interface MockFormMeta {
  id: string;
  name: string;
  scenarioId: string;
  integrationId: string;
  host: string;
  method: string;
  pathMatcher: MatcherType;
  pathValue: string;
  soapActionValue: string;
  status: number;
  responseBodyJson: string;
  delayMs: number;
  priority: number;
  retention: 'TTL' | 'PERMANENT';
  ttlSeconds: number;
}

export interface ScenarioFormState {
  id: string;
  name: string;
  description: string;
  defaultTtl: number;
}

export type ScenarioBindingsDraft = Record<
  string,
  { resolutionMode: 'EXPLICIT' | 'MATCH'; mockId: string }
>;

export interface FieldMatcher {
  matcher: MatcherType;
  value: string;
}

export interface RequestMatcher {
  host: string;
  method: string;
  path?: FieldMatcher;
  query?: Record<string, FieldMatcher>;
  headers?: Record<string, FieldMatcher>;
  bodyFields?: Record<string, FieldMatcher>;
  soapAction?: FieldMatcher;
  xpath?: Record<string, FieldMatcher>;
}

export interface DelayDefinition {
  type: 'FIXED' | 'RANDOM';
  value?: number;
  min?: number;
  max?: number;
  unit: 'MILLISECONDS';
}

export interface FaultDefinition {
  type: 'NONE' | 'TIMEOUT' | 'CONNECTION_RESET' | 'SOAP_FAULT' | 'HTTP_503';
  message?: string;
}

export interface ResponseDefinition {
  status: number;
  headers: Record<string, string>;
  body?: unknown;
  delay?: DelayDefinition;
  fault?: FaultDefinition;
}

export interface MockDefinition {
  id: string;
  name: string;
  scenarioId?: string;
  integrationId?: string;
  request: RequestMatcher;
  response: ResponseDefinition;
  priority: number;
  retention: 'TTL' | 'PERMANENT';
  ttlSeconds: number;
  fingerprint: string;
  createdAt: string;
  expiresAt?: string;
}

export interface ScenarioMockBinding {
  scenarioId: string;
  integrationId: string;
  resolutionMode: 'EXPLICIT' | 'MATCH';
  mockId?: string;
}

export interface Scenario {
  id: string;
  name: string;
  description: string;
  status: 'DRAFT' | 'ACTIVE' | 'PUBLISHED' | 'ARCHIVED';
  version: number;
  immutable: boolean;
  defaultTtl: number;
  bindings: Record<string, ScenarioMockBinding>;
  mocks: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Integration {
  id: string;
  name: string;
  protocol: 'HTTP' | 'HTTPS' | 'SOAP_1_1' | 'SOAP_1_2' | 'SOAP';
  host: string;
  method: string;
  path: string;
}

export interface CandidateEvaluation {
  mockId: string;
  mockName: string;
  matched: boolean;
  expired: boolean;
  score: number;
  priority: number;
  matchedCriteria: Record<string, string>;
  failedCriteria?: Record<string, string>;
}

export interface InterpolatedVariable {
  expression: string;
  source:
    | 'JSONPATH'
    | 'HANDLEBARS_BODY'
    | 'HANDLEBARS_QUERY'
    | 'HANDLEBARS_HEADER'
    | 'HANDLEBARS_REQUEST'
    | 'SYSTEM';
  resolvedValue: string;
}

export interface ResolutionLog {
  id: string;
  timestamp: string;
  scenarioId?: string;
  scenarioVersion?: number;
  integrationId?: string;
  request: {
    host: string;
    method: string;
    path: string;
    headers?: Record<string, string>;
    query?: Record<string, string>;
    body?: Record<string, unknown>;
    soapAction?: string;
  };
  matched: boolean;
  mockExpired?: boolean;
  selectedMockId?: string;
  resolutionMode: 'EXPLICIT' | 'MATCH' | 'GLOBAL' | 'REAL_FALLBACK' | 'ERROR_MOCK_ONLY';
  score: number;
  priority: number;
  engine: 'DirectResponseEngine' | 'WireMockAdapter' | 'RealExternalAPI';
  latencyMs: number;
  appliedDelayMs: number;
  fingerprint: string;
  propagatedScenarioHeader?: string;
  candidates: CandidateEvaluation[];
  response?: ResponseDefinition;
  rawTemplateBody?: unknown;
  interpolatedVariables?: InterpolatedVariable[];
}

export interface MonorepoFileMeta {
  path: string;
  language: string;
  size: number;
}

export interface FlowStepResult {
  stepOrder: number;
  integrationId: string;
  serviceName: string;
  realUrl: string;
  host: string;
  method: string;
  path: string;
  outcome: 'MOCK_RESOLVED' | 'REAL_API' | 'ERROR_MOCK_ONLY';
  propagatedHeader: string;
  overriddenDownstreamHeader?: string;
  resolution: ResolutionLog | null;
  finalStatus: number;
  finalBody: unknown;
}

export type SsoProviderId = 'google' | 'azure_ad' | 'okta' | 'github' | 'custom_oidc';

export type UserRole = 'PLATFORM_ADMIN' | 'SCENARIO_ARCHITECT' | 'QA_ENGINEER' | 'VIEWER';

export interface SsoProviderConfig {
  id: SsoProviderId;
  name: string;
  protocol: 'OIDC' | 'SAML_2_0' | 'OAUTH2';
  issuerUrl: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  clientId: string;
  scopes: string[];
  enabled: boolean;
  configuredViaEnv: boolean;
  domainHint?: string;
}

export interface SsoUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  provider: SsoProviderId;
  providerName: string;
  protocol: 'OIDC' | 'SAML_2_0' | 'OAUTH2';
  role: UserRole;
  studioRole?: StudioUserRole;
  groups: string[];
  tenantId: string;
  sessionId: string;
  accessToken: string;
  issuedAt: string;
  expiresAt: string;
  idTokenClaims: Record<string, string | number | boolean | string[]>;
}
