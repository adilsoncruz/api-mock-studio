import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpDown,
  BarChart2,
  Box,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Edit3,
  ExternalLink,
  FileText,
  Filter,
  Folder,
  Globe,
  History,
  Home,
  Info,
  Layers,
  Link2,
  Maximize2,
  Minus,
  MonitorPlay,
  MoreHorizontal,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Shield,
  Sliders,
  Sparkles,
  Target,
  Trash2,
  Truck,
  User,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  HttpMethod,
  MatchInspectorEvaluationResult,
  StudioApi,
  StudioEntityStatus,
  StudioMock,
  StudioProject,
  StudioRequestHistoryItem,
  StudioScenario,
} from '../types';

interface StudioScenariosPageProps {
  scenarios: StudioScenario[];
  projects: StudioProject[];
  apis: StudioApi[];
  mocks: StudioMock[];
  history: StudioRequestHistoryItem[];
  selectedProjectId: string;
  selectedScenarioId: string | null;
  onSelectScenarioId: (scenarioId: string | null) => void;
  onSaveScenario: (scenario: Partial<StudioScenario>, editingId?: string) => Promise<void>;
  onDuplicateScenario: (scenarioId: string) => Promise<void>;
  onDeleteScenario: (scenarioId: string) => Promise<void>;
  onOpenNewMockForScenario: (scenarioId: string) => void;
  onEditMock: (mock: StudioMock) => void;
  onDuplicateMock: (mockId: string) => Promise<void>;
  onDeleteMock: (mockId: string) => Promise<void>;
  onOpenMatchInspectorWithContext: (scenarioId: string, integrationId?: string) => void;
  onRunScenarioTest: (payload: {
    scenarioId: string;
    integrationId: string;
    method: HttpMethod;
    endpoint: string;
    headers: Record<string, string>;
    query: Record<string, string>;
    body: string;
  }) => Promise<MatchInspectorEvaluationResult>;
}

type ScenarioDetailTab =
  | 'overview'
  | 'mocks'
  | 'integrations'
  | 'tests'
  | 'history'
  | 'settings';

interface ScenarioMockRow {
  id: string;
  name: string;
  subtitle: string;
  method: HttpMethod;
  endpoint: string;
  score: number;
  status: StudioEntityStatus;
  updatedAt: string;
}

const DEFAULT_SCENARIO_MOCK_ROWS: ScenarioMockRow[] = [
  {
    id: 'mock_01',
    name: 'mock_compra_aprovada',
    subtitle: 'Compra aprovada com retorno do pedido',
    method: 'POST',
    endpoint: '/v1/compras',
    score: 100,
    status: 'Ativo',
    updatedAt: '31/10/2026 14:20',
  },
  {
    id: 'mock_02',
    name: 'mock_compra_recusada',
    subtitle: 'Compra recusada (limite ou validação)',
    method: 'POST',
    endpoint: '/v1/compras',
    score: 100,
    status: 'Ativo',
    updatedAt: '31/10/2026 14:18',
  },
  {
    id: 'mock_03',
    name: 'mock_autorizacao_aprovada',
    subtitle: 'Autorização de pagamento aprovada',
    method: 'POST',
    endpoint: '/v1/pagamentos/autorizar',
    score: 90,
    status: 'Ativo',
    updatedAt: '31/10/2026 11:47',
  },
  {
    id: 'mock_04',
    name: 'mock_autorizacao_recusada',
    subtitle: 'Autorização de pagamento recusada',
    method: 'POST',
    endpoint: '/v1/pagamentos/autorizar',
    score: 90,
    status: 'Ativo',
    updatedAt: '31/10/2026 11:45',
  },
  {
    id: 'mock_05',
    name: 'mock_prazo_entrega',
    subtitle: 'Retorno do prazo de entrega',
    method: 'GET',
    endpoint: '/v1/entrega/prazo',
    score: 80,
    status: 'Ativo',
    updatedAt: '30/10/2026 18:32',
  },
  {
    id: 'mock_06',
    name: 'mock_identidade_aprovada',
    subtitle: 'Validação cadastral antifraude aprovada',
    method: 'POST',
    endpoint: '/auth/validar',
    score: 95,
    status: 'Ativo',
    updatedAt: '30/10/2026 17:15',
  },
  {
    id: 'mock_07',
    name: 'mock_estoque_disponivel',
    subtitle: 'Reserva de SKU confirmada no CD principal',
    method: 'GET',
    endpoint: '/produtos/prod-001',
    score: 85,
    status: 'Ativo',
    updatedAt: '29/10/2026 16:40',
  },
  {
    id: 'mock_08',
    name: 'mock_confirmacao_pedido',
    subtitle: 'Emissão de comprovante de pedido concluído',
    method: 'POST',
    endpoint: '/v1/pedidos/{id}/confirmar',
    score: 90,
    status: 'Ativo',
    updatedAt: '29/10/2026 15:10',
  },
];

const HISTORY_EXECUTIONS = [
  {
    id: '9f3a2e6d',
    method: 'POST' as HttpMethod,
    endpoint: '/pedidos',
    timestamp: '31/10/2026 16:24:31',
    duration: '1,248 s',
    success: true,
  },
  {
    id: '8c2b1a4e',
    method: 'POST' as HttpMethod,
    endpoint: '/pedidos',
    timestamp: '31/10/2026 16:18:07',
    duration: '1,201 s',
    success: true,
  },
  {
    id: '7d9e3f1b',
    method: 'POST' as HttpMethod,
    endpoint: '/pedidos',
    timestamp: '31/10/2026 16:10:53',
    duration: '1,276 s',
    success: true,
  },
  {
    id: '6a4c8d2f',
    method: 'POST' as HttpMethod,
    endpoint: '/pedidos',
    timestamp: '31/10/2026 15:57:02',
    duration: '520 ms',
    success: false,
  },
  {
    id: '5b1e9a3c',
    method: 'POST' as HttpMethod,
    endpoint: '/pedidos',
    timestamp: '31/10/2026 15:49:18',
    duration: '1,233 s',
    success: true,
  },
  {
    id: '4f7d2c8a',
    method: 'POST' as HttpMethod,
    endpoint: '/pedidos',
    timestamp: '31/10/2026 15:40:06',
    duration: '1,198 s',
    success: true,
  },
  {
    id: '3e6a1b9d',
    method: 'POST' as HttpMethod,
    endpoint: '/pedidos',
    timestamp: '31/10/2026 15:31:11',
    duration: '498 ms',
    success: false,
  },
  {
    id: '2c5f8e1a',
    method: 'POST' as HttpMethod,
    endpoint: '/pedidos',
    timestamp: '31/10/2026 15:20:47',
    duration: '1,267 s',
    success: true,
  },
];

