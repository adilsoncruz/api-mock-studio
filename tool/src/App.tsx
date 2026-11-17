import React, { useEffect, useState } from 'react';
import type {
  HttpMethod,
  MatchInspectorEvaluationResult,
  SsoProviderConfig,
  SsoProviderId,
  SsoUser,
  StudioApi,
  StudioMock,
  StudioNavSection,
  StudioProject,
  StudioRequestHistoryItem,
  StudioScenario,
  StudioUserRole,
  WorkspaceInvitation,
  WorkspaceMember,
  WorkspaceSettingsConfig,
} from './types';
import { StudioAppShell } from './components/templates/StudioAppShell';
import { StudioMockEditorModal } from './components/organisms/StudioMockEditorModal';
import { StudioCommandPalette } from './components/organisms/StudioCommandPalette';
import { SsoLoginModal } from './components/organisms/SsoLoginModal';
import { StudioLoginPage } from './pages/StudioLoginPage';
import { StudioDashboardPage } from './pages/StudioDashboardPage';
import { StudioProjectsPage } from './pages/StudioProjectsPage';
import { StudioApisPage } from './pages/StudioApisPage';
import { StudioScenariosPage } from './pages/StudioScenariosPage';
import { StudioMocksPage } from './pages/StudioMocksPage';
import { StudioMatchInspectorPage } from './pages/StudioMatchInspectorPage';
import { StudioRequestHistoryPage } from './pages/StudioRequestHistoryPage';
import { StudioUsersPage } from './pages/StudioUsersPage';
import { StudioSettingsPage } from './pages/StudioSettingsPage';
import { ErrorBoundary } from './components/atoms/ErrorBoundary';

const SSO_STORAGE_KEY = 'ams_sso_session_v2';

const DEFAULT_SETTINGS: WorkspaceSettingsConfig = {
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
  mockApiHost: 'https://api-mock-studio.internal.empresa.com',
  mockApiHostDev: 'https://dev.api-mock-studio.internal.empresa.com',
  mockApiHostStaging: 'https://stg.api-mock-studio.internal.empresa.com',
  mockApiHostProd: 'https://api-mock-studio.internal.empresa.com',
  mockApiResolvePath: '/mock/resolve',
  mockApiHealthcheckPath: '/health',
  mockLibTimeoutMs: 150,
  mockLibFallbackToRealOnTimeout: true,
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
  accessGroupRequests: [
    {
      id: 'ag_req_01',
      apiName: 'orders-orchestrator-api',
      serviceIdentifier: 'arn:aws:iam::491028374120:role/orders-orchestrator-api-stg',
      projectName: 'Pedidos',
      environment: 'Homologação',
      provider: 'AWS_IAM',
      requestedBy: 'Lucas Mendes',
      requesterTeam: 'Checkout & Orders',
      justification: 'Habilitar lib de mock para simular integrações de pagamento e antifraude em staging.',
      requestedAt: '31/10/2026 15:40',
      status: 'Pendente',
      accessGroupTarget: 'ag-api-mock-studio-consumers',
    },
    {
      id: 'ag_req_02',
      apiName: 'pix-settlement-worker',
      serviceIdentifier: 'arn:aws:iam::491028374120:role/pix-settlement-worker-stg',
      projectName: 'Pagamentos',
      environment: 'Homologação',
      provider: 'AWS_IAM',
      requestedBy: 'Marina Costa',
      requesterTeam: 'Core Payments',
      justification: 'Inclusão da IAM Role no Access Group da API de Mock para testes de liquidação PIX.',
      requestedAt: '31/10/2026 14:15',
      status: 'Pendente',
      accessGroupTarget: 'ag-api-mock-studio-consumers',
    },
    {
      id: 'ag_req_03',
      apiName: 'api-ecommerce-checkout',
      serviceIdentifier: 'arn:aws:iam::491028374120:role/api-ecommerce-checkout-stg',
      projectName: 'E-commerce',
      environment: 'Homologação',
      provider: 'AWS_IAM',
      requestedBy: 'Adilson Cruz',
      requesterTeam: 'Engenharia E-commerce',
      justification: 'Integração principal da lib de mock no fluxo de compra.',
      requestedAt: '30/10/2026 11:20',
      status: 'Aprovado',
      accessGroupTarget: 'ag-api-mock-studio-consumers',
    },
  ],
  nosqlEngine: 'MONGODB',
  nosqlConnectionUri: 'mongodb+srv://cluster-mock-studio.internal.empresa.net:27017',
  nosqlRegion: 'sa-east-1 (São Paulo)',
  nosqlDatabaseName: 'api_mock_studio_db',
  nosqlAuthMode: 'SCRAM_SHA_256',
  nosqlPrincipalOrUser: 'svc_api_mock_studio_rw',
  nosqlSecretReference: 'vault:secret/data/infra/api-mock-studio/nosql-credentials',
  nosqlCollectionMocks: 'mocks_registry',
  nosqlCollectionScenarios: 'scenarios_context',
  nosqlCollectionHistory: 'request_executions_log',
  nosqlCollectionAccessControl: 'access_group_consumers',
  nosqlReadConsistency: 'PRIMARY_PREFERRED',
  nosqlWriteConcern: 'MAJORITY',
  nosqlMaxPoolSize: 64,
  nosqlOperationTimeoutMs: 250,
  nosqlTtlIndexEnabled: true,
  nosqlTlsRequired: true,
};

