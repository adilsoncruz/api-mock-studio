import { MongoClient, Db, Collection } from 'mongodb';
import type {
  StudioProject,
  StudioApi,
  StudioScenario,
  StudioMock,
  StudioRequestHistoryItem,
  WorkspaceMember,
  WorkspaceInvitation,
  WorkspaceSettingsConfig,
} from './src/types';

export const defaultWorkspaceSettings: WorkspaceSettingsConfig = {
  workspaceName: 'API Mock Studio Enterprise',
  workspaceSlug: 'api-mock-studio-prod',
  organizationDomain: 'empresa.com',
  defaultEnvironment: 'Staging',
  defaultTtlSeconds: 604800,
  propagateScenarioHeaderByDefault: true,
  scenarioHeaderName: 'X-Scenario-Id',
  mockHeaderName: 'X-Mock-Id',
  requireSsoForMembers: false,
  allowPasswordLogin: true,
  allowAccessRequests: true,
  sessionTimeoutHours: 8,
  historyRetentionDays: 30,
  maxPayloadLogKb: 256,
  auditTrailEnabled: true,
  compactTables: true,

  // 1. Host da API de Mock & SDK Runtime
  mockApiHost: 'https://api-mock-studio.internal.empresa.com',
  mockApiHostDev: 'https://dev.api-mock-studio.internal.empresa.com',
  mockApiHostStaging: 'https://stg.api-mock-studio.internal.empresa.com',
  mockApiHostProd: 'https://api-mock-studio.internal.empresa.com',
  mockApiResolvePath: '/mock/resolve',
  mockApiHealthcheckPath: '/health',
  mockLibTimeoutMs: 150,
  mockLibFallbackToRealOnTimeout: true,

  // 2. Access Group da API de Mock & Fluxo de Solicitação
  accessGroupName: 'ag-api-mock-studio-consumers',
  accessGroupOwnerTeam: 'infra-platform-engineering',
  accessGroupProvider: 'AWS_IAM',
  accessGroupScopes: 'mock:resolve, scenario:read, telemetry:write',
  accessRequestIntakeMode: 'PROVIDER_NATIVE_FLOW',
  accessRequestWebhookUrl: 'https://api-mock-studio.internal.empresa.com/api/v1/access-group/webhook',
  accessRequestPortalUrl: 'https://infra.internal.empresa.com/access-groups/ag-api-mock-studio-consumers',
  accessRequestNotificationChannel: '#infra-mock-studio-access',
  accessRequestAutoApproveNonProd: true,
  accessRequestRequiredMetadata: [
    'app_identifier',
    'project_name',
    'environment',
    'team_owner',
    'justification',
  ],
  accessGroupRequests: [],

  // 3. Configuração do Banco de Dados NoSQL da API de Mock
  nosqlEngine: 'MONGODB',
  nosqlConnectionUri: 'mongodb://localhost:27017',
  nosqlRegion: 'local',
  nosqlDatabaseName: 'scenario_mock_platform',
  nosqlAuthMode: 'SCRAM_SHA_256',
  nosqlPrincipalOrUser: '',
  nosqlSecretReference: '',
  nosqlCollectionMocks: 'mocks',
  nosqlCollectionScenarios: 'scenarios',
  nosqlCollectionHistory: 'request_history',
  nosqlCollectionAccessControl: 'workspace_members',
  nosqlReadConsistency: 'PRIMARY_PREFERRED',
  nosqlWriteConcern: 'MAJORITY',
  nosqlMaxPoolSize: 64,
  nosqlOperationTimeoutMs: 250,
  nosqlTtlIndexEnabled: true,
  nosqlTlsRequired: false,
};

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || 'scenario_mock_platform';

let client: MongoClient | null = null;
let db: Db | null = null;

export async function initMongo(): Promise<Db> {
  if (db) return db;
  console.log(`[MongoDB] Connecting to ${MONGODB_URI}/${MONGODB_DB_NAME}...`);
  client = new MongoClient(MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  });
  await client.connect();
  db = client.db(MONGODB_DB_NAME);

  // Initialize unique indexes
  await Promise.all([
    db.collection('projects').createIndex({ id: 1 }, { unique: true }),
    db.collection('apis').createIndex({ id: 1 }, { unique: true }),
    db.collection('scenarios').createIndex({ id: 1 }, { unique: true }),
    db.collection('mocks').createIndex({ id: 1 }, { unique: true }),
    db.collection('request_history').createIndex({ id: 1 }, { unique: true }),
    db.collection('request_history').createIndex({ timestamp: -1 }),
    db.collection('workspace_members').createIndex({ id: 1 }, { unique: true }),
    db.collection('workspace_invitations').createIndex({ id: 1 }, { unique: true }),
  ]);

  // Ensure default workspace settings exist in DB
  const existingSettings = await db.collection('workspace_settings').findOne({ _id: 'default' as any });
  if (!existingSettings) {
    await db.collection('workspace_settings').insertOne({ _id: 'default' as any, config: defaultWorkspaceSettings });
  }

  console.log(`[MongoDB] Connected successfully to ${MONGODB_URI}/${MONGODB_DB_NAME}`);
  return db;
}

export function getDb(): Db {
  if (!db) {
    throw new Error('[MongoDB] Database is not connected. Mandatory connection failed.');
  }
  return db;
}

export function getProjectsCol(): Collection<StudioProject> {
  return getDb().collection<StudioProject>('projects');
}

export function getApisCol(): Collection<StudioApi> {
  return getDb().collection<StudioApi>('apis');
}

export function getScenariosCol(): Collection<StudioScenario> {
  return getDb().collection<StudioScenario>('scenarios');
}

export function getMocksCol(): Collection<StudioMock> {
  return getDb().collection<StudioMock>('mocks');
}

export function getRequestHistoryCol(): Collection<StudioRequestHistoryItem> {
  return getDb().collection<StudioRequestHistoryItem>('request_history');
}

export function getWorkspaceMembersCol(): Collection<WorkspaceMember> {
  return getDb().collection<WorkspaceMember>('workspace_members');
}

export function getWorkspaceInvitationsCol(): Collection<WorkspaceInvitation> {
  return getDb().collection<WorkspaceInvitation>('workspace_invitations');
}

export function getWorkspaceSettingsCol(): Collection<{ _id: string; config: WorkspaceSettingsConfig }> {
  return getDb().collection<{ _id: string; config: WorkspaceSettingsConfig }>('workspace_settings');
}