export const StudioScenariosPage: React.FC<StudioScenariosPageProps> = ({
  scenarios,
  mocks,
  selectedScenarioId,
  onSelectScenarioId,
  onSaveScenario,
  onDuplicateScenario,
  onDeleteScenario,
  onOpenNewMockForScenario,
  onEditMock,
  onRunScenarioTest,
}) => {
  const [activeTab, setActiveTab] = useState<ScenarioDetailTab>('overview');
  const [scenarioMenuOpen, setScenarioMenuOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Overview & Mocks state
  const [mockSearch, setMockSearch] = useState('');
  const [mockPage, setMockPage] = useState(1);
  const [selectedMockIds, setSelectedMockIds] = useState<string[]>([]);
  const [overviewTags, setOverviewTags] = useState<string[]>([
    'compra',
    'sucesso',
    'pagamento',
    'e-commerce',
  ]);

  // Integrations tab state
  const [zoomLevel, setZoomLevel] = useState(100);
  const [endpointsExpanded, setEndpointsExpanded] = useState(true);

  // Tests tab state
  const [testEndpoint, setTestEndpoint] = useState('/pedidos');
  const [testHeaders, setTestHeaders] = useState<Array<{ key: string; value: string }>>([
    { key: 'X-Scenario-Id', value: 'cenario_compra_sucesso' },
    { key: 'Content-Type', value: 'application/json' },
  ]);
  const [testBodyJson, setTestBodyJson] = useState(
    `{\n  "clienteId": "cli-1001",\n  "produtos": [\n    {\n      "id": "prod-001",\n      "quantidade": 1\n    }\n  ],\n  "pagamento": {\n    "metodo": "cartao",\n    "token": "tok_123"\n  }\n}`
  );
  const [selectedTestStepIdx, setSelectedTestStepIdx] = useState(0);
  const [testBottomSubTab, setTestBottomSubTab] = useState<'details' | 'logs' | 'traces'>('details');
  const [testReqResTab, setTestReqResTab] = useState<'request' | 'response'>('request');
  const [testPayloadSubTab, setTestPayloadSubTab] = useState<'headers' | 'body' | 'responseJson'>('headers');
  const [runningTest, setRunningTest] = useState(false);
  const [testLayoutMode, setTestLayoutMode] = useState<'stacked' | 'split'>('stacked');

  // History tab state
  const [selectedExecId, setSelectedExecId] = useState('9f3a2e6d');
  const [historyPeriod, setHistoryPeriod] = useState('Últimas 24 horas');
  const [historyExecTab, setHistoryExecTab] = useState<'view' | 'integrations' | 'logs' | 'traces'>('view');
  const [historyInspectorTab, setHistoryInspectorTab] = useState<
    'request' | 'response' | 'headers' | 'body' | 'tracing'
  >('request');
  const [selectedHistoryIntegIdx, setSelectedHistoryIntegIdx] = useState(0);

  // Settings tab state
  const [settingsName, setSettingsName] = useState('cenario_compra_sucesso');
  const [settingsDescription, setSettingsDescription] = useState(
    'Fluxo completo de compra com retorno de aprovação.'
  );
  const [settingsStatus, setSettingsStatus] = useState<StudioEntityStatus>('Ativo');
  const [settingsTags, setSettingsTags] = useState<string[]>([
    'compra',
    'e-commerce',
    'sucesso',
  ]);
  const [propagationMode, setPropagationMode] = useState<'integration' | 'all' | 'none'>(
    'integration'
  );
  const [allowedEnvs, setAllowedEnvs] = useState<{
    dev: boolean;
    homolog: boolean;
    prod: boolean;
  }>({
    dev: true,
    homolog: true,
    prod: false,
  });
  const [validFrom, setValidFrom] = useState('31/10/2026 00:00');
  const [validUntil, setValidUntil] = useState('10/11/2026 23:59');
  const [visibilityMode, setVisibilityMode] = useState('Equipes específicas');
  const [accessPrincipals, setAccessPrincipals] = useState<
    Array<{ label: string; type: 'team' | 'user' }>
  >([
    { label: 'Engenharia', type: 'team' },
    { label: 'QA', type: 'team' },
    { label: 'Adilson Cruz', type: 'user' },
  ]);
  const [permissions, setPermissions] = useState({
    view: true,
    edit: true,
    runTests: true,
    manageMocks: false,
    manageIntegrations: false,
  });
  const [advancedFlags, setAdvancedFlags] = useState({
    recordHistory: true,
    enableTracing: false,
    failoverRealApi: false,
  });
  const [settingsSavedToast, setSettingsSavedToast] = useState(false);

  const currentScenario = useMemo(() => {
    if (selectedScenarioId) {
      const found = scenarios.find((s) => s.id === selectedScenarioId);
      if (found) return found;
    }
    return (
      scenarios.find((s) => s.name === 'cenario_compra_sucesso') ||
      scenarios[0] ||
      null
    );
  }, [scenarios, selectedScenarioId]);

  const scenarioDisplayName = currentScenario?.name || settingsName || 'cenario_compra_sucesso';
  const scenarioIdString = 'scn_8f3a2e9d-7b1c-4e8a-9c2d-5f4e7b1a0c9d';

  const handleCopyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const filteredMocks = useMemo(() => {
    return DEFAULT_SCENARIO_MOCK_ROWS.filter(
      (m) =>
        !mockSearch.trim() ||
        m.name.toLowerCase().includes(mockSearch.toLowerCase()) ||
        m.endpoint.toLowerCase().includes(mockSearch.toLowerCase()) ||
        m.subtitle.toLowerCase().includes(mockSearch.toLowerCase())
    );
  }, [mockSearch]);

  const visibleMocks = useMemo(() => {
    const start = (mockPage - 1) * 5;
    return filteredMocks.slice(start, start + 5);
  }, [filteredMocks, mockPage]);

  const handleTriggerScenarioTest = async () => {
    setRunningTest(true);
    try {
      if (currentScenario && currentScenario.integrations[0]) {
        await onRunScenarioTest({
          scenarioId: currentScenario.id,
          integrationId: currentScenario.integrations[0].id,
          method: 'POST',
          endpoint: testEndpoint,
          headers: Object.fromEntries(testHeaders.map((h) => [h.key, h.value])),
          query: {},
          body: testBodyJson,
        });
      }
    } finally {
      setTimeout(() => setRunningTest(false), 350);
    }
  };

  const handleSaveSettingsSubmit = async () => {
    if (currentScenario) {
      await onSaveScenario(
        {
          name: settingsName,
          description: settingsDescription,
          status: settingsStatus,
          tags: settingsTags,
        },
        currentScenario.id
      );
    }
    setSettingsSavedToast(true);
    setTimeout(() => setSettingsSavedToast(false), 2500);
  };

  const testExecutionSteps = [
    {
      method: 'POST' as HttpMethod,
      endpoint: '/pedidos',
      subtitle: 'API: Pedidos (entrada)',
      duration: '238 ms',
      status: 200,
    },
    {
      method: 'POST' as HttpMethod,
      endpoint: '/auth/validar',
      subtitle: 'API: Identidade (Mock)',
      duration: '214 ms',
      status: 200,
    },
    {
      method: 'GET' as HttpMethod,
      endpoint: '/produtos/prod-001',
      subtitle: 'API: Produtos (Mock)',
      duration: '187 ms',
      status: 200,
    },
    {
      method: 'POST' as HttpMethod,
      endpoint: '/pagamentos',
      subtitle: 'API: Pagamentos (Real)',
      duration: '422 ms',
      status: 200,
    },
    {
      method: 'GET' as HttpMethod,
      endpoint: '/entrega/prazo',
      subtitle: 'API: Entrega (Mock)',
      duration: '190 ms',
      status: 200,
    },
  ];

  const activeTestStep = testExecutionSteps[selectedTestStepIdx] || testExecutionSteps[0];
  const selectedExecution =
    HISTORY_EXECUTIONS.find((e) => e.id === selectedExecId) || HISTORY_EXECUTIONS[0];

  const renderMethodPill = (method: HttpMethod, size: 'sm' | 'md' = 'sm') => {
    const isPost = method === 'POST';
    const isGet = method === 'GET';
    const sizeClasses =
      size === 'md'
        ? 'px-3 py-1 text-xs font-bold rounded-[6px]'
        : 'px-2.5 py-0.5 text-[11px] font-bold rounded-[5px]';
    if (isPost) {
      return (
        <span
          className={`${sizeClasses} font-mono bg-[#3A200B] text-[#FF9429] border border-[#FF7A00]/50 inline-flex items-center justify-center`}
        >
          POST
        </span>
      );
    }
    if (isGet) {
      return (
        <span
          className={`${sizeClasses} font-mono bg-[#0E243F] text-[#38BDF8] border border-[#0284C7]/60 inline-flex items-center justify-center`}
        >
          GET
        </span>
      );
    }
    return (
      <span
        className={`${sizeClasses} font-mono bg-[#1E293B] text-[#E2E8F0] border border-[#475569] inline-flex items-center justify-center`}
      >
        {method}
      </span>
    );
  };

  return (
    <div className="space-y-3.5 text-[#E8EDF2]">
      {/* Top Breadcrumb Bar */}
      <div className="flex items-center justify-between text-xs text-[#94A0AE] px-1">
        <div className="flex items-center gap-2 flex-wrap">
          <Home className="w-3.5 h-3.5 text-[#94A0AE]" />
          <ChevronRight className="w-3.5 h-3.5 text-[#4B5563]" />
          <span className="hover:text-white cursor-pointer">Projetos</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#4B5563]" />
          <span className="hover:text-white cursor-pointer">E-commerce</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#4B5563]" />
          <div className="relative">
            <button
              type="button"
              onClick={() => setScenarioMenuOpen((v) => !v)}
              className="hover:text-white cursor-pointer inline-flex items-center gap-1"
            >
              <span>Cenários</span>
            </button>
            {scenarioMenuOpen && scenarios.length > 0 && (
              <div className="absolute left-0 mt-2 w-64 rounded-xl bg-[#11161F] border border-[#263142] shadow-2xl p-1.5 z-50">
                <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#94A0AE]">
                  Alternar Cenário
                </div>
                {scenarios.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      onSelectScenarioId(sc.id);
                      setSettingsName(sc.name);
                      setSettingsDescription(sc.description);
                      setScenarioMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-mono flex items-center justify-between cursor-pointer ${
                      currentScenario?.id === sc.id
                        ? 'bg-[#FF7A00]/15 text-[#FF9F3D] font-semibold'
                        : 'text-[#C9D1D9] hover:bg-[#1A2230]'
                    }`}
                  >
                    <span className="truncate">{sc.name}</span>
                    <span className="text-[10px] text-[#22C55E]">{sc.status}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-[#4B5563]" />
          <span className="font-semibold text-white">{scenarioDisplayName}</span>
        </div>

        {settingsSavedToast && (
          <div className="px-3 py-1 rounded-full bg-[#0D2818] border border-[#22C55E]/40 text-[#22C55E] text-xs font-medium flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Configurações do cenário atualizadas</span>
          </div>
        )}
      </div>

      {/* Main Scenario Header Card + Tabs Strip */}
      <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] px-5 pt-4 pb-0 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3.5">
          {/* Left Icon, Title, Status Dropdown, Subtitle */}
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FF7A00]/10 border border-[#FF7A00]/30 flex items-center justify-center text-[#FF7A00] shrink-0 mt-0.5">
              <Layers className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-[20px] font-bold tracking-tight text-white leading-tight">
                  Cenário: {scenarioDisplayName}
                </h1>
                <button
                  type="button"
                  onClick={() =>
                    setSettingsStatus((s) => (s === 'Ativo' ? 'Inativo' : 'Ativo'))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B2419] border border-[#22C55E]/50 text-[#22C55E] text-xs font-semibold cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
                  <span>{settingsStatus}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#22C55E]/80" />
                </button>
              </div>
              <p className="text-xs text-[#94A0AE] mt-1">
                {settingsDescription}
              </p>
            </div>
          </div>

          {/* Right Action Buttons matching screenshots */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('tests')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#131A24] hover:bg-[#1B2432] border border-[#263244] text-xs font-medium text-[#E8EDF2] transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Testar cenário</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopyText(window.location.href, 'share_url')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#131A24] hover:bg-[#1B2432] border border-[#263244] text-xs font-medium text-[#E8EDF2] transition-colors cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>{copiedId === 'share_url' ? 'Copiado!' : 'Compartilhar'}</span>
            </button>

            {activeTab === 'overview' && (
              <button
                type="button"
                onClick={() =>
                  currentScenario && onDuplicateScenario(currentScenario.id)
                }
                className="p-2 rounded-lg bg-[#131A24] hover:bg-[#1B2432] border border-[#263244] text-[#C9D1D9] hover:text-white transition-colors cursor-pointer"
                title="Duplicar cenário"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#131A24] hover:bg-[#1B2432] border border-[#263244] text-xs font-medium text-[#E8EDF2] transition-colors cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editar</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onOpenNewMockForScenario(currentScenario?.id || 'scn_compra_sucesso')
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#FF850A] to-[#F26700] hover:from-[#FF9424] hover:to-[#FF7A00] text-white font-semibold text-xs shadow-[0_4px_14px_rgba(255,122,0,0.3)] transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Novo Mock</span>
            </button>

            <button
              type="button"
              onClick={() => setScenarioMenuOpen((v) => !v)}
              className="p-2 rounded-lg bg-[#131A24] hover:bg-[#1B2432] border border-[#263244] text-[#94A0AE] hover:text-white transition-colors cursor-pointer"
              title="Mais opções do cenário"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 6 Tabs Navigation Bar */}
        <div className="flex items-center gap-1 border-t border-[#1A2230] pt-1 overflow-x-auto">
          {(
            [
              { id: 'overview', label: 'Visão Geral', icon: FileText },
              { id: 'mocks', label: 'Mocks', badge: '8', icon: Layers },
              { id: 'integrations', label: 'Integrações', icon: Share2 },
              { id: 'tests', label: 'Testes', icon: MonitorPlay },
              { id: 'history', label: 'Histórico', icon: History },
              { id: 'settings', label: 'Configurações', icon: Settings },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 rounded-t-lg transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'text-white bg-gradient-to-t from-[#FF7A00]/25 via-[#FF7A00]/10 to-transparent border-b-2 border-[#FF7A00]'
                    : 'text-[#94A0AE] hover:text-white border-b-2 border-transparent'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    isActive ? 'text-[#FF9429]' : 'text-[#94A0AE]'
                  }`}
                />
                <span>{tab.label}</span>
                {'badge' in tab && tab.badge && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#1E2736] text-[11px] font-bold text-[#C9D1D9]">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          SCREENSHOT 01: VISÃO GERAL & MOCKS (Sem diagrama — diagrama fica na aba Integrações)
         ===================================================================== */}
      {(activeTab === 'overview' || activeTab === 'mocks') && (
        <div className="flex flex-col gap-4">
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Card 1: Informações do Cenário (8 cols) */}
              <div className="lg:col-span-8 rounded-xl bg-[#0D1219] border border-[#1E2736] p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-[#FF7A00]" />
                  <h2 className="text-sm font-bold text-white">
                    Informações do Cenário
                  </h2>
                </div>

                {/* Row 1: Cenário ID, Projeto, Status, Ambiente */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center pt-0.5">
                  <div className="sm:col-span-5">
                    <span className="block text-[11px] text-[#94A0AE] mb-1">
                      Cenário ID
                    </span>
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#111722] border border-[#242F40] font-mono text-xs text-[#E8EDF2]">
                      <span className="truncate">{scenarioIdString}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyText(scenarioIdString, 'scn_id')}
                        className="text-[#94A0AE] hover:text-white shrink-0 cursor-pointer"
                        title="Copiar Cenário ID"
                      >
                        {copiedId === 'scn_id' ? (
                          <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <span className="block text-[11px] text-[#94A0AE] mb-1">
                      Projeto
                    </span>
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                      <Folder className="w-3.5 h-3.5 text-[#94A0AE] shrink-0" />
                      <span className="truncate">E-commerce</span>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <span className="block text-[11px] text-[#94A0AE] mb-1">
                      Status
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0B2419] border border-[#22C55E]/40 text-[#22C55E] text-[11px] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                      <span>Ativo</span>
                    </span>
                  </div>

                  <div className="sm:col-span-3">
                    <span className="block text-[11px] text-[#94A0AE] mb-1">
                      Ambiente
                    </span>
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E8EDF2]">
                      <Layers className="w-3.5 h-3.5 text-[#94A0AE] shrink-0" />
                      <span>Desenvolvimento</span>
                    </div>
                  </div>
                </div>

                {/* Row 2: Descrição + Mini Counters */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center pt-3 border-t border-[#18202C]">
                  <div className="sm:col-span-6">
                    <span className="block text-[11px] font-semibold text-[#C9D1D9] mb-1">
                      Descrição
                    </span>
                    <p className="text-xs text-[#94A0AE] leading-relaxed">
                      Fluxo completo de compra com retorno de aprovação, incluindo
                      autorização de pagamento, confirmação do pedido e cálculo de
                      entrega.
                    </p>
                  </div>

                  <div className="sm:col-span-6 grid grid-cols-4 gap-3 text-center border-l border-[#1C2534] pl-4">
                    <div>
                      <span className="block text-[10px] text-[#94A0AE] mb-0.5">APIs</span>
                      <span className="text-sm font-bold text-white">3</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#94A0AE] mb-0.5">Mocks</span>
                      <span className="text-sm font-bold text-white">8</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#94A0AE] mb-0.5">
                        Criado em
                      </span>
                      <span className="text-[11px] font-medium text-[#E8EDF2]">
                        05/10/2026
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#94A0AE] mb-0.5">
                        Atualizado em
                      </span>
                      <span className="text-[11px] font-medium text-[#E8EDF2]">
                        31/10/2026
                      </span>
                    </div>
                  </div>
                </div>

                {/* Row 3: Tags */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#18202C]">
                    <span className="text-xs text-[#94A0AE] mr-1">Tags</span>
                    {overviewTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#141C27] border border-[#263244] text-xs text-[#C9D1D9]"
                      >
                        <span>{tag}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setOverviewTags((prev) => prev.filter((t) => t !== tag))
                          }
                          className="text-[#94A0AE] hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Card 2: Resumo do Cenário (4 cols) */}
                <div className="lg:col-span-4 rounded-xl bg-[#0D1219] border border-[#1E2736] p-5 flex flex-col justify-between">
                  <div className="flex items-center gap-2 mb-2">
                    <BarChart2 className="w-4 h-4 text-[#FF7A00]" />
                    <h2 className="text-sm font-bold text-white">
                      Resumo do Cenário
                    </h2>
                  </div>

                  <div className="divide-y divide-[#18202C] text-xs flex-1 flex flex-col justify-around">
                    <div className="py-2 flex items-center justify-between">
                      <div className="flex items-center gap-2.5 text-[#C9D1D9]">
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                        <span>Mocks ativos</span>
                      </div>
                      <span className="text-sm font-bold text-white">8</span>
                    </div>

                    <div className="py-2 flex items-center justify-between">
                      <div className="flex items-center gap-2.5 text-[#C9D1D9]">
                        <Layers className="w-4 h-4 text-[#FF7A00]" />
                        <span>APIs integradas</span>
                      </div>
                      <span className="text-sm font-bold text-white">3</span>
                    </div>

                    <div className="py-2 flex items-center justify-between">
                      <div className="flex items-center gap-2.5 text-[#C9D1D9]">
                        <ArrowUpDown className="w-4 h-4 text-[#FF7A00] rotate-90" />
                        <span>Requisições (30d)</span>
                      </div>
                      <span className="text-sm font-bold text-white">4.832</span>
                    </div>

                    <div className="py-2 flex items-center justify-between">
                      <div className="flex items-center gap-2.5 text-[#C9D1D9]">
                        <Target className="w-4 h-4 text-[#FF7A00]" />
                        <span>Taxa de acerto</span>
                      </div>
                      <span className="text-sm font-bold text-white">99,2%</span>
                    </div>

                    <div className="py-2 flex items-center justify-between">
                      <div className="flex items-center gap-2.5 text-[#C9D1D9]">
                        <Clock className="w-4 h-4 text-[#FF7A00]" />
                        <span>Tempo médio (ms)</span>
                      </div>
                      <span className="text-sm font-bold text-white">187</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Mocks do Cenário (8) Card */}
            <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-4 space-y-3.5 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#FF7A00]/10 border border-[#FF7A00]/30 flex items-center justify-center text-[#FF7A00]">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Mocks do Cenário (8)
                    </h2>
                    <p className="text-xs text-[#94A0AE]">
                      Mocks configurados para este cenário.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-56">
                    <Search className="w-3.5 h-3.5 text-[#94A0AE] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={mockSearch}
                      onChange={(e) => {
                        setMockSearch(e.target.value);
                        setMockPage(1);
                      }}
                      placeholder="Buscar mock..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#121822] border border-[#242F40] focus:border-[#FF7A00] text-xs text-white placeholder-[#7F8C9F] outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121822] hover:bg-[#19212E] border border-[#242F40] text-xs font-medium text-[#C9D1D9] cursor-pointer"
                  >
                    <Filter className="w-3.5 h-3.5 text-[#94A0AE]" />
                    <span>Filtros</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenNewMockForScenario(
                        currentScenario?.id || 'scn_compra_sucesso'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#FF850A] to-[#F26700] text-white font-semibold text-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Novo Mock</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-y border-[#1C2534] text-[11px] font-semibold text-[#94A0AE]">
                      <th className="py-2.5 px-3 w-8">
                        <input
                          type="checkbox"
                          checked={
                            visibleMocks.length > 0 &&
                            visibleMocks.every((m) => selectedMockIds.includes(m.id))
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedMockIds(visibleMocks.map((m) => m.id));
                            } else {
                              setSelectedMockIds([]);
                            }
                          }}
                          className="rounded border-[#2A3546] bg-[#121822] accent-[#FF7A00]"
                        />
                      </th>
                      <th className="py-2.5 px-3">Mock</th>
                      <th className="py-2.5 px-3">Método</th>
                      <th className="py-2.5 px-3">Endpoint</th>
                      <th className="py-2.5 px-3">Score</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Atualizado em</th>
                      <th className="py-2.5 px-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#18202C] text-xs">
                    {visibleMocks.map((row) => {
                      const backingMock = mocks[0];
                      return (
                        <tr
                          key={row.id}
                          className="hover:bg-[#131B26]/80 transition-colors"
                        >
                          <td className="py-2.5 px-3">
                            <input
                              type="checkbox"
                              checked={selectedMockIds.includes(row.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedMockIds((p) => [...p, row.id]);
                                } else {
                                  setSelectedMockIds((p) =>
                                    p.filter((id) => id !== row.id)
                                  );
                                }
                              }}
                              className="rounded border-[#2A3546] bg-[#121822] accent-[#FF7A00]"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-white">{row.name}</div>
                            <div className="text-[11px] text-[#94A0AE]">
                              {row.subtitle}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            {renderMethodPill(row.method)}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[#E8EDF2]">
                            {row.endpoint}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-white">
                            {row.score}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0B2419] border border-[#22C55E]/40 text-[#22C55E] text-[11px] font-semibold">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                              <span>{row.status}</span>
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[#C9D1D9]">
                            {row.updatedAt}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="inline-flex items-center gap-2 text-[#94A0AE]">
                              <button
                                type="button"
                                onClick={() => setActiveTab('tests')}
                                className="hover:text-white cursor-pointer"
                                title="Testar mock"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                              </button>
                              <button
                                type="button"
                                onClick={() => backingMock && onEditMock(backingMock)}
                                className="hover:text-white cursor-pointer"
                                title="Editar mock"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopyText(row.name, row.id)}
                                className="hover:text-white cursor-pointer"
                                title="Duplicar mock"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                className="hover:text-[#F87171] cursor-pointer"
                                title="Excluir mock"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Footer Pagination */}
              <div className="flex items-center justify-between pt-1 text-xs text-[#94A0AE]">
                <span>
                  Mostrando {(mockPage - 1) * 5 + 1}–
                  {Math.min(mockPage * 5, filteredMocks.length)} de{' '}
                  {filteredMocks.length} mocks
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMockPage(1)}
                    className="w-7 h-7 rounded-lg bg-[#121822] border border-[#242F40] flex items-center justify-center text-[#94A0AE] hover:text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMockPage(1)}
                    className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer ${
                      mockPage === 1
                        ? 'bg-[#FF7A00] text-white'
                        : 'bg-[#121822] border border-[#242F40] text-[#94A0AE]'
                    }`}
                  >
                    1
                  </button>
                  <button
                    type="button"
                    onClick={() => setMockPage(2)}
                    className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer ${
                      mockPage === 2
                        ? 'bg-[#FF7A00] text-white'
                        : 'bg-[#121822] border border-[#242F40] text-[#94A0AE]'
                    }`}
                  >
                    2
                  </button>
                  <button
                    type="button"
                    onClick={() => setMockPage(2)}
                    className="w-7 h-7 rounded-lg bg-[#121822] border border-[#242F40] flex items-center justify-center text-[#94A0AE] hover:text-white cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SCREENSHOT 02: INTEGRAÇÕES (02-integrations_08b4e592.png)
         ===================================================================== */}
      {activeTab === 'integrations' && (
        <div className="space-y-4">
          {/* Top Card: Fluxo de Integrações + Detalhes da API */}
          <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-4 space-y-4">
            {/* Header & Legend & Zoom Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Share2 className="w-5 h-5 text-[#FF7A00]" />
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Fluxo de Integrações
                  </h2>
                  <p className="text-xs text-[#94A0AE]">
                    Visão das APIs, chamadas HTTP, e propagação do X-Scenario-Id
                    neste cenário.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Legend Box */}
                <div className="flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-lg bg-[#111722] border border-[#222C3C] text-[11px] text-[#C9D1D9]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-[3px] border border-[#FF7A00] bg-[#FF7A00]/20" />
                    <span>API em teste (real)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-[3px] border border-[#0EA5E9] bg-[#0EA5E9]/20" />
                    <span>API mockada</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-[3px] border border-[#64748B] bg-[#64748B]/20" />
                    <span>API externa (real)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ArrowRight className="w-3.5 h-3.5 text-[#C9D1D9]" />
                    <span>Chamada HTTP</span>
                  </span>
                </div>

                {/* Canvas Zoom Controls */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setZoomLevel(100)}
                    className="p-1.5 rounded-lg bg-[#121822] border border-[#242F40] text-[#94A0AE] hover:text-white cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                  <div className="inline-flex items-center rounded-lg bg-[#121822] border border-[#242F40] text-xs">
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.max(70, z - 10))}
                      className="px-2 py-1 text-[#94A0AE] hover:text-white cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="px-2 py-1 font-mono text-[11px] text-white border-x border-[#242F40]">
                      {zoomLevel}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.min(130, z + 10))}
                      className="px-2 py-1 text-[#94A0AE] hover:text-white cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Left 8 Cols: Interactive Flowchart Canvas */}
              <div
                className="lg:col-span-8 rounded-xl bg-[#090D13] border border-[#1A2230] p-5 flex items-center justify-between gap-2 overflow-x-auto relative"
                style={{
                  backgroundImage:
                    'radial-gradient(#1E293B 1px, transparent 1px)',
                  backgroundSize: '18px 18px',
                }}
              >
                {/* Node 1: Cliente de Teste */}
                <div className="w-[125px] shrink-0 p-3.5 rounded-xl bg-[#131A24] border border-[#3B485E] text-center shadow-lg">
                  <User className="w-6 h-6 text-[#E2E8F0] mx-auto mb-1.5" />
                  <div className="text-xs font-bold text-white">
                    Cliente de Teste
                  </div>
                </div>

                {/* Arrow */}
                <div className="flex items-center shrink-0">
                  <div className="w-6 h-[1.5px] bg-[#94A0AE]" />
                  <ArrowRight className="w-4 h-4 text-[#94A0AE] -ml-1.5" />
                </div>

                {/* Node 2: API: Pedidos (Em teste real) */}
                <div className="w-[175px] shrink-0 p-4 rounded-2xl bg-gradient-to-b from-[#2A190E] to-[#161215] border-2 border-[#FF7A00] shadow-[0_0_30px_rgba(255,122,0,0.28)] space-y-2">
                  <div className="flex items-center gap-2.5">
                    <Box className="w-6 h-6 text-[#FF7A00] shrink-0" />
                    <div>
                      <div className="text-sm font-bold text-white leading-tight">
                        API: Pedidos
                      </div>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#FF7A00]/25 border border-[#FF7A00]/60 text-[10px] font-semibold text-[#FFB366]">
                        Em teste (real)
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-[#C9D1D9] text-center pt-1">
                    3 endpoints
                  </div>
                  <div className="flex justify-center">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#1C1917] border border-[#57534E] text-[10px] text-[#D6D3D1]">
                      <XCircle className="w-3 h-3 text-[#FF9429]" />
                      <span>Sem mocks</span>
                    </span>
                  </div>
                </div>

                {/* 3 Branching Paths + Call Pills + Target Mocked APIs */}
                <div className="flex-1 min-w-[390px] space-y-3 pl-2">
                  {/* Branch 1: Produtos */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-5 h-[1.5px] bg-[#94A0AE]" />
                    <div className="w-[175px] p-2 rounded-xl bg-[#111722] border border-[#283446] text-center space-y-1">
                      <div className="font-mono text-[11px] text-white">
                        <span className="font-bold text-[#94A0AE] mr-1">GET</span>
                        /produtos/&#123;id&#125;
                      </div>
                      <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#09261A] border border-[#22C55E]/50 text-[10px] font-semibold text-[#22C55E]">
                        <ArrowRight className="w-3 h-3" />
                        <span>X-Scenario-Id</span>
                        <Check className="w-3 h-3" />
                      </div>
                    </div>
                    <div className="w-5 h-[1.5px] bg-[#94A0AE]" />
                    <div className="w-[180px] p-3 rounded-xl bg-gradient-to-r from-[#0C2138] to-[#0E1A2B] border border-[#0EA5E9] shadow-[0_0_20px_rgba(14,165,233,0.2)] flex items-center gap-3">
                      <Box className="w-6 h-6 text-[#38BDF8] shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-white">
                          API: Produtos
                        </div>
                        <span className="inline-block my-0.5 px-2 py-0.2 rounded-full bg-[#0284C7]/40 border border-[#38BDF8]/50 text-[10px] font-semibold text-[#7DD3FC]">
                          Mockada
                        </span>
                        <div className="text-[11px] text-[#C9D1D9] flex items-center gap-1">
                          <Layers className="w-3 h-3 text-[#94A0AE]" />
                          <span>2 mocks</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Branch 2: Pagamentos */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-5 h-[1.5px] bg-[#94A0AE]" />
                    <div className="w-[175px] p-2 rounded-xl bg-[#111722] border border-[#283446] text-center space-y-1">
                      <div className="font-mono text-[11px] text-white">
                        <span className="font-bold text-[#94A0AE] mr-1">POST</span>
                        /pagamentos/autorizar
                      </div>
                      <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#09261A] border border-[#22C55E]/50 text-[10px] font-semibold text-[#22C55E]">
                        <ArrowRight className="w-3 h-3" />
                        <span>X-Scenario-Id</span>
                        <Check className="w-3 h-3" />
                      </div>
                    </div>
                    <div className="w-5 h-[1.5px] bg-[#94A0AE]" />
                    <div className="w-[180px] p-3 rounded-xl bg-gradient-to-r from-[#0C2138] to-[#0E1A2B] border border-[#0EA5E9] shadow-[0_0_20px_rgba(14,165,233,0.2)] flex items-center gap-3">
                      <CreditCard className="w-6 h-6 text-[#38BDF8] shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-white">
                          API: Pagamentos
                        </div>
                        <span className="inline-block my-0.5 px-2 py-0.2 rounded-full bg-[#0284C7]/40 border border-[#38BDF8]/50 text-[10px] font-semibold text-[#7DD3FC]">
                          Mockada
                        </span>
                        <div className="text-[11px] text-[#C9D1D9] flex items-center gap-1">
                          <Layers className="w-3 h-3 text-[#94A0AE]" />
                          <span>3 mocks</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Branch 3: Entrega */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-5 h-[1.5px] bg-[#94A0AE]" />
                    <div className="w-[175px] p-2 rounded-xl bg-[#111722] border border-[#283446] text-center space-y-1">
                      <div className="font-mono text-[11px] text-white">
                        <span className="font-bold text-[#94A0AE] mr-1">GET</span>
                        /entrega/prazo
                      </div>
                      <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#09261A] border border-[#22C55E]/50 text-[10px] font-semibold text-[#22C55E]">
                        <ArrowRight className="w-3 h-3" />
                        <span>X-Scenario-Id</span>
                        <Check className="w-3 h-3" />
                      </div>
                    </div>
                    <div className="w-5 h-[1.5px] bg-[#94A0AE]" />
                    <div className="w-[180px] p-3 rounded-xl bg-gradient-to-r from-[#0C2138] to-[#0E1A2B] border border-[#0EA5E9] shadow-[0_0_20px_rgba(14,165,233,0.2)] flex items-center gap-3">
                      <Truck className="w-6 h-6 text-[#38BDF8] shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-white">
                          API: Entrega
                        </div>
                        <span className="inline-block my-0.5 px-2 py-0.2 rounded-full bg-[#0284C7]/40 border border-[#38BDF8]/50 text-[10px] font-semibold text-[#7DD3FC]">
                          Mockada
                        </span>
                        <div className="text-[11px] text-[#C9D1D9] flex items-center gap-1">
                          <Layers className="w-3 h-3 text-[#94A0AE]" />
                          <span>1 mock</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right 4 Cols: Detalhes da API Card */}
              <div className="lg:col-span-4 rounded-xl bg-[#101620] border border-[#222C3C] p-4 flex flex-col justify-between space-y-3">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Box className="w-4 h-4 text-[#FF7A00]" />
                      <h3 className="text-xs font-bold text-white">
                        Detalhes da API
                      </h3>
                    </div>
                    <button
                      type="button"
                      className="p-1 rounded bg-[#161F2C] border border-[#263244] text-[#94A0AE] hover:text-white cursor-pointer"
                    >
                      <Maximize2 className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pb-2.5 border-b border-[#1C2534]">
                    <div className="flex items-center gap-2">
                      <Box className="w-5 h-5 text-[#FF7A00]" />
                      <span className="text-sm font-bold text-white">
                        API: Pedidos
                      </span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#3A200B] border border-[#FF7A00]/50 text-[11px] font-semibold text-[#FFB366]">
                      Em teste (real)
                    </span>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between py-1 border-b border-[#18202C]">
                      <span className="text-[#94A0AE]">Base URL</span>
                      <div className="inline-flex items-center gap-1.5 font-mono text-white">
                        <span>https://pedidos.local/v1</span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText('https://pedidos.local/v1', 'base_url')
                          }
                          className="text-[#94A0AE] hover:text-white cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between py-1 border-b border-[#18202C]">
                      <span className="text-[#94A0AE]">Tipo</span>
                      <span className="font-semibold text-[#FF9429]">
                        API real (em teste)
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-1 border-b border-[#18202C]">
                      <span className="text-[#94A0AE]">Mocks configurados</span>
                      <span className="font-semibold text-white inline-flex items-center gap-1">
                        <span>0</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#94A0AE]" />
                      </span>
                    </div>

                    <div>
                      <button
                        type="button"
                        onClick={() => setEndpointsExpanded((v) => !v)}
                        className="w-full flex items-center justify-between py-1 text-[#C9D1D9] font-medium cursor-pointer"
                      >
                        <span>Endpoints (3)</span>
                        <ChevronDown className="w-3.5 h-3.5 text-[#94A0AE]" />
                      </button>
                      {endpointsExpanded && (
                        <div className="mt-2 space-y-1.5 pl-1">
                          <div className="flex items-center gap-2.5 py-1 border-b border-[#18202C]">
                            {renderMethodPill('GET')}
                            <span className="font-mono text-xs text-white">
                              /produtos/&#123;id&#125;
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5 py-1 border-b border-[#18202C]">
                            {renderMethodPill('POST')}
                            <span className="font-mono text-xs text-white">
                              /pagamentos/autorizar
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5 py-1">
                            {renderMethodPill('GET')}
                            <span className="font-mono text-xs text-white">
                              /entrega/prazo
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#1C2534] flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[#C9D1D9]">
                    <ArrowRight className="w-3.5 h-3.5 text-[#22C55E]" />
                    <span>Propagação do X-Scenario-Id</span>
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#09261A] border border-[#22C55E]/50 text-[#22C55E] text-[11px] font-semibold">
                    Ativa ✓
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Split: Chamadas do Cenário (3) & Sequência do Fluxo */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left 7 Cols: Chamadas do Cenário (3) */}
            <div className="lg:col-span-7 rounded-xl bg-[#0D1219] border border-[#1E2736] p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <Box className="w-4 h-4 text-[#FF7A00]" />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Chamadas do Cenário (3)
                  </h3>
                  <p className="text-xs text-[#94A0AE]">
                    Lista das integrações (chamadas HTTP) identificadas neste
                    cenário.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-y border-[#1C2534] text-[11px] font-semibold text-[#94A0AE]">
                      <th className="py-2.5 px-3">Origem (API)</th>
                      <th className="py-2.5 px-3">Método</th>
                      <th className="py-2.5 px-3">Endpoint</th>
                      <th className="py-2.5 px-3">Destino (API)</th>
                      <th className="py-2.5 px-3 text-center">Mocks</th>
                      <th className="py-2.5 px-3 text-center">
                        Propaga X-Scenario-Id
                      </th>
                      <th className="py-2.5 px-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#18202C] text-xs">
                    <tr>
                      <td className="py-3 px-3">
                        <div className="inline-flex items-center gap-2 font-semibold text-white">
                          <Box className="w-4 h-4 text-[#FF7A00]" />
                          <span>Pedidos</span>
                        </div>
                      </td>
                      <td className="py-3 px-3">{renderMethodPill('GET')}</td>
                      <td className="py-3 px-3 font-mono text-white">
                        /produtos/&#123;id&#125;
                      </td>
                      <td className="py-3 px-3">
                        <div className="inline-flex items-center gap-2 font-semibold text-white">
                          <Box className="w-4 h-4 text-[#38BDF8]" />
                          <span>Produtos</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-white">
                        2
                      </td>
                      <td className="py-3 px-3 text-center">
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E] mx-auto" />
                      </td>
                      <td className="py-3 px-2 text-right text-[#94A0AE]">
                        <MoreHorizontal className="w-4 h-4 inline" />
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3 px-3">
                        <div className="inline-flex items-center gap-2 font-semibold text-white">
                          <Box className="w-4 h-4 text-[#FF7A00]" />
                          <span>Pedidos</span>
                        </div>
                      </td>
                      <td className="py-3 px-3">{renderMethodPill('POST')}</td>
                      <td className="py-3 px-3 font-mono text-white">
                        /pagamentos/autorizar
                      </td>
                      <td className="py-3 px-3">
                        <div className="inline-flex items-center gap-2 font-semibold text-white">
                          <CreditCard className="w-4 h-4 text-[#38BDF8]" />
                          <span>Pagamentos</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-white">
                        3
                      </td>
                      <td className="py-3 px-3 text-center">
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E] mx-auto" />
                      </td>
                      <td className="py-3 px-2 text-right text-[#94A0AE]">
                        <MoreHorizontal className="w-4 h-4 inline" />
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3 px-3">
                        <div className="inline-flex items-center gap-2 font-semibold text-white">
                          <Box className="w-4 h-4 text-[#FF7A00]" />
                          <span>Pedidos</span>
                        </div>
                      </td>
                      <td className="py-3 px-3">{renderMethodPill('GET')}</td>
                      <td className="py-3 px-3 font-mono text-white">
                        /entrega/prazo
                      </td>
                      <td className="py-3 px-3">
                        <div className="inline-flex items-center gap-2 font-semibold text-white">
                          <Truck className="w-4 h-4 text-[#38BDF8]" />
                          <span>Entrega</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-white">
                        1
                      </td>
                      <td className="py-3 px-3 text-center">
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E] mx-auto" />
                      </td>
                      <td className="py-3 px-2 text-right text-[#94A0AE]">
                        <MoreHorizontal className="w-4 h-4 inline" />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right 5 Cols: Sequência do Fluxo (configurada) */}
            <div className="lg:col-span-5 rounded-xl bg-[#0D1219] border border-[#1E2736] p-4 flex flex-col justify-between space-y-3">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-[#FF7A00]" />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Sequência do Fluxo (configurada)
                  </h3>
                  <p className="text-xs text-[#94A0AE]">
                    Ordem lógica das chamadas da API em teste e suas integrações.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-1.5 overflow-x-auto py-2">
                {/* Step 1 */}
                <div className="flex-1 min-w-[92px] p-2.5 rounded-xl bg-gradient-to-b from-[#2A190E] to-[#141418] border border-[#FF7A00] text-center space-y-1">
                  <div className="w-5 h-5 rounded-full bg-[#3A200B] border border-[#FF7A00] text-[11px] font-bold text-[#FFB366] mx-auto flex items-center justify-center">
                    1
                  </div>
                  <Box className="w-4 h-4 text-[#FF7A00] mx-auto" />
                  <div className="text-xs font-bold text-white">Pedidos</div>
                  <div className="text-[10px] text-[#94A0AE]">(entrada)</div>
                  <div className="text-[10px] text-[#FFB366] font-medium">
                    Real (em teste)
                  </div>
                </div>

                <ArrowRight className="w-4 h-4 text-[#94A0AE] shrink-0" />

                {/* Step 2 */}
                <div className="flex-1 min-w-[92px] p-2.5 rounded-xl bg-gradient-to-b from-[#0C2138] to-[#0E1624] border border-[#0EA5E9] text-center space-y-1">
                  <div className="w-5 h-5 rounded-full bg-[#0E294B] border border-[#38BDF8] text-[11px] font-bold text-[#7DD3FC] mx-auto flex items-center justify-center">
                    2
                  </div>
                  <Box className="w-4 h-4 text-[#38BDF8] mx-auto" />
                  <div className="text-xs font-bold text-white">Produtos</div>
                  <div className="text-[10px] text-[#94A0AE]">(GET)</div>
                  <span className="inline-block px-2 py-0.2 rounded-full bg-[#0284C7]/40 text-[10px] font-semibold text-[#7DD3FC]">
                    Mockada
                  </span>
                </div>

                <ArrowRight className="w-4 h-4 text-[#94A0AE] shrink-0" />

                {/* Step 3 */}
                <div className="flex-1 min-w-[92px] p-2.5 rounded-xl bg-gradient-to-b from-[#0C2138] to-[#0E1624] border border-[#0EA5E9] text-center space-y-1">
                  <div className="w-5 h-5 rounded-full bg-[#0E294B] border border-[#38BDF8] text-[11px] font-bold text-[#7DD3FC] mx-auto flex items-center justify-center">
                    3
                  </div>
                  <CreditCard className="w-4 h-4 text-[#38BDF8] mx-auto" />
                  <div className="text-xs font-bold text-white">Pagamentos</div>
                  <div className="text-[10px] text-[#94A0AE]">(POST)</div>
                  <span className="inline-block px-2 py-0.2 rounded-full bg-[#0284C7]/40 text-[10px] font-semibold text-[#7DD3FC]">
                    Mockada
                  </span>
                </div>

                <ArrowRight className="w-4 h-4 text-[#94A0AE] shrink-0" />

                {/* Step 4 */}
                <div className="flex-1 min-w-[92px] p-2.5 rounded-xl bg-gradient-to-b from-[#0C2138] to-[#0E1624] border border-[#0EA5E9] text-center space-y-1">
                  <div className="w-5 h-5 rounded-full bg-[#0E294B] border border-[#38BDF8] text-[11px] font-bold text-[#7DD3FC] mx-auto flex items-center justify-center">
                    4
                  </div>
                  <Truck className="w-4 h-4 text-[#38BDF8] mx-auto" />
                  <div className="text-xs font-bold text-white">Entrega</div>
                  <div className="text-[10px] text-[#94A0AE]">(GET)</div>
                  <span className="inline-block px-2 py-0.2 rounded-full bg-[#0284C7]/40 text-[10px] font-semibold text-[#7DD3FC]">
                    Mockada
                  </span>
                </div>

                <ArrowRight className="w-4 h-4 text-[#94A0AE] shrink-0" />

                {/* Step 5: Sucesso */}
                <div className="flex-1 min-w-[88px] p-2.5 rounded-xl bg-gradient-to-b from-[#0B291B] to-[#0D1A16] border border-[#22C55E] text-center space-y-1.5 flex flex-col items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-[#22C55E]" />
                  <div className="text-xs font-bold text-white">Sucesso</div>
                  <div className="text-[10px] font-semibold text-[#22C55E]">
                    (200 OK)
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SCREENSHOT 03: TESTES (03-tests_f80d018d.png)
         ===================================================================== */}
      {activeTab === 'tests' && (
        <div
          className={
            testLayoutMode === 'stacked'
              ? 'flex flex-col gap-4'
              : 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start'
          }
        >
          {/* Executar Teste Builder */}
          <div
            className={`${
              testLayoutMode === 'stacked' ? 'w-full' : 'lg:col-span-4'
            } rounded-xl bg-[#0D1219] border border-[#1E2736] p-4 space-y-4`}
          >
            {/* Header + Layout Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#18202C]">
              <div className="flex items-start gap-2.5">
                <Play className="w-5 h-5 text-[#FF7A00] fill-current mt-0.5 shrink-0" />
                <div>
                  <h2 className="text-sm font-bold text-white">Executar Teste</h2>
                  <p className="text-xs text-[#94A0AE]">
                    Execute o cenário e valide o fluxo completo de integrações.
                  </p>
                </div>
              </div>

              {/* Botão para escolher o layout preferido (Resultados Abaixo vs Lado a Lado) */}
              <div className="inline-flex items-center rounded-lg bg-[#121822] border border-[#242F40] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setTestLayoutMode('stacked')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                    testLayoutMode === 'stacked'
                      ? 'bg-[#FF7A00] text-white'
                      : 'text-[#94A0AE] hover:text-white'
                  }`}
                  title="Exibir resultados abaixo da sessão Executar Teste"
                >
                  Resultados Abaixo
                </button>
                <button
                  type="button"
                  onClick={() => setTestLayoutMode('split')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                    testLayoutMode === 'split'
                      ? 'bg-[#FF7A00] text-white'
                      : 'text-[#94A0AE] hover:text-white'
                  }`}
                  title="Exibir Executar Teste e Resultados lado a lado"
                >
                  Lado a Lado
                </button>
              </div>
            </div>

            <div
              className={
                testLayoutMode === 'stacked'
                  ? 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start'
                  : 'space-y-4'
              }
            >
              {/* Requisição inicial + Headers */}
              <div
                className={
                  testLayoutMode === 'stacked'
                    ? 'lg:col-span-5 space-y-4'
                    : 'space-y-4'
                }
              >
                {/* Requisição inicial */}
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#C9D1D9] mb-1.5">
                    <span>Requisição inicial</span>
                    <Info className="w-3.5 h-3.5 text-[#94A0AE]" />
                  </label>
                  <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#121822] border border-[#242F40]">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2.5 py-0.5 rounded bg-[#0284C7] text-white font-mono text-xs font-bold">
                        POST
                      </span>
                      <input
                        type="text"
                        value={testEndpoint}
                        onChange={(e) => setTestEndpoint(e.target.value)}
                        className="bg-transparent font-mono text-xs text-white outline-none"
                      />
                    </div>
                    <ChevronDown className="w-4 h-4 text-[#94A0AE]" />
                  </div>
                </div>

                {/* Headers */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-[#C9D1D9]">
                      Headers
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setTestHeaders((prev) => [
                          ...prev,
                          { key: 'X-Correlation-Id', value: 'corr_991' },
                        ])
                      }
                      className="text-xs font-semibold text-[#FF7A00] hover:text-[#FF9429] cursor-pointer"
                    >
                      + Adicionar
                    </button>
                  </div>

                  <div className="space-y-2">
                    {testHeaders.map((h, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={h.key}
                          onChange={(e) => {
                            const next = [...testHeaders];
                            next[idx] = { ...next[idx], key: e.target.value };
                            setTestHeaders(next);
                          }}
                          className="col-span-5 px-2.5 py-1.5 rounded-lg bg-[#121822] border border-[#242F40] text-xs text-[#C9D1D9] outline-none"
                        />
                        <div className="col-span-7 flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#121822] border border-[#242F40]">
                          <input
                            type="text"
                            value={h.value}
                            onChange={(e) => {
                              const next = [...testHeaders];
                              next[idx] = {
                                ...next[idx],
                                value: e.target.value,
                              };
                              setTestHeaders(next);
                            }}
                            className="bg-transparent text-xs text-white outline-none w-full truncate"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setTestHeaders((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-[#94A0AE] hover:text-white ml-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Body (JSON) + Botão Executar Teste logo abaixo do Body */}
              <div
                className={
                  testLayoutMode === 'stacked'
                    ? 'lg:col-span-7 space-y-3'
                    : 'space-y-3'
                }
              >
                <div>
                  <span className="block text-xs font-semibold text-[#C9D1D9] mb-1.5">
                    Body (JSON)
                  </span>
                  <div className="relative rounded-xl bg-[#090D13] border border-[#1E2736] p-3 font-mono text-xs">
                    <button
                      type="button"
                      className="absolute top-2.5 right-2.5 p-1 rounded bg-[#141C27] border border-[#263244] text-[#94A0AE] hover:text-white cursor-pointer"
                    >
                      <Maximize2 className="w-3 h-3" />
                    </button>
                    <div className="flex gap-3">
                      <div className="select-none text-[#4B5563] text-right pr-2 border-r border-[#18202C] leading-[1.55]">
                        {Array.from({ length: 13 }).map((_, i) => (
                          <div key={i}>{i + 1}</div>
                        ))}
                      </div>
                      <textarea
                        rows={13}
                        value={testBodyJson}
                        onChange={(e) => setTestBodyJson(e.target.value)}
                        className="w-full bg-transparent text-[#FFB366] outline-none resize-none leading-[1.55]"
                      />
                    </div>
                  </div>
                </div>

                {/* Botão Executar Teste colado imediatamente abaixo do Body (JSON) */}
                <button
                  type="button"
                  onClick={handleTriggerScenarioTest}
                  disabled={runningTest}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#FF850A] to-[#F26700] hover:from-[#FF9424] hover:to-[#FF7A00] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(255,122,0,0.3)] cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {runningTest ? 'Executando Teste...' : 'Executar Teste'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Resultados do Último Teste + Detalhes da Execução */}
          <div
            className={`${
              testLayoutMode === 'stacked' ? 'w-full' : 'lg:col-span-8'
            } flex flex-col gap-4`}
          >
            {/* Top Card: Resultados do Último Teste */}
            <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[#22C55E]" />
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Resultados do Último Teste
                    </h2>
                    <p className="text-xs text-[#94A0AE]">
                      Executado em 31/10/2026 às 16:24:31 • Duração: 1,248 s
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#09261A] border border-[#22C55E]/50 text-[#22C55E] text-xs font-semibold">
                  <Check className="w-3.5 h-3.5" />
                  <span>Sucesso</span>
                </span>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                {/* Left 8 Cols: Flow Diagram */}
                <div className="xl:col-span-8 rounded-xl bg-[#090D13] border border-[#1A2230] p-4 flex items-center justify-between gap-2 overflow-x-auto">
                  <div className="w-[115px] shrink-0 p-3 rounded-xl bg-[#131A24] border border-[#3B485E] text-center">
                    <User className="w-5 h-5 text-white mx-auto mb-1" />
                    <div className="text-[11px] font-bold text-white">
                      POST /pedidos
                    </div>
                    <div className="text-[10px] text-[#94A0AE]">(entrada)</div>
                  </div>

                  <ArrowRight className="w-4 h-4 text-[#22C55E] shrink-0" />

                  <div className="w-[155px] shrink-0 p-3.5 rounded-xl bg-gradient-to-b from-[#2A190E] to-[#161215] border-2 border-[#FF7A00] shadow-[0_0_24px_rgba(255,122,0,0.28)] flex items-center gap-2.5">
                    <Box className="w-6 h-6 text-[#FF7A00] shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-white">
                        API: Pedidos
                      </div>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#3A200B] border border-[#FF7A00]/60 text-[10px] font-semibold text-[#FFB366]">
                        Em teste (real)
                      </span>
                    </div>
                  </div>

                  {/* 4 Stacked Integration Results */}
                  <div className="flex-1 min-w-[230px] space-y-2 pl-2">
                    <div className="p-2 px-3 rounded-xl bg-gradient-to-r from-[#0C2138] to-[#0E1A2B] border border-[#0EA5E9] flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Shield className="w-4 h-4 text-[#38BDF8]" />
                        <div>
                          <div className="text-xs font-bold text-white">
                            API: Identidade
                          </div>
                          <span className="inline-block px-2 py-0.2 rounded-full bg-[#0284C7]/40 text-[10px] text-[#7DD3FC]">
                            Mock (Matching)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-mono text-white">
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                        <span>214 ms</span>
                      </div>
                    </div>

                    <div className="p-2 px-3 rounded-xl bg-gradient-to-r from-[#0C2138] to-[#0E1A2B] border border-[#0EA5E9] flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Box className="w-4 h-4 text-[#38BDF8]" />
                        <div>
                          <div className="text-xs font-bold text-white">
                            API: Produtos
                          </div>
                          <span className="inline-block px-2 py-0.2 rounded-full bg-[#0284C7]/40 text-[10px] text-[#7DD3FC]">
                            Mock (ID) ✓
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-mono text-white">
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                        <span>187 ms</span>
                      </div>
                    </div>

                    <div className="p-2 px-3 rounded-xl bg-[#151C26] border border-[#475569] flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <CreditCard className="w-4 h-4 text-[#CBD5E1]" />
                        <div>
                          <div className="text-xs font-bold text-white">
                            API: Pagamentos
                          </div>
                          <span className="inline-block px-2 py-0.2 rounded-full bg-[#334155] text-[10px] text-[#E2E8F0]">
                            Real (propagado)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-mono text-white">
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                        <span>422 ms</span>
                      </div>
                    </div>

                    <div className="p-2 px-3 rounded-xl bg-gradient-to-r from-[#0C2138] to-[#0E1A2B] border border-[#0EA5E9] flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Truck className="w-4 h-4 text-[#38BDF8]" />
                        <div>
                          <div className="text-xs font-bold text-white">
                            API: Entrega
                          </div>
                          <span className="inline-block px-2 py-0.2 rounded-full bg-[#0284C7]/40 text-[10px] text-[#7DD3FC]">
                            Mock (Matching)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-mono text-white">
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                        <span>190 ms</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right 4 Cols: Resumo da Execução */}
                <div className="xl:col-span-4 rounded-xl bg-[#101620] border border-[#222C3C] p-3.5 flex flex-col justify-between">
                  <div className="flex items-center gap-2 pb-2 border-b border-[#1C2534]">
                    <FileText className="w-4 h-4 text-[#FF7A00]" />
                    <h3 className="text-xs font-bold text-white">
                      Resumo da Execução
                    </h3>
                  </div>

                  <div className="divide-y divide-[#18202C] text-xs flex-1 flex flex-col justify-around">
                    <div className="py-1.5 flex items-center justify-between">
                      <span className="text-[#94A0AE] flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E]" />
                        Status
                      </span>
                      <span className="font-bold text-[#22C55E]">Sucesso</span>
                    </div>
                    <div className="py-1.5 flex items-center justify-between">
                      <span className="text-[#94A0AE] flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-[#94A0AE]" />
                        Duração total
                      </span>
                      <span className="font-bold text-white">1,248 s</span>
                    </div>
                    <div className="py-1.5 flex items-center justify-between">
                      <span className="text-[#94A0AE] flex items-center gap-2">
                        <Link2 className="w-3.5 h-3.5 text-[#94A0AE]" />
                        Integrações
                      </span>
                      <span className="font-bold text-white">4</span>
                    </div>
                    <div className="py-1.5 flex items-center justify-between">
                      <span className="text-[#94A0AE] flex items-center gap-2">
                        <Box className="w-3.5 h-3.5 text-[#94A0AE]" />
                        Mockadas
                      </span>
                      <span className="font-bold text-white">3</span>
                    </div>
                    <div className="py-1.5 flex items-center justify-between">
                      <span className="text-[#94A0AE] flex items-center gap-2">
                        <Globe className="w-3.5 h-3.5 text-[#94A0AE]" />
                        Reais (externas)
                      </span>
                      <span className="font-bold text-white">1</span>
                    </div>
                    <div className="py-1.5 flex items-center justify-between">
                      <span className="text-[#94A0AE] flex items-center gap-2">
                        <ArrowRight className="w-3.5 h-3.5 text-[#22C55E]" />
                        Propaga X-Scenario-Id
                      </span>
                      <span className="font-bold text-[#22C55E]">✓ Sim</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Card: Detalhes da Execução / Logs / Traces */}
            <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-4 space-y-3.5 flex-1">
              <div className="flex items-center gap-4 border-b border-[#1C2534]">
                {(
                  [
                    { id: 'details', label: 'Detalhes da Execução', icon: FileText },
                    { id: 'logs', label: 'Logs', icon: FileText },
                    { id: 'traces', label: 'Traces', icon: Activity },
                  ] as const
                ).map((st) => {
                  const Icon = st.icon;
                  const active = testBottomSubTab === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setTestBottomSubTab(st.id)}
                      className={`pb-2.5 px-2 text-xs font-semibold inline-flex items-center gap-2 border-b-2 cursor-pointer ${
                        active
                          ? 'border-[#FF7A00] text-white'
                          : 'border-transparent text-[#94A0AE] hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`w-3.5 h-3.5 ${
                          active ? 'text-[#FF7A00]' : 'text-[#94A0AE]'
                        }`}
                      />
                      <span>{st.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                {/* Left 5 Cols: Step Timeline List */}
                <div className="xl:col-span-5 space-y-1.5">
                  {testExecutionSteps.map((step, idx) => {
                    const isSelected = selectedTestStepIdx === idx;
                    return (
                      <div
                        key={step.endpoint}
                        onClick={() => setSelectedTestStepIdx(idx)}
                        className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-gradient-to-r from-[#2A190E] to-[#141A24] border-[#FF7A00]'
                            : 'bg-[#101620] hover:bg-[#151D2A] border-[#1E2736]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" />
                          <div>
                            <div className="text-xs font-bold text-white">
                              {step.method} {step.endpoint}
                            </div>
                            <div className="text-[11px] text-[#94A0AE]">
                              {step.subtitle}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs font-mono text-[#C9D1D9]">
                          <span>{step.duration}</span>
                          <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Right 7 Cols: Request / Response Inspector */}
                <div className="xl:col-span-7 rounded-xl bg-[#101620] border border-[#222C3C] p-3.5 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#1C2534] pb-2">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setTestReqResTab('request')}
                        className={`pb-1.5 text-xs font-semibold border-b-2 cursor-pointer ${
                          testReqResTab === 'request'
                            ? 'border-[#FF7A00] text-white'
                            : 'border-transparent text-[#94A0AE]'
                        }`}
                      >
                        Requisição
                      </button>
                      <button
                        type="button"
                        onClick={() => setTestReqResTab('response')}
                        className={`pb-1.5 text-xs font-semibold border-b-2 cursor-pointer ${
                          testReqResTab === 'response'
                            ? 'border-[#FF7A00] text-white'
                            : 'border-transparent text-[#94A0AE]'
                        }`}
                      >
                        Resposta
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className="p-1.5 rounded bg-[#161F2C] border border-[#263244] text-[#94A0AE] hover:text-white cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(activeTestStep.endpoint, 'step_copy')
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#161F2C] border border-[#263244] text-xs text-[#C9D1D9] hover:text-white cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copiar</span>
                      </button>
                    </div>
                  </div>

                  {/* Step URL Bar */}
                  <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0B0F17] border border-[#1E2736]">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2 py-0.5 rounded bg-[#0284C7] text-white font-mono text-[11px] font-bold">
                        {activeTestStep.method}
                      </span>
                      <span className="font-mono text-xs text-white">
                        {activeTestStep.endpoint}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#09261A] border border-[#22C55E]/40 text-[#22C55E] font-mono text-[11px] font-bold">
                        200 OK
                      </span>
                      <span className="font-mono text-xs text-[#C9D1D9]">
                        {activeTestStep.duration}
                      </span>
                    </div>
                  </div>

                  {/* Headers (3) | Body | Resposta (JSON) */}
                  <div className="flex items-center gap-4 border-b border-[#1C2534] text-xs">
                    <button
                      type="button"
                      onClick={() => setTestPayloadSubTab('headers')}
                      className={`pb-2 font-semibold inline-flex items-center gap-1.5 border-b-2 cursor-pointer ${
                        testPayloadSubTab === 'headers'
                          ? 'border-[#FF7A00] text-white'
                          : 'border-transparent text-[#94A0AE]'
                      }`}
                    >
                      <span>Headers</span>
                      <span className="px-1.5 py-0.2 rounded-full bg-[#1E2736] text-[10px]">
                        3
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTestPayloadSubTab('body')}
                      className={`pb-2 font-semibold border-b-2 cursor-pointer ${
                        testPayloadSubTab === 'body'
                          ? 'border-[#FF7A00] text-white'
                          : 'border-transparent text-[#94A0AE]'
                      }`}
                    >
                      Body
                    </button>
                    <button
                      type="button"
                      onClick={() => setTestPayloadSubTab('responseJson')}
                      className={`pb-2 font-semibold border-b-2 cursor-pointer ${
                        testPayloadSubTab === 'responseJson'
                          ? 'border-[#FF7A00] text-white'
                          : 'border-transparent text-[#94A0AE]'
                      }`}
                    >
                      Resposta (JSON)
                    </button>
                  </div>

                  {testPayloadSubTab === 'headers' ? (
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#18202C] text-[11px] text-[#94A0AE]">
                          <th className="py-1.5">Header</th>
                          <th className="py-1.5">Valor</th>
                          <th className="py-1.5 w-8" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#18202C]">
                        <tr>
                          <td className="py-2 text-[#C9D1D9]">X-Scenario-Id</td>
                          <td className="py-2 font-mono text-white">
                            cenario_compra_sucesso
                          </td>
                          <td className="py-2 text-right text-[#94A0AE]">
                            <Copy className="w-3.5 h-3.5 inline cursor-pointer hover:text-white" />
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 text-[#C9D1D9]">Content-Type</td>
                          <td className="py-2 font-mono text-white">
                            application/json
                          </td>
                          <td className="py-2 text-right text-[#94A0AE]">
                            <Copy className="w-3.5 h-3.5 inline cursor-pointer hover:text-white" />
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 text-[#C9D1D9]">Accept</td>
                          <td className="py-2 font-mono text-white">
                            application/json
                          </td>
                          <td className="py-2 text-right text-[#94A0AE]">
                            <Copy className="w-3.5 h-3.5 inline cursor-pointer hover:text-white" />
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  ) : (
                    <pre className="p-3 rounded-lg bg-[#090D13] border border-[#1E2736] font-mono text-xs text-[#FFB366] overflow-x-auto">
                      {testBodyJson}
                    </pre>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SCREENSHOT 04: HISTÓRICO (04-history_0d08616f.png)
         ===================================================================== */}
      {activeTab === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left 4 Columns: Histórico de Execuções */}
          <div className="lg:col-span-4 rounded-xl bg-[#0D1219] border border-[#1E2736] p-4 flex flex-col justify-between space-y-3.5">
            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <History className="w-5 h-5 text-[#FF7A00] mt-0.5 shrink-0" />
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Histórico de Execuções
                  </h2>
                  <p className="text-xs text-[#94A0AE]">
                    Lista de requisições executadas neste cenário.
                  </p>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#121822] border border-[#242F40] text-xs text-white">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-[#94A0AE]" />
                    <select
                      value={historyPeriod}
                      onChange={(e) => setHistoryPeriod(e.target.value)}
                      className="bg-transparent text-xs text-white outline-none"
                    >
                      <option value="Últimas 24 horas" className="bg-[#121822]">
                        Últimas 24 horas
                      </option>
                      <option value="Últimos 7 dias" className="bg-[#121822]">
                        Últimos 7 dias
                      </option>
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  className="p-2 rounded-lg bg-[#121822] border border-[#242F40] text-[#94A0AE] hover:text-white cursor-pointer"
                >
                  <Filter className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  className="p-2 rounded-lg bg-[#121822] border border-[#242F40] text-[#94A0AE] hover:text-white cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 8 Execution Items */}
              <div className="space-y-1.5">
                {HISTORY_EXECUTIONS.map((item) => {
                  const isSelected = item.id === selectedExecId;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedExecId(item.id)}
                      className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-gradient-to-r from-[#2A190E] to-[#141A24] border-[#FF7A00] shadow-[0_0_16px_rgba(255,122,0,0.2)]'
                          : 'bg-[#101620] hover:bg-[#151D2A] border-[#1E2736]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {item.success ? (
                          <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-[#EF4444] shrink-0" />
                        )}
                        <div>
                          <div className="text-xs font-bold text-white">
                            {item.method} {item.endpoint}
                          </div>
                          <div className="text-[11px] text-[#94A0AE]">
                            {item.timestamp}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-mono text-[#E8EDF2]">
                        <span>{item.duration}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#94A0AE]" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Pagination `< 1 2 3 4 5 >` */}
            <div className="flex items-center justify-center gap-1.5 pt-2">
              <button
                type="button"
                className="w-7 h-7 rounded-lg bg-[#121822] border border-[#242F40] flex items-center justify-center text-[#94A0AE]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center ${
                    n === 1
                      ? 'bg-[#FF7A00] text-white'
                      : 'bg-[#121822] border border-[#242F40] text-[#94A0AE]'
                  }`}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                className="w-7 h-7 rounded-lg bg-[#121822] border border-[#242F40] flex items-center justify-center text-[#94A0AE]"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Right 8 Columns: Execução #9f3a2e6d + Integrações da Execução + Payload */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            {/* Top Execution Detail Card */}
            <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[#22C55E]" />
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Execução #{selectedExecution.id}
                    </h2>
                    <p className="text-xs text-[#94A0AE]">
                      {selectedExecution.timestamp} • {selectedExecution.method}{' '}
                      {selectedExecution.endpoint} • Duração:{' '}
                      {selectedExecution.duration}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('tests')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131A24] hover:bg-[#1B2432] border border-[#263244] text-xs font-medium text-white cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reexecutar</span>
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131A24] hover:bg-[#1B2432] border border-[#263244] text-xs font-medium text-white cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Compartilhar</span>
                  </button>
                  <button
                    type="button"
                    className="p-1.5 rounded-lg bg-[#131A24] hover:bg-[#2A161B] border border-[#263244] text-[#94A0AE] hover:text-[#F87171] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Sub-tabs */}
              <div className="flex items-center gap-3 border-b border-[#1C2534]">
                {(
                  [
                    { id: 'view', label: 'Visão da Execução', icon: History },
                    { id: 'integrations', label: 'Integrações (4)', icon: Share2 },
                    { id: 'logs', label: 'Logs', icon: FileText },
                    { id: 'traces', label: 'Traces', icon: Activity },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  const active = historyExecTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setHistoryExecTab(t.id)}
                      className={`pb-2 px-2.5 text-xs font-semibold inline-flex items-center gap-2 border-b-2 cursor-pointer ${
                        active
                          ? 'border-[#FF7A00] text-white'
                          : 'border-transparent text-[#94A0AE] hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`w-3.5 h-3.5 ${
                          active ? 'text-[#FF7A00]' : 'text-[#94A0AE]'
                        }`}
                      />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                {/* Left 8 Cols: Flow Diagram */}
                <div className="xl:col-span-8 rounded-xl bg-[#090D13] border border-[#1A2230] p-4 flex items-center justify-between gap-2 overflow-x-auto">
                  <div className="w-[115px] shrink-0 p-3 rounded-xl bg-[#131A24] border border-[#3B485E] text-center space-y-0.5">
                    <User className="w-5 h-5 text-white mx-auto mb-1" />
                    <div className="text-[11px] font-bold text-white">
                      Requisição
                    </div>
                    <div className="text-[10px] text-[#94A0AE]">(entrada)</div>
                    <div className="text-[11px] font-mono text-white pt-1">
                      POST /pedidos
                    </div>
                    <div className="text-[10px] font-mono text-[#94A0AE]">
                      1,248 s
                    </div>
                  </div>

                  <ArrowRight className="w-4 h-4 text-[#22C55E] shrink-0" />

                  <div className="w-[155px] shrink-0 p-3.5 rounded-xl bg-gradient-to-b from-[#2A190E] to-[#161215] border-2 border-[#FF7A00] shadow-[0_0_24px_rgba(255,122,0,0.28)] flex items-center gap-2.5">
                    <Box className="w-6 h-6 text-[#FF7A00] shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-white">
                        API: Pedidos
                      </div>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#3A200B] border border-[#FF7A00]/60 text-[10px] font-semibold text-[#FFB366]">
                        Em teste (real)
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 min-w-[230px] space-y-2 pl-2">
                    <div className="p-2 px-3 rounded-xl bg-gradient-to-r from-[#0C2138] to-[#0E1A2B] border border-[#0EA5E9] flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Shield className="w-4 h-4 text-[#38BDF8]" />
                        <div>
                          <div className="text-xs font-bold text-white">
                            API: Identidade
                          </div>
                          <span className="inline-block px-2 py-0.2 rounded-full bg-[#0284C7]/40 text-[10px] text-[#7DD3FC]">
                            Mock (Matching)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-mono text-white">
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                        <span>214 ms</span>
                      </div>
                    </div>

                    <div className="p-2 px-3 rounded-xl bg-gradient-to-r from-[#0C2138] to-[#0E1A2B] border border-[#0EA5E9] flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Box className="w-4 h-4 text-[#38BDF8]" />
                        <div>
                          <div className="text-xs font-bold text-white">
                            API: Produtos
                          </div>
                          <span className="inline-block px-2 py-0.2 rounded-full bg-[#0284C7]/40 text-[10px] text-[#7DD3FC]">
                            Mock (ID) &gt;
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-mono text-white">
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                        <span>187 ms</span>
                      </div>
                    </div>

                    <div className="p-2 px-3 rounded-xl bg-[#151C26] border border-[#475569] flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <CreditCard className="w-4 h-4 text-[#CBD5E1]" />
                        <div>
                          <div className="text-xs font-bold text-white">
                            API: Pagamentos
                          </div>
                          <span className="inline-block px-2 py-0.2 rounded-full bg-[#334155] text-[10px] text-[#E2E8F0]">
                            Real (propagado)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-mono text-white">
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                        <span>422 ms</span>
                      </div>
                    </div>

                    <div className="p-2 px-3 rounded-xl bg-gradient-to-r from-[#0C2138] to-[#0E1A2B] border border-[#0EA5E9] flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Truck className="w-4 h-4 text-[#38BDF8]" />
                        <div>
                          <div className="text-xs font-bold text-white">
                            API: Entrega
                          </div>
                          <span className="inline-block px-2 py-0.2 rounded-full bg-[#0284C7]/40 text-[10px] text-[#7DD3FC]">
                            Mock (Matching)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-mono text-white">
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                        <span>190 ms</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right 4 Cols: Resumo da Execução */}
                <div className="xl:col-span-4 rounded-xl bg-[#101620] border border-[#222C3C] p-3.5 flex flex-col justify-between">
                  <div className="flex items-center gap-2 pb-2 border-b border-[#1C2534]">
                    <FileText className="w-4 h-4 text-[#FF7A00]" />
                    <h3 className="text-xs font-bold text-white">
                      Resumo da Execução
                    </h3>
                  </div>

                  <div className="divide-y divide-[#18202C] text-xs flex-1 flex flex-col justify-around">
                    <div className="py-1.5 flex items-center justify-between">
                      <span className="text-[#94A0AE] flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E]" />
                        Status
                      </span>
                      <span className="font-bold text-[#22C55E]">Sucesso</span>
                    </div>
                    <div className="py-1.5 flex items-center justify-between">
                      <span className="text-[#94A0AE] flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-[#94A0AE]" />
                        Duração total
                      </span>
                      <span className="font-bold text-white">1,248 s</span>
                    </div>
                    <div className="py-1.5 flex items-center justify-between">
                      <span className="text-[#94A0AE] flex items-center gap-2">
                        <Link2 className="w-3.5 h-3.5 text-[#94A0AE]" />
                        Integrações
                      </span>
                      <span className="font-bold text-white">4</span>
                    </div>
                    <div className="py-1.5 flex items-center justify-between">
                      <span className="text-[#94A0AE] flex items-center gap-2">
                        <Box className="w-3.5 h-3.5 text-[#94A0AE]" />
                        Mockadas
                      </span>
                      <span className="font-bold text-white">3</span>
                    </div>
                    <div className="py-1.5 flex items-center justify-between">
                      <span className="text-[#94A0AE] flex items-center gap-2">
                        <Globe className="w-3.5 h-3.5 text-[#94A0AE]" />
                        Reais (externas)
                      </span>
                      <span className="font-bold text-white">1</span>
                    </div>
                    <div className="py-1.5 flex items-center justify-between">
                      <span className="text-[#94A0AE] flex items-center gap-2">
                        <ArrowRight className="w-3.5 h-3.5 text-[#22C55E]" />
                        Propaga X-Scenario-Id
                      </span>
                      <span className="font-bold text-[#22C55E]">Sim</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Split: Integrações da Execução (6 cols) + Payload Inspector (6 cols) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 flex-1">
              {/* Left 6 Cols: Integrações da Execução */}
              <div className="xl:col-span-6 rounded-xl bg-[#0D1219] border border-[#1E2736] p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-[#FF7A00]" />
                  <h3 className="text-sm font-bold text-white">
                    Integrações da Execução
                  </h3>
                </div>

                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#1C2534] text-[11px] text-[#94A0AE]">
                      <th className="py-2 px-2">#</th>
                      <th className="py-2 px-2">Integração</th>
                      <th className="py-2 px-2">Tipo</th>
                      <th className="py-2 px-2">Duração</th>
                      <th className="py-2 px-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#18202C]">
                    {[
                      {
                        num: 1,
                        title: 'POST /auth/validar',
                        sub: 'API: Identidade',
                        badge: 'Mock (Matching)',
                        isMock: true,
                        duration: '214 ms',
                        icon: Shield,
                      },
                      {
                        num: 2,
                        title: 'GET /produtos/prod-001',
                        sub: 'API: Produtos',
                        badge: 'Mock (ID)',
                        isMock: true,
                        duration: '187 ms',
                        icon: Box,
                      },
                      {
                        num: 3,
                        title: 'POST /pagamentos',
                        sub: 'API: Pagamentos',
                        badge: 'Real (propagado)',
                        isMock: false,
                        duration: '422 ms',
                        icon: CreditCard,
                      },
                      {
                        num: 4,
                        title: 'GET /entrega/prazo',
                        sub: 'API: Entrega',
                        badge: 'Mock (Matching)',
                        isMock: true,
                        duration: '190 ms',
                        icon: Truck,
                      },
                    ].map((row, idx) => {
                      const Icon = row.icon;
                      return (
                        <tr
                          key={row.num}
                          onClick={() => setSelectedHistoryIntegIdx(idx)}
                          className={`cursor-pointer ${
                            selectedHistoryIntegIdx === idx
                              ? 'bg-[#141D2B]'
                              : 'hover:bg-[#121924]'
                          }`}
                        >
                          <td className="py-2.5 px-2 text-[#94A0AE]">{row.num}</td>
                          <td className="py-2.5 px-2">
                            <div className="flex items-center gap-2">
                              <Icon
                                className={`w-4 h-4 ${
                                  row.isMock ? 'text-[#38BDF8]' : 'text-[#CBD5E1]'
                                }`}
                              />
                              <div>
                                <div className="font-bold text-white">
                                  {row.title}
                                </div>
                                <div className="text-[11px] text-[#94A0AE]">
                                  {row.sub}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                row.isMock
                                  ? 'bg-[#0284C7]/40 text-[#7DD3FC] border border-[#38BDF8]/40'
                                  : 'bg-[#334155] text-[#E2E8F0]'
                              }`}
                            >
                              {row.badge}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 font-mono text-white">
                            {row.duration}
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            <CheckCircle2 className="w-4 h-4 text-[#22C55E] inline" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Right 6 Cols: Payload Inspector */}
              <div className="xl:col-span-6 rounded-xl bg-[#0D1219] border border-[#1E2736] p-4 space-y-3">
                <div className="flex items-center gap-4 border-b border-[#1C2534] text-xs">
                  {(
                    [
                      { id: 'request', label: 'Requisição' },
                      { id: 'response', label: 'Resposta' },
                      { id: 'headers', label: 'Headers', badge: '3' },
                      { id: 'body', label: 'Body' },
                      { id: 'tracing', label: 'Tracing' },
                    ] as const
                  ).map((tab) => {
                    const active = historyInspectorTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setHistoryInspectorTab(tab.id)}
                        className={`pb-2 font-semibold inline-flex items-center gap-1.5 border-b-2 cursor-pointer ${
                          active
                            ? 'border-[#FF7A00] text-white'
                            : 'border-transparent text-[#94A0AE]'
                        }`}
                      >
                        <span>{tab.label}</span>
                        {'badge' in tab && tab.badge && (
                          <span className="px-1.5 py-0.2 rounded-full bg-[#1E2736] text-[10px]">
                            {tab.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#090D13] border border-[#1A2230]">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2 py-0.5 rounded bg-[#0284C7] text-white font-mono text-[11px] font-bold">
                      POST
                    </span>
                    <span className="font-mono text-xs text-white">
                      /auth/validar
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-white">214 ms</span>
                    <span className="px-2 py-0.5 rounded bg-[#09261A] border border-[#22C55E]/40 text-[#22C55E] font-mono text-[11px] font-bold">
                      200 OK
                    </span>
                  </div>
                </div>

                {/* JSON Code Block with Line Numbers */}
                <div className="relative rounded-xl bg-[#090D13] border border-[#1A2230] p-3.5 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        `{\n  "document": "12345678900",\n  "type": "CUSTOMER",\n  "channel": "WEB",\n  "origin": "api-pedidos",\n  "correlationId": "9f3a2e6d"\n}`,
                        'hist_json'
                      )
                    }
                    className="absolute top-2.5 right-2.5 p-1.5 rounded bg-[#141C27] border border-[#263244] text-[#94A0AE] hover:text-white cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex gap-3">
                    <div className="select-none text-[#4B5563] text-right pr-2 border-r border-[#18202C] leading-[1.65]">
                      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                        <div key={n}>{n}</div>
                      ))}
                    </div>
                    <pre className="text-[#E8EDF2] leading-[1.65] overflow-x-auto">
                      {`{\n  `}
                      <span className="text-[#FF9429]">"document"</span>
                      {`: `}
                      <span className="text-[#86EFAC]">"12345678900"</span>
                      {`,\n  `}
                      <span className="text-[#FF9429]">"type"</span>
                      {`: `}
                      <span className="text-[#86EFAC]">"CUSTOMER"</span>
                      {`,\n  `}
                      <span className="text-[#FF9429]">"channel"</span>
                      {`: `}
                      <span className="text-[#86EFAC]">"WEB"</span>
                      {`,\n  `}
                      <span className="text-[#FF9429]">"origin"</span>
                      {`: `}
                      <span className="text-[#86EFAC]">"api-pedidos"</span>
                      {`,\n  `}
                      <span className="text-[#FF9429]">"correlationId"</span>
                      {`: `}
                      <span className="text-[#86EFAC]">"9f3a2e6d"</span>
                      {`\n}`}
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SCREENSHOT 05: CONFIGURAÇÕES (05-settings_2af9e576.png)
         ===================================================================== */}
      {activeTab === 'settings' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left 5 Columns: Configurações Gerais + Propagação do X-Scenario-Id */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              {/* Card 1: Configurações Gerais */}
              <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-5 space-y-4">
                <div className="flex items-start gap-2.5">
                  <Settings className="w-5 h-5 text-[#FF7A00] mt-0.5 shrink-0" />
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Configurações Gerais
                    </h2>
                    <p className="text-xs text-[#94A0AE]">
                      Informações básicas e comportamento do cenário.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C9D1D9] mb-1.5">
                    Nome do cenário <span className="text-[#EF4444]">*</span>
                  </label>
                  <input
                    type="text"
                    value={settingsName}
                    onChange={(e) => setSettingsName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg bg-[#121822] border border-[#242F40] focus:border-[#FF7A00] text-xs font-medium text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C9D1D9] mb-1.5">
                    Descrição
                  </label>
                  <textarea
                    rows={3}
                    value={settingsDescription}
                    onChange={(e) => setSettingsDescription(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg bg-[#121822] border border-[#242F40] focus:border-[#FF7A00] text-xs text-white outline-none resize-none"
                  />
                  <div className="text-right text-[11px] text-[#94A0AE] mt-1">
                    {settingsDescription.length} / 500
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C9D1D9] mb-1.5">
                    Status
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setSettingsStatus((s) =>
                        s === 'Ativo' ? 'Inativo' : 'Ativo'
                      )
                    }
                    className="inline-flex items-center justify-between gap-4 px-3.5 py-1.5 rounded-full bg-[#0B2419] border border-[#22C55E]/50 text-[#22C55E] text-xs font-semibold cursor-pointer min-w-[115px]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
                      <span>{settingsStatus}</span>
                    </span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C9D1D9] mb-1.5">
                    Tags
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {settingsTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141C27] border border-[#263244] text-xs text-white"
                      >
                        <span>{tag}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setSettingsTags((prev) =>
                              prev.filter((t) => t !== tag)
                            )
                          }
                          className="text-[#94A0AE] hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setSettingsTags((prev) =>
                          prev.includes('checkout') ? prev : [...prev, 'checkout']
                        )
                      }
                      className="text-xs font-semibold text-[#FF7A00] hover:text-[#FF9429] ml-1 cursor-pointer"
                    >
                      + Adicionar tag
                    </button>
                  </div>
                </div>
              </div>

              {/* Card 2: Propagação do X-Scenario-Id */}
              <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-5 space-y-3.5 flex-1">
                <div className="flex items-start gap-2.5">
                  <ArrowUpDown className="w-5 h-5 text-[#FF7A00] rotate-90 mt-0.5 shrink-0" />
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Propagação do X-Scenario-Id
                    </h2>
                    <p className="text-xs text-[#94A0AE]">
                      Comportamento padrão para repasse do cabeçalho nas
                      integrações.
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      id: 'integration',
                      title: 'Conforme configuração da integração',
                      desc: 'Usa a regra definida em cada integração do cenário.',
                    },
                    {
                      id: 'all',
                      title: 'Propagar para todas as integrações',
                      desc: 'Envia o X-Scenario-Id automaticamente em todas as chamadas externas.',
                    },
                    {
                      id: 'none',
                      title: 'Não propagar',
                      desc: 'Remove o X-Scenario-Id das chamadas externas.',
                    },
                  ].map((opt) => {
                    const selected = propagationMode === opt.id;
                    return (
                      <div
                        key={opt.id}
                        onClick={() =>
                          setPropagationMode(
                            opt.id as 'integration' | 'all' | 'none'
                          )
                        }
                        className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#131B27] border-[#2C3A4E]'
                            : 'bg-[#101620] border-[#1C2534] hover:border-[#283446]'
                        }`}
                      >
                        <div
                          className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            selected
                              ? 'border-[#FF7A00]'
                              : 'border-[#64748B]'
                          }`}
                        >
                          {selected && (
                            <span className="w-2 h-2 rounded-full bg-[#FF7A00]" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-white">
                            {opt.title}
                          </div>
                          <div className="text-[11px] text-[#94A0AE] mt-0.5">
                            {opt.desc}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right 7 Columns: Ambiente e Contexto + Acesso e Compartilhamento + Avançado */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              {/* Card 1: Ambiente e Contexto */}
              <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-5 space-y-4">
                <div className="flex items-start gap-2.5">
                  <Layers className="w-5 h-5 text-[#FF7A00] mt-0.5 shrink-0" />
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Ambiente e Contexto
                    </h2>
                    <p className="text-xs text-[#94A0AE]">
                      Defina em quais ambientes o cenário pode ser utilizado.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C9D1D9] mb-2">
                    Ambiente(s) permitido(s)
                  </label>
                  <div className="flex flex-wrap items-center gap-8 pb-3 border-b border-[#18202C]">
                    {[
                      { key: 'dev', label: 'Desenvolvimento' },
                      { key: 'homolog', label: 'Homologação' },
                      { key: 'prod', label: 'Produção' },
                    ].map((env) => {
                      const checked =
                        allowedEnvs[env.key as keyof typeof allowedEnvs];
                      return (
                        <label
                          key={env.key}
                          onClick={() =>
                            setAllowedEnvs((prev) => ({
                              ...prev,
                              [env.key]: !checked,
                            }))
                          }
                          className="inline-flex items-center gap-2.5 text-xs font-medium text-white cursor-pointer"
                        >
                          <span
                            className={`w-4 h-4 rounded-[4px] flex items-center justify-center border ${
                              checked
                                ? 'bg-[#FF7A00] border-[#FF7A00] text-[#0B0E13]'
                                : 'bg-[#121822] border-[#4B5563]'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                          <span>{env.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C9D1D9] mb-2">
                    Validade (opcional)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#121822] border border-[#242F40] text-xs">
                      <div className="flex items-center gap-2 text-[#94A0AE]">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>De</span>
                      </div>
                      <input
                        type="text"
                        value={validFrom}
                        onChange={(e) => setValidFrom(e.target.value)}
                        className="bg-transparent text-center font-medium text-white outline-none"
                      />
                      <Calendar className="w-3.5 h-3.5 text-[#94A0AE]" />
                    </div>

                    <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#121822] border border-[#242F40] text-xs">
                      <div className="flex items-center gap-2 text-[#94A0AE]">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Até</span>
                      </div>
                      <input
                        type="text"
                        value={validUntil}
                        onChange={(e) => setValidUntil(e.target.value)}
                        className="bg-transparent text-center font-medium text-white outline-none"
                      />
                      <Calendar className="w-3.5 h-3.5 text-[#94A0AE]" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 2: Acesso e Compartilhamento */}
              <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-5">
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                  <div className="xl:col-span-8 space-y-4">
                    <div className="flex items-start gap-2.5">
                      <Users className="w-5 h-5 text-[#FF7A00] mt-0.5 shrink-0" />
                      <div>
                        <h2 className="text-sm font-bold text-white">
                          Acesso e Compartilhamento
                        </h2>
                        <p className="text-xs text-[#94A0AE]">
                          Controle quem pode visualizar, editar e executar o
                          cenário.
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#C9D1D9] mb-1.5">
                        Visibilidade
                      </label>
                      <div className="relative flex items-center justify-between px-3.5 py-2 rounded-lg bg-[#121822] border border-[#242F40] text-xs text-white">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-[#94A0AE]" />
                          <select
                            value={visibilityMode}
                            onChange={(e) => setVisibilityMode(e.target.value)}
                            className="bg-transparent text-xs text-white outline-none"
                          >
                            <option
                              value="Equipes específicas"
                              className="bg-[#121822]"
                            >
                              Equipes específicas
                            </option>
                            <option
                              value="Todo o Workspace"
                              className="bg-[#121822]"
                            >
                              Todo o Workspace
                            </option>
                          </select>
                        </div>
                        <ChevronDown className="w-4 h-4 text-[#94A0AE]" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#C9D1D9] mb-1.5">
                        Equipes / Usuários com acesso
                      </label>
                      <div className="p-2.5 rounded-lg bg-[#121822] border border-[#242F40] flex flex-wrap items-center gap-2">
                        {accessPrincipals.map((p) => (
                          <span
                            key={p.label}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#192231] border border-[#2C3A4E] text-xs text-white"
                          >
                            {p.type === 'team' ? (
                              <Users className="w-3 h-3 text-[#94A0AE]" />
                            ) : (
                              <User className="w-3 h-3 text-[#94A0AE]" />
                            )}
                            <span>{p.label}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setAccessPrincipals((prev) =>
                                  prev.filter((item) => item.label !== p.label)
                                )
                              }
                              className="text-[#94A0AE] hover:text-white cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setAccessPrincipals((prev) =>
                              prev.some((x) => x.label === 'Arquitetura')
                                ? prev
                                : [...prev, { label: 'Arquitetura', type: 'team' }]
                            )
                          }
                          className="text-xs font-semibold text-[#FF7A00] hover:text-[#FF9429] ml-1 cursor-pointer"
                        >
                          + Adicionar
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right 4 Cols: Permissões do cenário */}
                  <div className="xl:col-span-4 rounded-xl bg-[#101620] border border-[#222C3C] p-3.5 space-y-2.5">
                    <div className="text-xs font-bold text-white pb-1">
                      Permissões do cenário
                    </div>
                    {[
                      { key: 'view', label: 'Visualizar' },
                      { key: 'edit', label: 'Editar' },
                      { key: 'runTests', label: 'Executar testes' },
                      { key: 'manageMocks', label: 'Gerenciar mocks' },
                      {
                        key: 'manageIntegrations',
                        label: 'Gerenciar integrações',
                      },
                    ].map((perm) => {
                      const checked =
                        permissions[perm.key as keyof typeof permissions];
                      return (
                        <label
                          key={perm.key}
                          onClick={() =>
                            setPermissions((prev) => ({
                              ...prev,
                              [perm.key]: !checked,
                            }))
                          }
                          className="flex items-center gap-2.5 text-xs text-[#E8EDF2] cursor-pointer"
                        >
                          <span
                            className={`w-4 h-4 rounded-[4px] flex items-center justify-center border ${
                              checked
                                ? 'bg-[#FF7A00] border-[#FF7A00] text-[#0B0E13]'
                                : 'bg-[#121822] border-[#4B5563]'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                          <span>{perm.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Card 3: Avançado */}
              <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-5 space-y-3.5 flex-1">
                <div className="flex items-start gap-2.5">
                  <Sliders className="w-5 h-5 text-[#FF7A00] mt-0.5 shrink-0" />
                  <div>
                    <h2 className="text-sm font-bold text-white">Avançado</h2>
                    <p className="text-xs text-[#94A0AE]">
                      Configurações adicionais do cenário.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      key: 'recordHistory',
                      title: 'Registrar no histórico',
                      desc: 'Armazena as requisições e respostas no histórico de execuções.',
                    },
                    {
                      key: 'enableTracing',
                      title: 'Habilitar tracing (correlation)',
                      desc: 'Inclui informações de correlação nas respostas.',
                    },
                    {
                      key: 'failoverRealApi',
                      title: 'Failover para API real',
                      desc: 'Em caso de erro no mock, encaminha a chamada para a API real.',
                    },
                  ].map((adv) => {
                    const checked =
                      advancedFlags[adv.key as keyof typeof advancedFlags];
                    return (
                      <div
                        key={adv.key}
                        onClick={() =>
                          setAdvancedFlags((prev) => ({
                            ...prev,
                            [adv.key]: !checked,
                          }))
                        }
                        className="p-3 rounded-xl bg-[#101620] border border-[#222C3C] hover:border-[#2E3C52] cursor-pointer space-y-1.5"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-4 h-4 rounded-[4px] flex items-center justify-center border shrink-0 ${
                              checked
                                ? 'bg-[#FF7A00] border-[#FF7A00] text-[#0B0E13]'
                                : 'bg-[#121822] border-[#4B5563]'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                          <span className="text-xs font-bold text-white">
                            {adv.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A0AE] leading-relaxed pl-6">
                          {adv.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Action Bar */}
          <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() =>
                currentScenario && onDeleteScenario(currentScenario.id)
              }
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2A1215] hover:bg-[#3B181C] border border-[#EF4444]/50 text-xs font-semibold text-[#F87171] transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Excluir cenário</span>
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSettingsName('cenario_compra_sucesso');
                  setSettingsDescription(
                    'Fluxo completo de compra com retorno de aprovação.'
                  );
                }}
                className="px-4 py-2 rounded-lg bg-[#131A24] hover:bg-[#1B2432] border border-[#263244] text-xs font-semibold text-[#E8EDF2] transition-colors cursor-pointer"
              >
                Descartar alterações
              </button>

              <button
                type="button"
                onClick={handleSaveSettingsSubmit}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-gradient-to-r from-[#FF850A] to-[#F26700] hover:from-[#FF9424] hover:to-[#FF7A00] text-white font-bold text-xs shadow-[0_4px_14px_rgba(255,122,0,0.3)] transition-all cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Salvar configurações</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
