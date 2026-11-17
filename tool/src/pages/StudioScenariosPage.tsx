import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  BarChart2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  CornerDownRight,
  Edit3,
  ExternalLink,
  FileText,
  Filter,
  Folder,
  GitBranch,
  Globe,
  History,
  Home,
  Info,
  Layers,
  Link2,
  MoreHorizontal,
  MoreVertical,
  Network,
  Play,
  Plus,
  RefreshCw,
  Search,
  Server,
  Settings,
  Share2,
  ShieldCheck,
  Sliders,
  Target,
  Trash2,
  Workflow,
  X,
  XCircle,
} from 'lucide-react';
import type {
  HttpMethod,
  MatchInspectorEvaluationResult,
  ScenarioEnvironment,
  StudioApi,
  StudioEntityStatus,
  StudioMock,
  StudioProject,
  StudioRequestHistoryItem,
  StudioScenario,
  ScenarioIntegrationConfig,
} from '../types';
import {
  CopyableIdChip,
  EntityStatusBadge,
  HttpMethodBadge,
} from '../components/atoms/StudioBadges';
import { groupIntoTraceSessions, getEffectiveHost } from '../utils/tracing';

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

export const StudioScenariosPage: React.FC<StudioScenariosPageProps> = ({
  scenarios,
  projects,
  apis,
  mocks,
  history,
  selectedProjectId,
  selectedScenarioId,
  onSelectScenarioId,
  onSaveScenario,
  onDuplicateScenario,
  onDeleteScenario,
  onOpenNewMockForScenario,
  onEditMock,
  onDuplicateMock,
  onDeleteMock,
  onOpenMatchInspectorWithContext,
  onRunScenarioTest,
}) => {
  // Scenarios List State
  const [scenarioSearch, setScenarioSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState<string>(selectedProjectId || 'ALL');
  const [envFilter, setEnvFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modal State for Create / Edit Scenario
  const [showScenarioModal, setShowScenarioModal] = useState(false);
  const [editingScenario, setEditingScenario] = useState<StudioScenario | null>(null);
  const [modalName, setModalName] = useState('');
  const [modalDescription, setModalDescription] = useState('');
  const [modalProjectId, setModalProjectId] = useState('');
  const [modalEnv, setModalEnv] = useState<ScenarioEnvironment>('Staging');
  const [modalStatus, setModalStatus] = useState<StudioEntityStatus>('Ativo');
  const [modalTags, setModalTags] = useState('');

  // Scenario Detail Tabs State
  const [activeTab, setActiveTab] = useState<ScenarioDetailTab>('overview');
  const [integrationsViewMode, setIntegrationsViewMode] = useState<'diagram' | 'cards'>('diagram');
  const [scenarioMenuOpen, setScenarioMenuOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openMenuScenarioId, setOpenMenuScenarioId] = useState<string | null>(null);
  const [openMenuMockId, setOpenMenuMockId] = useState<string | null>(null);

  React.useEffect(() => {
    const handleOutsideClick = () => {
      setOpenMenuScenarioId(null);
      setOpenMenuMockId(null);
    };
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  // Overview & Mocks tab state
  const [mockSearch, setMockSearch] = useState('');
  const [mockPage, setMockPage] = useState(1);
  const [selectedMockIds, setSelectedMockIds] = useState<string[]>([]);

  // Tests tab state
  const [testEndpoint, setTestEndpoint] = useState('/pedidos');
  const [testHeaders, setTestHeaders] = useState<Array<{ key: string; value: string }>>([
    { key: 'Content-Type', value: 'application/json' },
  ]);
  const [testBodyJson, setTestBodyJson] = useState('{\n  "status": "CHECKOUT_INITIATED"\n}');
  const [runningTest, setRunningTest] = useState(false);
  const [testResult, setTestResult] = useState<MatchInspectorEvaluationResult | null>(null);

  // Settings tab state
  const [settingsName, setSettingsName] = useState('');
  const [settingsDescription, setSettingsDescription] = useState('');
  const [settingsStatus, setSettingsStatus] = useState<StudioEntityStatus>('Ativo');
  const [settingsEnvironment, setSettingsEnvironment] = useState<ScenarioEnvironment>('Staging');
  const [settingsTags, setSettingsTags] = useState<string[]>([]);
  const [settingsSavedToast, setSettingsSavedToast] = useState(false);

  // Current selected scenario from DB
  const currentScenario = useMemo(() => {
    if (!selectedScenarioId) return null;
    return scenarios.find((s) => s.id === selectedScenarioId) || null;
  }, [scenarios, selectedScenarioId]);

  const currentProject = useMemo(() => {
    if (!currentScenario) return null;
    return projects.find((p) => p.id === currentScenario.projectId) || null;
  }, [projects, currentScenario]);

  // Sync settings inputs when current scenario changes
  React.useEffect(() => {
    if (currentScenario) {
      setSettingsName(currentScenario.name);
      setSettingsDescription(currentScenario.description || '');
      setSettingsStatus(currentScenario.status || 'Ativo');
      setSettingsEnvironment(currentScenario.environment || 'Staging');
      setSettingsTags(currentScenario.tags || []);
    }
  }, [currentScenario]);

  // Real mocks belonging to this scenario
  const scenarioMocks = useMemo(() => {
    if (!currentScenario) return [];
    return mocks.filter((m) => m.scenarioId === currentScenario.id);
  }, [mocks, currentScenario]);

  // Integrations belonging to this scenario (either explicitly configured or derived from active mocks)
  const effectiveIntegrations = useMemo(() => {
    if (!currentScenario) return [];
    const list = [...(currentScenario.integrations || [])];

    // Automatically derive integration routes from mocks belonging to this scenario
    for (const mock of scenarioMocks) {
      const alreadyPresent = list.some(
        (i) => i.method === mock.method && i.endpoint === mock.endpoint
      );
      if (!alreadyPresent) {
        list.push({
          id: `integ_${mock.id}`,
          name: mock.name || `Integração ${mock.endpoint}`,
          originApiId: mock.originApiId || 'api_checkout',
          targetApiId: mock.targetApiId || 'api_payment',
          method: mock.method,
          endpoint: mock.endpoint,
          mode: 'MOCKED',
          resolutionStrategy: 'AUTOMATIC_MATCHING',
          directMockId: mock.id,
          propagateScenarioId: true,
          avgLatencyMs: 25,
        });
      }
    }
    return list;
  }, [currentScenario, scenarioMocks]);

  // Map parent integrations to their downstream sub-requests (e.g. Gateway -> Adquirente)
  const subRequestMap = useMemo(() => {
    const map: Record<string, ScenarioIntegrationConfig[]> = {};
    for (const integ of effectiveIntegrations) {
      const parent = effectiveIntegrations.find(
        (p) =>
          p.id !== integ.id &&
          (p.targetApiId === integ.originApiId || p.id === integ.originApiId)
      );
      if (parent) {
        if (!map[parent.id]) map[parent.id] = [];
        map[parent.id].push(integ);
      }
    }
    return map;
  }, [effectiveIntegrations]);

  // Primary integrations (directly invoked by the main app in test)
  const primaryIntegrations = useMemo(() => {
    return effectiveIntegrations.filter((integ) => {
      return !effectiveIntegrations.some(
        (p) =>
          p.id !== integ.id &&
          (p.targetApiId === integ.originApiId || p.id === integ.originApiId)
      );
    });
  }, [effectiveIntegrations]);

  // Filtered mocks in the Mocks tab
  const filteredMocks = useMemo(() => {
    return scenarioMocks.filter(
      (m) =>
        !mockSearch.trim() ||
        m.name.toLowerCase().includes(mockSearch.toLowerCase()) ||
        m.endpoint.toLowerCase().includes(mockSearch.toLowerCase()) ||
        (m.description || '').toLowerCase().includes(mockSearch.toLowerCase())
    );
  }, [scenarioMocks, mockSearch]);

  const visibleMocks = useMemo(() => {
    const start = (mockPage - 1) * 5;
    return filteredMocks.slice(start, start + 5);
  }, [filteredMocks, mockPage]);

  // Real history for this scenario
  const scenarioHistory = useMemo(() => {
    if (!currentScenario) return [];
    return history.filter((h) => h.scenarioId === currentScenario.id);
  }, [history, currentScenario]);

  const scenarioTraceSessions = useMemo(() => {
    return groupIntoTraceSessions(scenarioHistory);
  }, [scenarioHistory]);

  const [historyPage, setHistoryPage] = useState(1);
  const historyPageSize = 5;
  const totalHistoryPages = Math.max(1, Math.ceil(scenarioTraceSessions.length / historyPageSize));
  const paginatedScenarioTraces = useMemo(() => {
    const start = (historyPage - 1) * historyPageSize;
    return scenarioTraceSessions.slice(start, start + historyPageSize);
  }, [scenarioTraceSessions, historyPage]);

  const [expandedScenarioTraceIds, setExpandedScenarioTraceIds] = useState<Set<string>>(new Set());

  const toggleExpandScenarioTrace = (traceId: string) => {
    setExpandedScenarioTraceIds((prev) => {
      const next = new Set(prev);
      if (next.has(traceId)) {
        next.delete(traceId);
      } else {
        next.add(traceId);
      }
      return next;
    });
  };

  // Filtered scenarios for the Scenarios List view
  const filteredScenarios = useMemo(() => {
    return scenarios.filter((sc) => {
      const matchesSearch =
        !scenarioSearch.trim() ||
        sc.name.toLowerCase().includes(scenarioSearch.toLowerCase()) ||
        sc.id.toLowerCase().includes(scenarioSearch.toLowerCase()) ||
        (sc.description || '').toLowerCase().includes(scenarioSearch.toLowerCase()) ||
        (sc.tags || []).some((t) => t.toLowerCase().includes(scenarioSearch.toLowerCase()));

      const matchesProject = projectFilter === 'ALL' || sc.projectId === projectFilter;
      const matchesEnv = envFilter === 'ALL' || sc.environment === envFilter;
      const matchesStatus = statusFilter === 'ALL' || sc.status === statusFilter;

      return matchesSearch && matchesProject && matchesEnv && matchesStatus;
    });
  }, [scenarios, scenarioSearch, projectFilter, envFilter, statusFilter]);

  const handleCopyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const openCreateScenarioModal = () => {
    setEditingScenario(null);
    setModalName('');
    setModalDescription('');
    setModalProjectId(selectedProjectId && selectedProjectId !== 'ALL' ? selectedProjectId : '');
    setModalEnv('Staging');
    setModalStatus('Ativo');
    setModalTags('');
    setShowScenarioModal(true);
  };

  const openEditScenarioModal = (sc: StudioScenario) => {
    setEditingScenario(sc);
    setModalName(sc.name);
    setModalDescription(sc.description || '');
    setModalProjectId(sc.projectId || '');
    setModalEnv(sc.environment || 'Staging');
    setModalStatus(sc.status || 'Ativo');
    setModalTags((sc.tags || []).join(', '));
    setShowScenarioModal(true);
  };

  const handleScenarioModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalName.trim()) return;
    const tags = modalTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    await onSaveScenario(
      {
        name: modalName.trim(),
        description: modalDescription.trim(),
        projectId: modalProjectId || '',
        environment: modalEnv,
        status: modalStatus,
        tags,
      },
      editingScenario?.id
    );
    setShowScenarioModal(false);
  };

  const handleSaveSettingsSubmit = async () => {
    if (currentScenario) {
      await onSaveScenario(
        {
          name: settingsName,
          description: settingsDescription,
          status: settingsStatus,
          environment: settingsEnvironment,
          tags: settingsTags,
        },
        currentScenario.id
      );
      setSettingsSavedToast(true);
      setTimeout(() => setSettingsSavedToast(false), 2500);
    }
  };

  const handleTriggerScenarioTest = async () => {
    if (!currentScenario) return;
    setRunningTest(true);
    setTestResult(null);
    try {
      const integration = currentScenario.integrations?.[0];
      const res = await onRunScenarioTest({
        scenarioId: currentScenario.id,
        integrationId: integration?.id || 'int_test',
        method: integration?.method || 'POST',
        endpoint: testEndpoint,
        headers: {
          'X-Scenario-Id': currentScenario.id,
          ...Object.fromEntries(testHeaders.map((h) => [h.key, h.value])),
        },
        query: {},
        body: testBodyJson,
      });
      setTestResult(res);
    } finally {
      setRunningTest(false);
    }
  };

  // Render Modal for Creating / Editing Scenario
  const renderScenarioModal = () => (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 p-4 pt-[5vh] backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-lg rounded-xl bg-[#131822] border border-[#263142] shadow-2xl overflow-hidden mb-8">
        <div className="px-5 py-4 bg-[#0D1118] border-b border-[#222C3B] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#FF7A00]" />
            <h2 className="text-sm font-semibold text-white">
              {editingScenario ? 'Editar Cenário' : 'Novo Cenário'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowScenarioModal(false)}
            className="text-[#8E9BAE] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleScenarioModalSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
              Nome do Cenário *
            </label>
            <input
              type="text"
              required
              value={modalName}
              onChange={(e) => setModalName(e.target.value)}
              placeholder="Ex: cenario_checkout_pix"
              className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-[#242E3D] focus:border-[#FF7A00] text-xs text-white outline-none font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
              Descrição
            </label>
            <textarea
              rows={3}
              value={modalDescription}
              onChange={(e) => setModalDescription(e.target.value)}
              placeholder="Descreva o objetivo e fluxo de teste deste cenário..."
              className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-[#242E3D] focus:border-[#FF7A00] text-xs text-white outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                Projeto (Opcional)
              </label>
              <select
                value={modalProjectId}
                onChange={(e) => setModalProjectId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-[#242E3D] text-xs text-white outline-none cursor-pointer"
              >
                <option value="">Nenhum / Global (Sem Projeto)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                Ambiente
              </label>
              <select
                value={modalEnv}
                onChange={(e) => setModalEnv(e.target.value as ScenarioEnvironment)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-[#242E3D] text-xs text-white outline-none cursor-pointer"
              >
                <option value="Staging">Staging</option>
                <option value="Development">Development</option>
                <option value="QA">QA</option>
                <option value="Sandbox">Sandbox</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                Status
              </label>
              <select
                value={modalStatus}
                onChange={(e) => setModalStatus(e.target.value as StudioEntityStatus)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-[#242E3D] text-xs text-white outline-none cursor-pointer"
              >
                <option value="Ativo">Ativo</option>
                <option value="Pausado">Pausado</option>
                <option value="Inativo">Inativo</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                Tags (separadas por vírgula)
              </label>
              <input
                type="text"
                value={modalTags}
                onChange={(e) => setModalTags(e.target.value)}
                placeholder="pix, pagamentos, checkout"
                className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-[#242E3D] text-xs text-white outline-none"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#222C3B] flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowScenarioModal(false)}
              className="px-4 py-2 rounded-lg bg-[#1A2230] border border-[#2A3546] text-xs text-white cursor-pointer hover:bg-[#222C3D]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#FF850A] to-[#F26700] hover:from-[#FF9424] hover:to-[#FF7A00] text-xs font-semibold text-white cursor-pointer"
            >
              {editingScenario ? 'Salvar Alterações' : 'Criar Cenário'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  // =========================================================================
  // VIEW 1: SCENARIOS LIST (When no specific scenario is selected)
  // =========================================================================
  if (!currentScenario) {
    return (
      <div className="space-y-4 text-[#E8EDF2]">
        {/* Header with Title and Novo Cenário Button */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#FF7A00]/10 border border-[#FF7A00]/30 flex items-center justify-center text-[#FF7A00]">
                <Layers className="w-4 h-4" />
              </div>
              <h1 className="text-xl font-bold text-white tracking-tight">Cenários de Teste</h1>
            </div>
            <p className="text-xs text-[#94A0AE] mt-1">
              Gerencie e orquestre os cenários de simulação orientados a comportamento (Behavior-Driven Mocks).
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateScenarioModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-[#FF850A] to-[#F26700] hover:from-[#FF9424] hover:to-[#FF7A00] text-white font-semibold text-xs shadow-lg shadow-[#FF7A00]/20 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Novo Cenário</span>
          </button>
        </div>

        {/* Filters Bar */}
        <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[240px] flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-[#94A0AE] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={scenarioSearch}
                onChange={(e) => setScenarioSearch(e.target.value)}
                placeholder="Buscar por nome, ID ou tags..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#121822] border border-[#242F40] focus:border-[#FF7A00] text-xs text-white placeholder-[#7F8C9F] outline-none"
              />
            </div>

            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#121822] border border-[#242F40] text-xs text-white outline-none cursor-pointer"
            >
              <option value="ALL">Todos os Projetos</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={envFilter}
              onChange={(e) => setEnvFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#121822] border border-[#242F40] text-xs text-white outline-none cursor-pointer"
            >
              <option value="ALL">Todos os Ambientes</option>
              <option value="Staging">Staging</option>
              <option value="Development">Development</option>
              <option value="QA">QA</option>
              <option value="Sandbox">Sandbox</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#121822] border border-[#242F40] text-xs text-white outline-none cursor-pointer"
            >
              <option value="ALL">Todos os Status</option>
              <option value="Ativo">Ativo</option>
              <option value="Pausado">Pausado</option>
              <option value="Inativo">Inativo</option>
            </select>
          </div>

          <div className="text-xs text-[#94A0AE] font-mono">
            {filteredScenarios.length} {filteredScenarios.length === 1 ? 'cenário' : 'cenários'}
          </div>
        </div>

        {/* Scenarios Table or Empty State */}
        {filteredScenarios.length === 0 ? (
          <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-[#18202C] border border-[#243042] flex items-center justify-center mx-auto text-[#FF7A00]">
              <Layers className="w-7 h-7" />
            </div>
            <div className="max-w-md mx-auto">
              <h3 className="text-base font-bold text-white">Nenhum cenário cadastrado</h3>
              <p className="text-xs text-[#94A0AE] mt-1.5 leading-relaxed">
                Nenhum cenário foi encontrado no MongoDB local. Crie seu primeiro cenário para orquestrar mocks e simular integrações.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateScenarioModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-[#FF850A] to-[#F26700] hover:from-[#FF9424] hover:to-[#FF7A00] text-white font-semibold text-xs cursor-pointer shadow-lg shadow-[#FF7A00]/20"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Criar Primeiro Cenário</span>
            </button>
          </div>
        ) : (
          <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] overflow-hidden shadow-lg">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1C2534] bg-[#0A0E14] text-[11px] font-semibold text-[#94A0AE] uppercase tracking-wider">
                    <th className="py-3 px-4">Cenário</th>
                    <th className="py-3 px-4">Projeto</th>
                    <th className="py-3 px-4">Ambiente</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-center">Mocks</th>
                    <th className="py-3 px-4 text-center">Integrações</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#18202C] text-xs">
                  {filteredScenarios.map((sc) => {
                    const scenarioMocksCount = mocks.filter((m) => m.scenarioId === sc.id).length;
                    const prj = projects.find((p) => p.id === sc.projectId);
                    return (
                      <tr key={sc.id} className="hover:bg-[#131B26] transition-colors group">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => onSelectScenarioId(sc.id)}
                            className="font-bold text-white hover:text-[#FF7A00] text-left transition-colors cursor-pointer flex items-center gap-1.5 font-mono"
                          >
                            <span>{sc.name}</span>
                            <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity text-[#FF7A00]" />
                          </button>
                          {sc.description && (
                            <p className="text-[11px] text-[#94A0AE] truncate max-w-sm mt-0.5">
                              {sc.description}
                            </p>
                          )}
                          <div className="mt-1">
                            <CopyableIdChip value={sc.id} prefix="" />
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-[#C9D1D9] font-medium">
                            {prj?.name || sc.projectId || 'Geral'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#1A2230] text-[#94A0AE] border border-[#283548]">
                            {sc.environment || 'Staging'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <EntityStatusBadge status={sc.status} />
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-white font-mono">
                          {scenarioMocksCount}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-white font-mono">
                          {(sc.integrations || []).length}
                        </td>
                        <td
                          className="py-3 px-4 text-right relative"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenuScenarioId(
                                openMenuScenarioId === sc.id ? null : sc.id
                              )
                            }
                            title="Mais opções"
                            className="p-1.5 rounded-[4px] text-[#94A0AE] hover:text-[#E8EDF2] hover:bg-[#1C2530] transition-colors cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {openMenuScenarioId === sc.id && (
                            <div
                              className="absolute right-4 top-10 w-48 rounded-[8px] bg-[#161D29] border border-[#2A3546] shadow-2xl z-30 py-1.5 text-left text-xs"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuScenarioId(null);
                                  onSelectScenarioId(sc.id);
                                }}
                                className="w-full px-3 py-2 hover:bg-[#202938] text-[#E8EDF2] flex items-center gap-2 cursor-pointer font-medium"
                              >
                                <ArrowRight className="w-3.5 h-3.5 text-[#38BDF8]" />
                                <span>Ver Detalhes</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuScenarioId(null);
                                  openEditScenarioModal(sc);
                                }}
                                className="w-full px-3 py-2 hover:bg-[#202938] text-[#E8EDF2] flex items-center gap-2 cursor-pointer font-medium"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[#FF7A00]" />
                                <span>Editar Cenário</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuScenarioId(null);
                                  onDuplicateScenario(sc.id);
                                }}
                                className="w-full px-3 py-2 hover:bg-[#202938] text-[#E8EDF2] flex items-center gap-2 cursor-pointer font-medium"
                              >
                                <Copy className="w-3.5 h-3.5 text-[#94A0AE]" />
                                <span>Duplicar Cenário</span>
                              </button>
                              <div className="border-t border-[#2A3546] my-1" />
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuScenarioId(null);
                                  onDeleteScenario(sc.id);
                                }}
                                className="w-full px-3 py-2 hover:bg-[#202938] text-[#EF4444] flex items-center gap-2 cursor-pointer font-medium"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-[#EF4444]" />
                                <span>Excluir Cenário</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Modal for creating / editing scenario */}
        {showScenarioModal && renderScenarioModal()}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: SCENARIO DETAILS (When a specific scenario is selected)
  // =========================================================================
  return (
    <div className="space-y-3.5 text-[#E8EDF2]">
      {/* Top Breadcrumb Bar */}
      <div className="flex items-center justify-between text-xs text-[#94A0AE] px-1">
        <div className="flex items-center gap-2 flex-wrap">
          <Home className="w-3.5 h-3.5 text-[#94A0AE]" />
          <ChevronRight className="w-3.5 h-3.5 text-[#4B5563]" />
          <button
            type="button"
            onClick={() => onSelectScenarioId(null)}
            className="hover:text-white cursor-pointer inline-flex items-center gap-1 text-[#FF9F3D] font-medium"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>Voltar aos Cenários</span>
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-[#4B5563]" />
          <span className="text-[#C9D1D9]">{currentProject?.name || 'Geral'}</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#4B5563]" />
          <span className="font-semibold text-white font-mono">{currentScenario.name}</span>
        </div>

        {settingsSavedToast && (
          <div className="px-3 py-1 rounded-full bg-[#0D2818] border border-[#22C55E]/40 text-[#22C55E] text-xs font-medium flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Configurações do cenário atualizadas no MongoDB</span>
          </div>
        )}
      </div>

      {/* Main Scenario Header Card + Tabs Strip */}
      <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] px-5 pt-4 pb-0 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3.5">
          {/* Left Icon, Title, Status, Subtitle */}
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FF7A00]/10 border border-[#FF7A00]/30 flex items-center justify-center text-[#FF7A00] shrink-0 mt-0.5">
              <Layers className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-[20px] font-bold tracking-tight text-white leading-tight font-mono">
                  {currentScenario.name}
                </h1>
                <EntityStatusBadge status={currentScenario.status} />
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#1A2230] text-[#94A0AE] border border-[#283548]">
                  {currentScenario.environment || 'Staging'}
                </span>
              </div>
              <p className="text-xs text-[#94A0AE] mt-1">
                {currentScenario.description || 'Sem descrição cadastrada.'}
              </p>
            </div>
          </div>

          {/* Right Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('tests')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#131A24] hover:bg-[#1B2432] border border-[#263244] text-xs font-semibold text-[#E8EDF2] transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-[#FF7A00]" />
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
              onClick={() => onOpenNewMockForScenario(currentScenario.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#FF850A] to-[#F26700] hover:from-[#FF9424] hover:to-[#FF7A00] text-white font-semibold text-xs shadow-[0_4px_14px_rgba(255,122,0,0.3)] transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Novo Mock</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 border-t border-[#1C2534] pt-1 overflow-x-auto">
          {[
            { id: 'overview', label: 'Visão Geral', icon: FileText },
            { id: 'mocks', label: `Mocks (${scenarioMocks.length})`, icon: Layers },
            { id: 'integrations', label: `Integrações (${effectiveIntegrations.length})`, icon: Globe },
            { id: 'tests', label: 'Testes', icon: Play },
            { id: 'history', label: `Histórico (${scenarioHistory.length})`, icon: History },
            { id: 'settings', label: 'Configurações', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as ScenarioDetailTab)}
                className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'border-[#FF7A00] text-[#FF9F3D]'
                    : 'border-transparent text-[#94A0AE] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: VISÃO GERAL */}
      {/* ===================================================================== */}
      {activeTab === 'overview' && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            {/* Card 1: Informações do Cenário (8 cols) */}
            <div className="lg:col-span-8 rounded-xl bg-[#0D1219] border border-[#1E2736] p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-[#FF7A00]" />
                <h2 className="text-sm font-bold text-white">Informações do Cenário</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center pt-0.5">
                <div className="sm:col-span-6">
                  <span className="block text-[11px] text-[#94A0AE] mb-1">Cenário ID</span>
                  <CopyableIdChip value={currentScenario.id} prefix="" />
                </div>

                <div className="sm:col-span-3">
                  <span className="block text-[11px] text-[#94A0AE] mb-1">Projeto</span>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Folder className="w-3.5 h-3.5 text-[#94A0AE] shrink-0" />
                    <span className="truncate">{currentProject?.name || 'Geral'}</span>
                  </div>
                </div>

                <div className="sm:col-span-3">
                  <span className="block text-[11px] text-[#94A0AE] mb-1">Status</span>
                  <EntityStatusBadge status={currentScenario.status} />
                </div>
              </div>

              {/* Row 2: Descrição + Mini Counters */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center pt-3 border-t border-[#18202C]">
                <div className="sm:col-span-6">
                  <span className="block text-[11px] font-semibold text-[#C9D1D9] mb-1">
                    Descrição
                  </span>
                  <p className="text-xs text-[#94A0AE] leading-relaxed">
                    {currentScenario.description || 'Sem descrição cadastrada.'}
                  </p>
                </div>

                <div className="sm:col-span-6 grid grid-cols-4 gap-3 text-center border-l border-[#1C2534] pl-4">
                  <div>
                    <span className="block text-[10px] text-[#94A0AE] mb-0.5">APIs</span>
                    <span className="text-sm font-bold text-white font-mono">
                      {effectiveIntegrations.length}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#94A0AE] mb-0.5">Mocks</span>
                    <span className="text-sm font-bold text-white font-mono">
                      {scenarioMocks.length}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#94A0AE] mb-0.5">Criado em</span>
                    <span className="text-[11px] font-medium text-[#E8EDF2]">
                      {currentScenario.createdAt
                        ? new Date(currentScenario.createdAt).toLocaleDateString('pt-BR')
                        : '-'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#94A0AE] mb-0.5">Ambiente</span>
                    <span className="text-[11px] font-medium text-[#FF9F3D]">
                      {currentScenario.environment || 'Staging'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Row 3: Tags */}
              <div className="pt-3 border-t border-[#18202C]">
                <span className="block text-[11px] font-semibold text-[#C9D1D9] mb-1.5">Tags</span>
                <div className="flex flex-wrap gap-1.5">
                  {(currentScenario.tags || []).length === 0 && (
                    <span className="text-xs text-[#7F8C9F]">Nenhuma tag definida</span>
                  )}
                  {(currentScenario.tags || []).map((t, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#151D2A] border border-[#243042] text-xs text-[#C9D1D9]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Card 2: Resumo do Cenário (4 cols) */}
            <div className="lg:col-span-4 rounded-xl bg-[#0D1219] border border-[#1E2736] p-5 flex flex-col justify-between">
              <div className="flex items-center gap-2 mb-2">
                <BarChart2 className="w-4 h-4 text-[#FF7A00]" />
                <h2 className="text-sm font-bold text-white">Resumo do Cenário</h2>
              </div>

              <div className="divide-y divide-[#18202C] text-xs flex-1 flex flex-col justify-around">
                <div className="py-2 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 text-[#C9D1D9]">
                    <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                    <span>Mocks ativos</span>
                  </div>
                  <span className="text-sm font-bold text-white font-mono">
                    {scenarioMocks.filter((m) => m.status === 'Ativo').length}
                  </span>
                </div>

                <div className="py-2 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 text-[#C9D1D9]">
                    <Layers className="w-4 h-4 text-[#FF7A00]" />
                    <span>APIs integradas</span>
                  </div>
                  <span className="text-sm font-bold text-white font-mono">
                    {effectiveIntegrations.length}
                  </span>
                </div>

                <div className="py-2 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 text-[#C9D1D9]">
                    <ArrowUpDown className="w-4 h-4 text-[#FF7A00] rotate-90" />
                    <span>Execuções registradas</span>
                  </div>
                  <span className="text-sm font-bold text-white font-mono">
                    {scenarioHistory.length}
                  </span>
                </div>

                <div className="py-2 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 text-[#C9D1D9]">
                    <Target className="w-4 h-4 text-[#FF7A00]" />
                    <span>Taxa de match</span>
                  </div>
                  <span className="text-sm font-bold text-white font-mono">
                    {scenarioHistory.length > 0 ? '100%' : 'N/A'}
                  </span>
                </div>

                <div className="py-2 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 text-[#C9D1D9]">
                    <Clock className="w-4 h-4 text-[#FF7A00]" />
                    <span>Tempo médio (ms)</span>
                  </div>
                  <span className="text-sm font-bold text-white font-mono">
                    {scenarioHistory.length > 0
                      ? Math.round(
                          scenarioHistory.reduce((a, b) => a + (b.durationMs || 0), 0) /
                            scenarioHistory.length
                        )
                      : 0}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Mocks do Cenário Card */}
          <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#FF7A00]/10 border border-[#FF7A00]/30 flex items-center justify-center text-[#FF7A00]">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Mocks do Cenário ({scenarioMocks.length})
                  </h2>
                  <p className="text-xs text-[#94A0AE]">
                    Mocks configurados e salvos no MongoDB para este cenário.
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
                  onClick={() => onOpenNewMockForScenario(currentScenario.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#FF850A] to-[#F26700] text-white font-semibold text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Novo Mock</span>
                </button>
              </div>
            </div>

            {scenarioMocks.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#94A0AE] space-y-2">
                <p>Nenhum mock configurado para este cenário no MongoDB.</p>
                <button
                  type="button"
                  onClick={() => onOpenNewMockForScenario(currentScenario.id)}
                  className="px-3 py-1.5 rounded-lg bg-[#192230] border border-[#2B384C] text-[#FF9F3D] hover:text-white cursor-pointer"
                >
                  + Cadastrar Primeiro Mock
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-y border-[#1C2534] text-[11px] font-semibold text-[#94A0AE]">
                      <th className="py-2.5 px-3">Mock</th>
                      <th className="py-2.5 px-3">Método</th>
                      <th className="py-2.5 px-3">Endpoint</th>
                      <th className="py-2.5 px-3">Prioridade / Score</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#18202C] text-xs">
                    {visibleMocks.map((mock) => (
                      <tr key={mock.id} className="hover:bg-[#131B26]/80 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-white font-mono">{mock.name}</div>
                          {mock.description && (
                            <div className="text-[11px] text-[#94A0AE] truncate max-w-xs">
                              {mock.description}
                            </div>
                          )}
                          <div className="mt-0.5">
                            <CopyableIdChip value={mock.id} prefix="" />
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <HttpMethodBadge method={mock.method} />
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#E8EDF2]">{mock.endpoint}</td>
                        <td className="py-2.5 px-3 font-bold text-white font-mono">
                          {mock.priority ?? 50}
                        </td>
                        <td className="py-2.5 px-3">
                          <EntityStatusBadge status={mock.status} />
                        </td>
                        <td
                          className="py-2.5 px-3 text-right relative"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenuMockId(
                                openMenuMockId === mock.id ? null : mock.id
                              )
                            }
                            title="Mais opções"
                            className="p-1.5 rounded-[4px] text-[#94A0AE] hover:text-[#E8EDF2] hover:bg-[#1C2530] transition-colors cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {openMenuMockId === mock.id && (
                            <div
                              className="absolute right-3 top-9 w-48 rounded-[8px] bg-[#161D29] border border-[#2A3546] shadow-2xl z-30 py-1.5 text-left text-xs"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuMockId(null);
                                  onOpenMatchInspectorWithContext(
                                    currentScenario.id,
                                    mock.targetApiId
                                  );
                                }}
                                className="w-full px-3 py-2 hover:bg-[#202938] text-[#E8EDF2] flex items-center gap-2 cursor-pointer font-medium"
                              >
                                <Play className="w-3.5 h-3.5 text-[#FF7A00]" />
                                <span>Testar no Inspector</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuMockId(null);
                                  onEditMock(mock);
                                }}
                                className="w-full px-3 py-2 hover:bg-[#202938] text-[#E8EDF2] flex items-center gap-2 cursor-pointer font-medium"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[#38BDF8]" />
                                <span>Editar Mock</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuMockId(null);
                                  onDuplicateMock(mock.id);
                                }}
                                className="w-full px-3 py-2 hover:bg-[#202938] text-[#E8EDF2] flex items-center gap-2 cursor-pointer font-medium"
                              >
                                <Copy className="w-3.5 h-3.5 text-[#94A0AE]" />
                                <span>Duplicar Mock</span>
                              </button>
                              <div className="border-t border-[#2A3546] my-1" />
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuMockId(null);
                                  onDeleteMock(mock.id);
                                }}
                                className="w-full px-3 py-2 hover:bg-[#202938] text-[#EF4444] flex items-center gap-2 cursor-pointer font-medium"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-[#EF4444]" />
                                <span>Excluir Mock</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: MOCKS */}
      {/* ===================================================================== */}
      {activeTab === 'mocks' && (
        <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">
                Mocks do Cenário ({scenarioMocks.length})
              </h2>
              <p className="text-xs text-[#94A0AE] mt-0.5">
                Mocks vinculados a este cenário no MongoDB.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewMockForScenario(currentScenario.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#FF850A] to-[#F26700] text-white font-semibold text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Novo Mock</span>
            </button>
          </div>

          {scenarioMocks.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#94A0AE] space-y-3">
              <Layers className="w-10 h-10 text-[#FF7A00]/40 mx-auto" />
              <p>Nenhum mock cadastrado neste cenário.</p>
              <button
                type="button"
                onClick={() => onOpenNewMockForScenario(currentScenario.id)}
                className="px-4 py-2 rounded-lg bg-[#192230] border border-[#2B384C] text-[#FF9F3D] hover:text-white cursor-pointer"
              >
                + Adicionar Mock
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-y border-[#1C2534] text-[11px] font-semibold text-[#94A0AE]">
                    <th className="py-2.5 px-3">Mock</th>
                    <th className="py-2.5 px-3">API Destino (targetApiId)</th>
                    <th className="py-2.5 px-3">Método</th>
                    <th className="py-2.5 px-3">Endpoint</th>
                    <th className="py-2.5 px-3">Prioridade</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#18202C] text-xs">
                  {scenarioMocks.map((m) => {
                    const targetApi = apis.find((a) => a.id === m.targetApiId);
                    return (
                    <tr key={m.id} className="hover:bg-[#131B26]/80 transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-white font-mono">{m.name}</div>
                        {m.description && (
                          <div className="text-[11px] text-[#94A0AE] truncate max-w-xs">
                            {m.description}
                          </div>
                        )}
                        <div className="mt-0.5">
                          <CopyableIdChip value={m.id} prefix="" />
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-white">
                          {targetApi?.name || m.targetApiId}
                        </div>
                        <div className="font-mono text-[11px] text-[#FFB366] mt-0.5">
                          targetApiId: <strong>{m.targetApiId}</strong>
                        </div>
                        {m.originApiId && (
                          <div className="text-[10px] text-[#94A0AE] mt-0.5 font-mono">
                            origem: {m.originApiId}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <HttpMethodBadge method={m.method} />
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[#E8EDF2]">{m.endpoint}</td>
                      <td className="py-2.5 px-3 font-bold text-white font-mono">{m.priority}</td>
                      <td className="py-2.5 px-3">
                        <EntityStatusBadge status={m.status} />
                      </td>
                      <td
                        className="py-2.5 px-3 text-right relative"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuMockId(openMenuMockId === m.id ? null : m.id)
                          }
                          title="Mais opções"
                          className="p-1.5 rounded-[4px] text-[#94A0AE] hover:text-[#E8EDF2] hover:bg-[#1C2530] transition-colors cursor-pointer"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {openMenuMockId === m.id && (
                          <div
                            className="absolute right-3 top-9 w-48 rounded-[8px] bg-[#161D29] border border-[#2A3546] shadow-2xl z-30 py-1.5 text-left text-xs"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuMockId(null);
                                onEditMock(m);
                              }}
                              className="w-full px-3 py-2 hover:bg-[#202938] text-[#E8EDF2] flex items-center gap-2 cursor-pointer font-medium"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#38BDF8]" />
                              <span>Editar Mock</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuMockId(null);
                                onDuplicateMock(m.id);
                              }}
                              className="w-full px-3 py-2 hover:bg-[#202938] text-[#E8EDF2] flex items-center gap-2 cursor-pointer font-medium"
                            >
                              <Copy className="w-3.5 h-3.5 text-[#94A0AE]" />
                              <span>Duplicar Mock</span>
                            </button>
                            <div className="border-t border-[#2A3546] my-1" />
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuMockId(null);
                                onDeleteMock(m.id);
                              }}
                              className="w-full px-3 py-2 hover:bg-[#202938] text-[#EF4444] flex items-center gap-2 cursor-pointer font-medium"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-[#EF4444]" />
                              <span>Excluir Mock</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )})}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: INTEGRAÇÕES (DIAGRAMA & CARDS) */}
      {/* ===================================================================== */}
      {activeTab === 'integrations' && (
        <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1E2736]">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Workflow className="w-5 h-5 text-[#FF7A00]" />
                <span>Integrações do Cenário ({effectiveIntegrations.length})</span>
              </h2>
              <p className="text-xs text-[#94A0AE] mt-0.5">
                Topologia e fluxo das integrações interceptadas durante este cenário.
              </p>
            </div>

            {/* View Switcher: Diagram vs Cards */}
            <div className="flex items-center gap-1 p-1 bg-[#121822] rounded-lg border border-[#242F40]">
              <button
                type="button"
                onClick={() => setIntegrationsViewMode('diagram')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  integrationsViewMode === 'diagram'
                    ? 'bg-[#FF7A00] text-[#0B0E13]'
                    : 'text-[#94A0AE] hover:text-white'
                }`}
              >
                <Workflow className="w-3.5 h-3.5" />
                <span>Diagrama de Fluxo</span>
              </button>
              <button
                type="button"
                onClick={() => setIntegrationsViewMode('cards')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  integrationsViewMode === 'cards'
                    ? 'bg-[#FF7A00] text-[#0B0E13]'
                    : 'text-[#94A0AE] hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Lista em Cards</span>
              </button>
            </div>
          </div>

          {effectiveIntegrations.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#94A0AE] space-y-2">
              <Globe className="w-10 h-10 text-[#FF7A00]/40 mx-auto" />
              <p>Nenhuma integração configurada para este cenário.</p>
            </div>
          ) : integrationsViewMode === 'diagram' ? (
            /* ================================================================= */
            /* DIAGRAMA INTERATIVO DE FLUXO MULTI-HOP */
            /* ================================================================= */
            <div className="space-y-4">
              {/* Diagram Legend */}
              <div className="flex flex-wrap items-center gap-4 px-4 py-2.5 rounded-lg bg-[#111722] border border-[#1E2736] text-[11px]">
                <span className="font-semibold text-white text-xs">Legenda do Fluxo:</span>
                <div className="flex items-center gap-1.5 text-[#4ADE80]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" />
                  <span>Mock Interceptado (Short-Circuit)</span>
                </div>
                <div className="flex items-center gap-1.5 text-[#60A5FA]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6]" />
                  <span>Chamada Real (Passthrough)</span>
                </div>
                <div className="flex items-center gap-1.5 text-[#FBBF24]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                  <span>Repasse de Cenário (Downstream Multi-Hop)</span>
                </div>
              </div>

              {/* Architecture Canvas */}
              <div className="p-6 rounded-xl bg-[#090D14] border border-[#1C2534] overflow-x-auto min-w-[750px]">
                <div className="flex items-center justify-between gap-6 relative">
                  {/* Step 1: Client Node */}
                  <div className="w-48 shrink-0 p-3.5 rounded-xl bg-[#111722] border border-[#242F40] shadow-md space-y-2 text-center">
                    <div className="w-8 h-8 rounded-lg bg-[#FF7A00]/15 text-[#FF7A00] flex items-center justify-center mx-auto">
                      <Globe className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">Cliente / Test Runner</div>
                      <div className="text-[10px] text-[#94A0AE]">Inbound HTTP Request</div>
                    </div>
                    <div className="px-2 py-1 rounded bg-[#0A0E15] border border-[#1E2736] text-[10px] font-mono text-[#FF9F3D] truncate">
                      X-Scenario-Id: {currentScenario.id}
                    </div>
                  </div>

                  {/* Flow Arrow to Inbound App */}
                  <div className="flex flex-col items-center shrink-0">
                    <ArrowRight className="w-5 h-5 text-[#FF7A00]" />
                    <span className="text-[10px] font-mono text-[#94A0AE]">ingress</span>
                  </div>

                  {/* Step 2: Main Inbound Service */}
                  <div className="w-52 shrink-0 p-3.5 rounded-xl bg-[#141B28] border-2 border-[#FF7A00]/60 shadow-lg space-y-2 text-center">
                    <div className="w-8 h-8 rounded-lg bg-[#FF7A00] text-[#0B0E13] flex items-center justify-center mx-auto">
                      <Server className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">App em Teste</div>
                      <div className="text-[10px] text-[#94A0AE]">Orquestrador Inbound</div>
                    </div>
                    <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-[#22C55E]/15 text-[#4ADE80] border border-[#22C55E]/30">
                      Mock Proxy Ativo (:8085)
                    </span>
                  </div>

                  {/* Flow Arrow to Outbound Integrations */}
                  <div className="flex flex-col items-center shrink-0">
                    <ArrowRight className="w-5 h-5 text-[#FF7A00]" />
                    <span className="text-[10px] font-mono text-[#94A0AE]">egress</span>
                  </div>

                  {/* Step 3: Outbound Integrations (Parallel Primary Branches) */}
                  <div className="flex-1 space-y-3.5 min-w-[360px]">
                    {primaryIntegrations.map((integ, index) => {
                      const isMock = integ.mode === 'MOCKED';
                      const isPropagated = integ.propagateScenarioId;
                      const subRequests = subRequestMap[integ.id] || [];

                      return (
                        <div key={integ.id} className="space-y-2">
                          {/* Primary Integration Card */}
                          <div
                            className={`p-3.5 rounded-xl border transition-all ${
                              isMock
                                ? 'bg-[#081810] border-[#22C55E]/50 shadow-[0_0_15px_rgba(34,197,94,0.1)]'
                                : isPropagated
                                ? 'bg-[#1C1608] border-[#F59E0B]/60 shadow-[0_0_15px_rgba(245,158,11,0.08)]'
                                : 'bg-[#0C1524] border-[#3B82F6]/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold bg-white/10 text-white font-mono">
                                  0{index + 1}
                                </span>
                                <span className="text-xs font-bold text-white truncate max-w-[220px]">
                                  {integ.name}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {subRequests.length > 0 && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FF7A00]/20 text-[#FF9F3D] border border-[#FF7A00]/30 whitespace-nowrap">
                                    {subRequests.length} {subRequests.length === 1 ? 'Sub-request' : 'Sub-requests'}
                                  </span>
                                )}
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    isMock
                                      ? 'bg-[#22C55E]/20 text-[#4ADE80]'
                                      : isPropagated
                                      ? 'bg-[#F59E0B]/20 text-[#FBBF24]'
                                      : 'bg-[#3B82F6]/20 text-[#60A5FA]'
                                  }`}
                                >
                                  {isMock
                                    ? 'MOCK INTERCEPTADO'
                                    : isPropagated
                                    ? 'REPASSA CENÁRIO (MULTI-HOP)'
                                    : 'CHAMADA REAL'}
                                </span>
                              </div>
                            </div>

                            <div className="mt-2 flex items-center justify-between gap-3 text-xs font-mono">
                              <div className="flex items-center gap-1.5 truncate">
                                <HttpMethodBadge method={integ.method} />
                                <span className="text-[#E8EDF2] truncate">{integ.endpoint}</span>
                              </div>

                              <div className="flex items-center gap-2 text-[11px] shrink-0">
                                {integ.directMockId && (
                                  <span className="text-[#FF850A] font-bold">
                                    ID: {integ.directMockId}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenMatchInspectorWithContext(
                                      currentScenario.id,
                                      integ.targetApiId || integ.id
                                    )
                                  }
                                  className="text-[#94A0AE] hover:text-white underline cursor-pointer"
                                >
                                  Match Inspector
                                </button>
                              </div>
                            </div>

                            {/* Multi-Hop Downstream Indicator */}
                            {isPropagated && (
                              <div className="mt-2.5 pt-2 border-t border-[#F59E0B]/30 flex items-center justify-between text-[11px] text-[#FBBF24]">
                                <div className="flex items-center gap-2">
                                  <GitBranch className="w-3.5 h-3.5 text-[#FF7A00]" />
                                  <span>
                                    Propaga <strong>X-Scenario-Id</strong> para sub-chamadas downstream
                                  </span>
                                </div>
                                <span className="text-[10px] font-mono text-[#94A0AE]">
                                  Destino: {integ.targetApiId}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Visual Downstream Sub-requests Branch (Cascade from Parent Gateway) */}
                          {subRequests.length > 0 && (
                            <div className="pl-6 pt-1 space-y-2 relative before:content-[''] before:absolute before:left-3 before:top-0 before:bottom-4 before:w-0.5 before:bg-gradient-to-b before:from-[#F59E0B] before:to-[#22C55E]/50">
                              {subRequests.map((sub, sIdx) => {
                                const isSubMock = sub.mode === 'MOCKED';
                                return (
                                  <div
                                    key={sub.id}
                                    className={`p-3 rounded-xl border relative shadow-md transition-all ${
                                      isSubMock
                                        ? 'bg-[#07170E] border-[#22C55E]/60 shadow-[0_0_12px_rgba(34,197,94,0.12)]'
                                        : 'bg-[#091322] border-[#3B82F6]/50'
                                    }`}
                                  >
                                    {/* Branch connector hook */}
                                    <div className="absolute -left-3 top-4 w-3 h-0.5 bg-[#F59E0B]" />

                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2">
                                        <div className="w-4 h-4 rounded bg-[#FF7A00]/20 text-[#FF7A00] flex items-center justify-center">
                                          <CornerDownRight className="w-3 h-3 stroke-[2.5]" />
                                        </div>
                                        <span className="text-xs font-bold text-white truncate max-w-[220px]">
                                          {sub.name}
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-1.5">
                                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#FF7A00]/15 text-[#FF9F3D] font-mono whitespace-nowrap">
                                          Nível 2 Downstream
                                        </span>
                                        <span
                                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                            isSubMock
                                              ? 'bg-[#22C55E]/20 text-[#4ADE80]'
                                              : 'bg-[#3B82F6]/20 text-[#60A5FA]'
                                          }`}
                                        >
                                          {isSubMock ? 'MOCK DOWNSTREAM' : 'CHAMADA REAL'}
                                        </span>
                                      </div>
                                    </div>

                                    <div className="mt-2 flex items-center justify-between gap-2 text-xs font-mono">
                                      <div className="flex items-center gap-1.5 truncate">
                                        <HttpMethodBadge method={sub.method} />
                                        <span className="text-[#E8EDF2] font-semibold truncate">
                                          {sub.endpoint}
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-2 text-[11px] shrink-0">
                                        {sub.directMockId && (
                                          <span className="text-[#FF850A] font-bold">
                                            ID: {sub.directMockId}
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onOpenMatchInspectorWithContext(
                                              currentScenario.id,
                                              sub.targetApiId || sub.id
                                            )
                                          }
                                          className="text-[#94A0AE] hover:text-white underline cursor-pointer"
                                        >
                                          Match Inspector
                                        </button>
                                      </div>
                                    </div>

                                    <div className="mt-2 pt-1.5 border-t border-[#1C2534] flex items-center justify-between text-[10px] text-[#94A0AE]">
                                      <span>
                                        Origem: <strong className="text-[#E8EDF2]">{sub.originApiId}</strong> → Destino: <strong className="text-[#E8EDF2]">{sub.targetApiId}</strong>
                                      </span>
                                      <span className="font-mono">Latência: ~{sub.avgLatencyMs}ms</span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* ================================================================= */
            /* LISTA EM CARDS (HIERÁRQUICA COM SUB-REQUESTS) */
            /* ================================================================= */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {primaryIntegrations.map((integ) => {
                const subRequests = subRequestMap[integ.id] || [];
                return (
                  <div
                    key={integ.id}
                    className="p-4 rounded-xl bg-[#111722] border border-[#222E40] hover:border-[#2C3B52] transition-colors space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white text-xs truncate">{integ.name}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          integ.mode === 'MOCKED'
                            ? 'bg-[#052E16] text-[#4ADE80] border border-[#22C55E]/40'
                            : integ.propagateScenarioId
                            ? 'bg-[#291804] text-[#FBBF24] border border-[#F59E0B]/40'
                            : 'bg-[#172554] text-[#60A5FA] border border-[#3B82F6]/40'
                        }`}
                      >
                        {integ.mode === 'MOCKED'
                          ? 'MOCK INTERCEPTADO'
                          : integ.propagateScenarioId
                          ? 'REPASSA CENÁRIO'
                          : 'CHAMADA REAL'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 font-mono text-xs bg-[#0B0F15] p-2 rounded-lg border border-[#1A2332]">
                      <HttpMethodBadge method={integ.method} />
                      <span className="text-[#C9D1D9] truncate font-medium">{integ.endpoint}</span>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[11px] text-[#94A0AE]">
                      <div className="flex items-center gap-1.5 truncate">
                        <span>Destino:</span>
                        <span className="font-semibold text-white">
                          {apis.find((a) => a.id === integ.targetApiId)?.name || integ.targetApiId}
                        </span>
                        <span className="font-mono text-[10px] text-[#FFB366] bg-[#1F170B] px-1.5 py-0.5 rounded border border-[#FF7A00]/30 font-semibold">
                          targetApiId: {integ.targetApiId}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onOpenMatchInspectorWithContext(
                            currentScenario.id,
                            integ.targetApiId || integ.id
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF9F3D] hover:text-[#FFB266] cursor-pointer"
                      >
                        <Sliders className="w-3 h-3" />
                        <span>Testar no Inspector</span>
                      </button>
                    </div>

                    {/* Sub-requests Downstream inside Card */}
                    {subRequests.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-[#1F2A3A] space-y-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FBBF24]">
                          <CornerDownRight className="w-3.5 h-3.5 text-[#FF7A00]" />
                          <span>Sub-requests Downstream ({subRequests.length})</span>
                        </div>

                        <div className="space-y-1.5 pl-3 border-l-2 border-[#FF7A00]/40">
                          {subRequests.map((sub) => (
                            <div
                              key={sub.id}
                              className="p-2 rounded-lg bg-[#0C121B] border border-[#1F2C3F] flex items-center justify-between text-xs"
                            >
                              <div className="flex items-center gap-2 font-mono">
                                <HttpMethodBadge method={sub.method} />
                                <span className="text-white font-medium">{sub.endpoint}</span>
                              </div>
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#052E16] text-[#4ADE80] border border-[#22C55E]/40">
                                {sub.directMockId || 'MOCK'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: TESTES */}
      {/* ===================================================================== */}
      {activeTab === 'tests' && (
        <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">Executar Teste no Cenário</h2>
              <p className="text-xs text-[#94A0AE] mt-0.5">
                Simule uma requisição com o cabeçalho X-Scenario-Id ativo e avalie a resposta.
              </p>
            </div>
            <button
              type="button"
              disabled={runningTest}
              onClick={handleTriggerScenarioTest}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-[#FF850A] to-[#F26700] text-white font-semibold text-xs cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{runningTest ? 'Executando...' : 'Disparar Teste'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#C4CDD8] mb-1">Endpoint</label>
                <input
                  type="text"
                  value={testEndpoint}
                  onChange={(e) => setTestEndpoint(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#111722] border border-[#242F40] text-xs text-white font-mono outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                  Corpo da Requisição (JSON)
                </label>
                <textarea
                  rows={6}
                  value={testBodyJson}
                  onChange={(e) => setTestBodyJson(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#111722] border border-[#242F40] text-xs text-white font-mono outline-none"
                />
              </div>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                Resultado da Simulação
              </label>
              <div className="h-44 rounded-lg bg-[#0A0D13] border border-[#1C2534] p-3 overflow-auto font-mono text-xs text-[#C9D1D9]">
                {testResult ? (
                  <pre>{JSON.stringify(testResult, null, 2)}</pre>
                ) : (
                  <span className="text-[#64748B]">
                    Clique em &quot;Disparar Teste&quot; para enviar a requisição de teste.
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: HISTÓRICO */}
      {/* ===================================================================== */}
      {activeTab === 'history' && (
        <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>Histórico de Execuções</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-[#1F2937] text-[#9BA6B5] font-mono">
                  {scenarioTraceSessions.length} fluxos / {scenarioHistory.length} requisições
                </span>
              </h2>
              <p className="text-xs text-[#94A0AE] mt-0.5">
                Execuções agrupadas ponta a ponta por Trace ID (isoladas contra concorrência).
              </p>
            </div>
          </div>

          {scenarioTraceSessions.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#94A0AE] space-y-2">
              <History className="w-10 h-10 text-[#FF7A00]/40 mx-auto" />
              <p>Nenhuma execução registrada para este cenário no MongoDB.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {paginatedScenarioTraces.map((session) => {
                const isExpanded = expandedScenarioTraceIds.has(session.traceId);
                const hasMoreSteps = session.steps.length > 1;
                const visibleSteps = isExpanded ? session.steps : [session.steps[0]];

                return (
                  <div
                    key={session.traceId}
                    className="rounded-xl bg-[#111722] border border-[#222E40] overflow-hidden"
                  >
                    {/* Trace Header */}
                    <div
                      onClick={() => toggleExpandScenarioTrace(session.traceId)}
                      className="px-4 py-2.5 bg-[#141C2B] border-b border-[#1E2736] flex flex-wrap items-center justify-between gap-2.5 text-xs cursor-pointer hover:bg-[#18212F] transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#FF850A] bg-[#2D1A0E] px-2.5 py-1 rounded-lg border border-[#FF7A00]/40">
                          <GitBranch className="w-3.5 h-3.5" />
                          {session.traceId}
                        </span>
                        <span className="text-[#64748B] text-[11px] font-mono">
                          {new Date(session.startedAt).toLocaleString('pt-BR')}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        {session.status === 'SUCCESS' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#052E16] text-[#4ADE80] border border-[#22C55E]/40">
                            SUCESSO
                          </span>
                        ) : session.status === 'ERROR' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#450A0A] text-[#F87171] border border-[#EF4444]/40">
                            ERRO
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#451A03] text-[#FBBF24] border border-[#F59E0B]/40">
                            PARCIAL
                          </span>
                        )}
                        <span className="text-[#9BA6B5]">{session.totalSteps} etapas</span>
                        <span className="text-[#64748B]">•</span>
                        <span className="text-[#4ADE80] font-semibold">{session.mockedCount} mocks</span>
                        <span className="text-[#64748B]">•</span>
                        <span className="text-[#60A5FA] font-semibold">{session.realCount} reais</span>
                        <span className="text-[#64748B]">•</span>
                        <span className="text-[#D0D7E2]">{session.durationMs} ms</span>

                        {hasMoreSteps && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleExpandScenarioTrace(session.traceId);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF850A] hover:text-[#FFA033] ml-1 bg-[#201A15] px-2 py-0.5 rounded border border-[#FF7A00]/30 transition-colors"
                          >
                            {isExpanded ? (
                              <>
                                <ChevronUp className="w-3.5 h-3.5" />
                                <span>Recolher</span>
                              </>
                            ) : (
                              <>
                                <ChevronDown className="w-3.5 h-3.5" />
                                <span>Ver todas ({session.totalSteps})</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Steps Tree */}
                    <div className="p-3 divide-y divide-[#1A2332] space-y-1 text-xs">
                      {(() => {
                        let stepCounter = 0;
                        return visibleSteps.map((item, idx) => {
                          const isMocked =
                            item.executionMode === 'MOCKED' ||
                            item.matchingResult === 'MATCHED' ||
                            Boolean(item.selectedMockId);
                          const isReal =
                            item.executionMode === 'REAL_CALL' ||
                            item.matchingResult === 'REAL_CALL' ||
                            (!isMocked && item.executionMode !== 'INBOUND_ENTRY');

                          const prevStep = idx > 0 ? visibleSteps[idx - 1] : null;
                          const isPrevMocked = prevStep
                            ? prevStep.executionMode === 'MOCKED' ||
                              prevStep.matchingResult === 'MATCHED' ||
                              Boolean(prevStep.selectedMockId)
                            : false;

                          const isSubCandidate =
                            Boolean(item.parentEndpoint) ||
                            item.endpoint === '/v1/adquirente/autorizar' ||
                            item.originApiId === 'api_pagamento' ||
                            item.integrationId === 'int_adquirente';

                          // A mock can NEVER have a sub-request! Only a real API call can have downstream sub-requests.
                          const showAsSubRequest = isSubCandidate && !isPrevMocked;
                          if (!showAsSubRequest) {
                            stepCounter += 1;
                          }

                          return (
                            <div
                              key={item.id}
                              className={`pt-2 pb-2 px-3 rounded-lg flex flex-wrap items-center justify-between gap-2.5 transition-all hover:bg-[#161F2E] ${
                                showAsSubRequest ? 'ml-6 border-l-2 border-l-[#FF7A00]/60' : ''
                              }`}
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                {showAsSubRequest ? (
                                  <CornerDownRight className="w-3.5 h-3.5 text-[#FF7A00] shrink-0" />
                                ) : (
                                  <span className="w-5 h-5 rounded-full bg-[#1F2937] text-[10px] font-bold text-[#9BA6B5] flex items-center justify-center shrink-0">
                                    {stepCounter}
                                  </span>
                                )}

                                <HttpMethodBadge method={item.method} />
                                {isReal && (
                                  <span className="text-[#9BA6B5] text-[11px] font-mono font-normal bg-[#18212F] px-1.5 py-0.5 rounded border border-[#26354A]">
                                    {getEffectiveHost(item)}
                                  </span>
                                )}
                                <span className="font-mono font-medium text-white text-[12px]">
                                  {item.endpoint}
                                </span>

                                {isMocked ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#052E16] text-[#4ADE80] border border-[#22C55E]/40 whitespace-nowrap">
                                    <CheckCircle2 className="w-3 h-3 text-[#22C55E]" />
                                    MOCKADO {item.selectedMockId ? `(${item.selectedMockId})` : ''}
                                  </span>
                                ) : isReal ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#172554] text-[#60A5FA] border border-[#3B82F6]/40 whitespace-nowrap">
                                    <Globe className="w-3 h-3 text-[#60A5FA]" />
                                    API REAL
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#2E1065] text-[#C084FC] border border-[#A855F7]/40 whitespace-nowrap">
                                    <ArrowRight className="w-3 h-3 text-[#C084FC]" />
                                    ENTRADA
                                  </span>
                                )}

                                {showAsSubRequest && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/40 whitespace-nowrap">
                                    SUB-REQ
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-3 font-mono text-[11px] text-[#9BA6B5]">
                                <span>HTTP {item.httpStatus}</span>
                                <span className="tabular-nums">{item.durationMs} ms</span>
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                );
              })}

              {/* Pagination Controls */}
              {scenarioTraceSessions.length > historyPageSize && (
                <div className="pt-2 flex items-center justify-between text-xs text-[#94A0AE]">
                  <span>
                    Exibindo {(historyPage - 1) * historyPageSize + 1} a{' '}
                    {Math.min(historyPage * historyPageSize, scenarioTraceSessions.length)} de{' '}
                    {scenarioTraceSessions.length} fluxos
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                      disabled={historyPage === 1}
                      className="px-2.5 py-1 rounded bg-[#161D29] border border-[#242E3D] text-[#C4CDD8] disabled:opacity-40"
                    >
                      Anterior
                    </button>
                    <span className="px-2 font-mono text-white">
                      {historyPage} / {totalHistoryPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))}
                      disabled={historyPage === totalHistoryPages}
                      className="px-2.5 py-1 rounded bg-[#161D29] border border-[#242E3D] text-[#C4CDD8] disabled:opacity-40"
                    >
                      Próximo
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 6: CONFIGURAÇÕES */}
      {/* ===================================================================== */}
      {activeTab === 'settings' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] p-5 space-y-4">
            <h2 className="text-base font-bold text-white">Configurações do Cenário</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                  Nome do Cenário
                </label>
                <input
                  type="text"
                  value={settingsName}
                  onChange={(e) => setSettingsName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#111722] border border-[#242F40] text-xs text-white font-mono outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C4CDD8] mb-1">Ambiente</label>
                <select
                  value={settingsEnvironment}
                  onChange={(e) => setSettingsEnvironment(e.target.value as ScenarioEnvironment)}
                  className="w-full px-3 py-2 rounded-lg bg-[#111722] border border-[#242F40] text-xs text-white outline-none cursor-pointer"
                >
                  <option value="Staging">Staging</option>
                  <option value="Development">Development</option>
                  <option value="QA">QA</option>
                  <option value="Sandbox">Sandbox</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#C4CDD8] mb-1">Descrição</label>
                <textarea
                  rows={3}
                  value={settingsDescription}
                  onChange={(e) => setSettingsDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#111722] border border-[#242F40] text-xs text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C4CDD8] mb-1">Status</label>
                <select
                  value={settingsStatus}
                  onChange={(e) => setSettingsStatus(e.target.value as StudioEntityStatus)}
                  className="w-full px-3 py-2 rounded-lg bg-[#111722] border border-[#242F40] text-xs text-white outline-none cursor-pointer"
                >
                  <option value="Ativo">Ativo</option>
                  <option value="Pausado">Pausado</option>
                  <option value="Inativo">Inativo</option>
                </select>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#0D1219] border border-[#1E2736] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onDeleteScenario(currentScenario.id);
                onSelectScenarioId(null);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2A1215] hover:bg-[#3B181C] border border-[#EF4444]/50 text-xs font-semibold text-[#F87171] transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Excluir cenário</span>
            </button>

            <button
              type="button"
              onClick={handleSaveSettingsSubmit}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-gradient-to-r from-[#FF850A] to-[#F26700] hover:from-[#FF9424] hover:to-[#FF7A00] text-white font-bold text-xs shadow-[0_4px_14px_rgba(255,122,0,0.3)] transition-all cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>Salvar configurações no MongoDB</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