export function App() {
  const [activeSection, setActiveSection] = useState<StudioNavSection>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('ALL');
  const [selectedScenarioId, setSelectedScenarioId] = useState<string | null>(null);
  const [focusedProjectId, setFocusedProjectId] = useState<string | null>(null);
  const [focusedApiId, setFocusedApiId] = useState<string | null>(null);
  const [showCommandPalette, setShowCommandPalette] = useState(false);

  // Match Inspector pre-selected context
  const [inspectorScenarioId, setInspectorScenarioId] = useState<string | undefined>(
    undefined
  );
  const [inspectorIntegrationId, setInspectorIntegrationId] = useState<
    string | undefined
  >(undefined);

  // Auth & RBAC state — Transparent Header/SSO Auth with persistent session
  const [currentUser, setCurrentUser] = useState<SsoUser | null>(() => {
    try {
      const saved = localStorage.getItem(SSO_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore parse error
    }
    return null;
  });
  const [currentUserRole, setCurrentUserRole] = useState<StudioUserRole>(() => {
    try {
      const saved = localStorage.getItem(SSO_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.studioRole || parsed.role) {
          return (parsed.studioRole || parsed.role) as StudioUserRole;
        }
      }
    } catch {
      // ignore
    }
    return 'Owner';
  });
  const [isAuthResolving, setIsAuthResolving] = useState<boolean>(() => {
    try {
      return !localStorage.getItem(SSO_STORAGE_KEY);
    } catch {
      return true;
    }
  });
  const [userExplicitLoggedOut, setUserExplicitLoggedOut] = useState<boolean>(false);
  const [ssoProviders, setSsoProviders] = useState<SsoProviderConfig[]>([]);
  const [ssoCallbackUrl, setSsoCallbackUrl] = useState<string>(
    `${window.location.origin}/auth/callback`
  );
  const [showSsoModal, setShowSsoModal] = useState(false);

  // Studio Domain State
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [apis, setApis] = useState<StudioApi[]>([]);
  const [scenarios, setScenarios] = useState<StudioScenario[]>([]);
  const [mocks, setMocks] = useState<StudioMock[]>([]);
  const [requestHistory, setRequestHistory] = useState<StudioRequestHistoryItem[]>([]);
  const [users, setUsers] = useState<WorkspaceMember[]>([]);
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [settings, setSettings] = useState<WorkspaceSettingsConfig>(DEFAULT_SETTINGS);

  // Mock Editor Modal State (Strictly 3 tabs: General, Matching, Response)
  const [showMockEditor, setShowMockEditor] = useState(false);
  const [editingMock, setEditingMock] = useState<StudioMock | null>(null);
  const [defaultMockScenarioId, setDefaultMockScenarioId] = useState<
    string | undefined
  >(undefined);

  const fetchBootstrapData = async () => {
    try {
      const [bootRes, provRes, sessionRes] = await Promise.all([
        fetch('/api/studio/bootstrap'),
        fetch('/api/auth/providers'),
        fetch('/api/auth/session'),
      ]);
      if (bootRes.ok) {
        const data = await bootRes.json();
        setProjects(data.projects || []);
        setApis(data.apis || []);
        setScenarios(data.scenarios || []);
        setMocks(data.mocks || []);
        setRequestHistory(data.requestHistory || []);
        setUsers(data.users || []);
        setInvitations(data.invitations || []);
        if (data.settings) setSettings(data.settings);

        if (data.currentUser && !userExplicitLoggedOut) {
          setCurrentUser((prev) => {
            if (prev) return prev;
            try {
              localStorage.setItem(SSO_STORAGE_KEY, JSON.stringify(data.currentUser));
            } catch {
              // ignore
            }
            return data.currentUser;
          });
        }
      }
      if (sessionRes.ok && !userExplicitLoggedOut) {
        const sessionData = await sessionRes.json();
        if (sessionData.authenticated && sessionData.user) {
          setCurrentUser((prev) => {
            if (prev) return prev;
            try {
              localStorage.setItem(SSO_STORAGE_KEY, JSON.stringify(sessionData.user));
            } catch {
              // ignore
            }
            return sessionData.user;
          });
        }
      }
      if (provRes.ok) {
        const provData = await provRes.json();
        setSsoProviders(provData.providers || []);
        if (provData.callbackUrl) setSsoCallbackUrl(provData.callbackUrl);
      }
    } catch {
      // ignore initial warm-up error
    } finally {
      setIsAuthResolving(false);
    }
  };

  useEffect(() => {
    fetchBootstrapData();
  }, []);

  // Global keyboard shortcut: Ctrl+K / Cmd+K to toggle Command Palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (currentUser) {
          setShowCommandPalette((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentUser]);

  const handleLoginSuccess = (user: SsoUser) => {
    setCurrentUser(user);
    setUserExplicitLoggedOut(false);
    try {
      localStorage.setItem(SSO_STORAGE_KEY, JSON.stringify(user));
    } catch {
      // ignore
    }
    setShowSsoModal(false);
  };

  const handleRoleChange = (newRole: StudioUserRole) => {
    setCurrentUserRole(newRole);
    if (currentUser) {
      const updated: SsoUser = {
        ...currentUser,
        studioRole: newRole,
      };
      setCurrentUser(updated);
      try {
        localStorage.setItem(SSO_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error
    }
    setCurrentUser(null);
    setUserExplicitLoggedOut(true);
    try {
      localStorage.removeItem(SSO_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const handleUpdateSsoProvider = async (
    id: SsoProviderId,
    updated: Partial<SsoProviderConfig>
  ) => {
    const res = await fetch(`/api/auth/providers/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    });
    if (res.ok) {
      const saved = (await res.json()) as SsoProviderConfig;
      setSsoProviders((prev) => prev.map((p) => (p.id === id ? saved : p)));
    }
  };

  // Projects handlers
  const handleSaveProject = async (
    projectPatch: Partial<StudioProject>,
    editingId?: string
  ) => {
    const url = editingId
      ? `/api/studio/projects/${encodeURIComponent(editingId)}`
      : '/api/studio/projects';
    const method = editingId ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(projectPatch),
    });
    if (res.ok) await fetchBootstrapData();
  };

  const handleDeleteProject = async (projectId: string) => {
    await fetch(`/api/studio/projects/${encodeURIComponent(projectId)}`, {
      method: 'DELETE',
    });
    await fetchBootstrapData();
  };

  // APIs handlers
  const handleSaveApi = async (
    apiPatch: Partial<StudioApi>,
    editingId?: string
  ) => {
    const url = editingId
      ? `/api/studio/apis/${encodeURIComponent(editingId)}`
      : '/api/studio/apis';
    const method = editingId ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(apiPatch),
    });
    if (res.ok) await fetchBootstrapData();
  };

  const handleDeleteApi = async (apiId: string) => {
    await fetch(`/api/studio/apis/${encodeURIComponent(apiId)}`, {
      method: 'DELETE',
    });
    await fetchBootstrapData();
  };

  // Scenarios handlers
  const handleSaveScenario = async (
    scenarioPatch: Partial<StudioScenario>,
    editingId?: string
  ) => {
    const url = editingId
      ? `/api/studio/scenarios/${encodeURIComponent(editingId)}`
      : '/api/studio/scenarios';
    const method = editingId ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(scenarioPatch),
    });
    if (res.ok) {
      const saved: StudioScenario = await res.json();
      await fetchBootstrapData();
      if (!editingId) setSelectedScenarioId(saved.id);
    }
  };

  const handleDuplicateScenario = async (scenarioId: string) => {
    const res = await fetch(
      `/api/studio/scenarios/${encodeURIComponent(scenarioId)}/duplicate`,
      { method: 'POST' }
    );
    if (res.ok) await fetchBootstrapData();
  };

  const handleDeleteScenario = async (scenarioId: string) => {
    await fetch(`/api/studio/scenarios/${encodeURIComponent(scenarioId)}`, {
      method: 'DELETE',
    });
    await fetchBootstrapData();
  };

  // Mocks handlers
  const handleSaveMock = async (
    mockPayload: Partial<StudioMock>,
    isEdit: boolean
  ) => {
    const url =
      isEdit && mockPayload.id
        ? `/api/studio/mocks/${encodeURIComponent(mockPayload.id)}`
        : '/api/studio/mocks';
    const method = isEdit ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mockPayload),
    });
    if (res.ok) await fetchBootstrapData();
  };

  const handleDuplicateMock = async (mockId: string) => {
    const res = await fetch(
      `/api/studio/mocks/${encodeURIComponent(mockId)}/duplicate`,
      { method: 'POST' }
    );
    if (res.ok) await fetchBootstrapData();
  };

  const handleDeleteMock = async (mockId: string) => {
    await fetch(`/api/studio/mocks/${encodeURIComponent(mockId)}`, {
      method: 'DELETE',
    });
    await fetchBootstrapData();
  };

  // Match Inspector evaluation handler
  const handleEvaluateMatchInspector = async (payload: {
    scenarioId: string;
    integrationId: string;
    method: HttpMethod;
    endpoint: string;
    headers: Record<string, string>;
    query: Record<string, string>;
    body: string;
    recordInHistory?: boolean;
  }): Promise<MatchInspectorEvaluationResult> => {
    const res = await fetch('/api/studio/match-inspector/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data: MatchInspectorEvaluationResult = await res.json();
    if (payload.recordInHistory) {
      const histRes = await fetch('/api/studio/request-history');
      if (histRes.ok) setRequestHistory(await histRes.json());
    }
    return data;
  };

  // Users & Invitations handlers
  const handleUpdateUser = async (
    userId: string,
    patch: Partial<WorkspaceMember>
  ) => {
    const res = await fetch(`/api/studio/users/${encodeURIComponent(userId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) await fetchBootstrapData();
  };

  const handleDeleteUser = async (userId: string) => {
    await fetch(`/api/studio/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
    await fetchBootstrapData();
  };

  const handleCreateInvitation = async (inv: Partial<WorkspaceInvitation>) => {
    const res = await fetch('/api/studio/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(inv),
    });
    if (res.ok) await fetchBootstrapData();
  };

  const handleDeleteInvitation = async (invId: string) => {
    await fetch(`/api/studio/invitations/${encodeURIComponent(invId)}`, {
      method: 'DELETE',
    });
    await fetchBootstrapData();
  };

  // Settings handler
  const handleSaveSettings = async (patch: Partial<WorkspaceSettingsConfig>) => {
    const res = await fetch('/api/studio/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      setSettings(await res.json());
    }
  };

  // If checking transparent session on first load, render minimal dark loader
  if (!currentUser && isAuthResolving) {
    return (
      <div className="min-h-screen bg-[#07090E] flex flex-col items-center justify-center text-slate-400">
        <div className="w-8 h-8 border-2 border-[#FF7A00] border-t-transparent rounded-full animate-spin mb-3" />
        <span className="text-xs font-mono text-slate-300">Resolvendo autenticação corporativa...</span>
      </div>
    );
  }

  // If explicitly logged out or no user found, show the Brand Board Login & Password Recovery Screen
  if (!currentUser) {
    return (
      <StudioLoginPage
        providers={ssoProviders}
        callbackUrl={ssoCallbackUrl}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  return (
    <StudioAppShell
      activeSection={activeSection}
      onSelectSection={(sec) => {
        if (sec !== 'scenarios') {
          setSelectedScenarioId(null);
        }
        setActiveSection(sec);
      }}
      currentUser={currentUser}
      currentUserRole={currentUserRole}
      onChangeUserRole={handleRoleChange}
      projects={projects}
      selectedProjectId={selectedProjectId}
      onSelectProjectId={setSelectedProjectId}
      counts={{
        projects: projects.length,
        apis: apis.length,
        scenarios: scenarios.length,
        mocks: mocks.length,
        history: requestHistory.length,
        users: users.length,
      }}
      onOpenNewMock={() => {
        setEditingMock(null);
        setDefaultMockScenarioId(selectedScenarioId || scenarios[0]?.id);
        setShowMockEditor(true);
      }}
      onOpenCommandPalette={() => setShowCommandPalette(true)}
      onOpenSsoModal={() => setShowSsoModal(true)}
      onLogout={handleLogout}
      modals={
        <>
          <StudioCommandPalette
            isOpen={showCommandPalette}
            onClose={() => setShowCommandPalette(false)}
            projects={projects}
            apis={apis}
            scenarios={scenarios}
            mocks={mocks}
            currentUserRole={currentUserRole}
            onJumpToProject={(projectId) => {
              setSelectedProjectId(projectId);
              setFocusedProjectId(projectId);
              setActiveSection('projects');
            }}
            onJumpToApi={(apiId, projectId) => {
              if (projectId) setSelectedProjectId(projectId);
              setFocusedApiId(apiId);
              setActiveSection('apis');
            }}
            onJumpToScenario={(scenarioId, projectId) => {
              if (projectId) setSelectedProjectId(projectId);
              setSelectedScenarioId(scenarioId);
              setActiveSection('scenarios');
            }}
            onJumpToMock={(mock) => {
              if (mock.projectId) setSelectedProjectId(mock.projectId);
              setSelectedScenarioId(mock.scenarioId);
              setActiveSection('scenarios');
              setEditingMock(mock);
              setShowMockEditor(true);
            }}
            onNavigateSection={(section) => {
              if (section !== 'scenarios') {
                setSelectedScenarioId(null);
              }
              setActiveSection(section);
            }}
          />

          {showMockEditor && (
            <StudioMockEditorModal
              initialMock={editingMock}
              scenarios={scenarios}
              apis={apis}
              defaultScenarioId={defaultMockScenarioId}
              onClose={() => setShowMockEditor(false)}
              onSave={handleSaveMock}
            />
          )}

          {showSsoModal && (
            <SsoLoginModal
              initialTab="claims"
              currentUser={currentUser}
              providers={ssoProviders}
              callbackUrl={ssoCallbackUrl}
              onClose={() => setShowSsoModal(false)}
              onLoginSuccess={handleLoginSuccess}
              onUpdateProvider={handleUpdateSsoProvider}
            />
          )}
        </>
      }
    >
      <ErrorBoundary key={activeSection}>
        {activeSection === 'dashboard' && (
        <StudioDashboardPage
          projects={projects}
          apis={apis}
          scenarios={scenarios}
          mocks={mocks}
          history={requestHistory}
          onRefresh={fetchBootstrapData}
          onNavigate={setActiveSection}
          onSelectScenario={(scId) => {
            setSelectedScenarioId(scId);
            setActiveSection('scenarios');
          }}
        />
      )}

      {activeSection === 'projects' && (
        <StudioProjectsPage
          projects={projects}
          apis={apis}
          scenarios={scenarios}
          mocks={mocks}
          initialSelectedProjectId={focusedProjectId}
          onSaveProject={handleSaveProject}
          onDeleteProject={handleDeleteProject}
          onSelectProjectContext={setSelectedProjectId}
          onNavigate={setActiveSection}
          onSelectScenario={(scId) => {
            setSelectedScenarioId(scId);
            setActiveSection('scenarios');
          }}
        />
      )}

      {activeSection === 'apis' && (
        <StudioApisPage
          apis={apis}
          projects={projects}
          scenarios={scenarios}
          selectedProjectId={selectedProjectId}
          initialSelectedApiId={focusedApiId}
          settings={settings}
          onSaveApi={handleSaveApi}
          onDeleteApi={handleDeleteApi}
          onApisSynchronized={setApis}
        />
      )}

      {activeSection === 'scenarios' && (
        <StudioScenariosPage
          scenarios={scenarios}
          projects={projects}
          apis={apis}
          mocks={mocks}
          history={requestHistory}
          selectedProjectId={selectedProjectId}
          selectedScenarioId={selectedScenarioId}
          onSelectScenarioId={setSelectedScenarioId}
          onSaveScenario={handleSaveScenario}
          onDuplicateScenario={handleDuplicateScenario}
          onDeleteScenario={handleDeleteScenario}
          onOpenNewMockForScenario={(scId) => {
            setEditingMock(null);
            setDefaultMockScenarioId(scId);
            setShowMockEditor(true);
          }}
          onEditMock={(m) => {
            setEditingMock(m);
            setShowMockEditor(true);
          }}
          onDuplicateMock={handleDuplicateMock}
          onDeleteMock={handleDeleteMock}
          onOpenMatchInspectorWithContext={(scId, integId) => {
            setInspectorScenarioId(scId);
            setInspectorIntegrationId(integId);
            setActiveSection('match-inspector');
          }}
          onRunScenarioTest={(payload) =>
            handleEvaluateMatchInspector({ ...payload, recordInHistory: true })
          }
        />
      )}

      {activeSection === 'mocks' && (
        <StudioMocksPage
          mocks={mocks}
          projects={projects}
          scenarios={scenarios}
          apis={apis}
          selectedProjectId={selectedProjectId}
          onOpenCreateMock={() => {
            setEditingMock(null);
            setDefaultMockScenarioId(scenarios[0]?.id);
            setShowMockEditor(true);
          }}
          onEditMock={(m) => {
            setEditingMock(m);
            setShowMockEditor(true);
          }}
          onDuplicateMock={handleDuplicateMock}
          onDeleteMock={handleDeleteMock}
          onTestMockInInspector={(m) => {
            setInspectorScenarioId(m.scenarioId);
            const sc = scenarios.find((s) => s.id === m.scenarioId);
            const matchingInteg = sc?.integrations.find(
              (i) => i.targetApiId === m.targetApiId
            );
            setInspectorIntegrationId(matchingInteg?.id);
            setActiveSection('match-inspector');
          }}
        />
      )}

      {activeSection === 'match-inspector' && (
        <StudioMatchInspectorPage
          scenarios={scenarios}
          apis={apis}
          initialScenarioId={inspectorScenarioId}
          initialIntegrationId={inspectorIntegrationId}
          onEvaluate={handleEvaluateMatchInspector}
        />
      )}

      {activeSection === 'request-history' && (
        <StudioRequestHistoryPage
          history={requestHistory}
          projects={projects}
          scenarios={scenarios}
          apis={apis}
          selectedProjectId={selectedProjectId}
          onRefresh={fetchBootstrapData}
          onInspectInMatchInspector={(scId, integId) => {
            setInspectorScenarioId(scId);
            setInspectorIntegrationId(integId);
            setActiveSection('match-inspector');
          }}
        />
      )}

      {activeSection === 'users' &&
        (currentUserRole === 'Owner' || currentUserRole === 'Admin') && (
          <StudioUsersPage
            users={users}
            invitations={invitations}
            projects={projects}
            currentUserRole={currentUserRole}
            onUpdateUser={handleUpdateUser}
            onDeleteUser={handleDeleteUser}
            onCreateInvitation={handleCreateInvitation}
            onDeleteInvitation={handleDeleteInvitation}
          />
        )}

      {activeSection === 'settings' &&
        (currentUserRole === 'Owner' || currentUserRole === 'Admin') && (
          <StudioSettingsPage
            settings={settings}
            ssoProviders={ssoProviders}
            currentUserRole={currentUserRole}
            onSaveSettings={handleSaveSettings}
            onOpenSsoConfigModal={() => setShowSsoModal(true)}
          />
        )}
      </ErrorBoundary>
    </StudioAppShell>
  );
}

export default App;
