import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Box,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  CornerDownRight,
  FileCode2,
  GitBranch,
  Globe,
  History,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Search,
  SlidersHorizontal,
  Unlock,
  X,
} from 'lucide-react';
import type {
  StudioApi,
  StudioProject,
  StudioRequestHistoryItem,
  StudioScenario,
  StudioTraceSession,
} from '../types';
import {
  HttpMethodBadge,
  HttpStatusBadge,
} from '../components/atoms/StudioBadges';
import { groupIntoTraceSessions, getEffectiveHost } from '../utils/tracing';

interface StudioRequestHistoryPageProps {
  history: StudioRequestHistoryItem[];
  projects: StudioProject[];
  scenarios: StudioScenario[];
  apis: StudioApi[];
  selectedProjectId: string;
  onRefresh: () => void;
  onInspectInMatchInspector: (scenarioId: string, integrationId: string) => void;
}

export const StudioRequestHistoryPage: React.FC<StudioRequestHistoryPageProps> = ({
  history,
  projects,
  scenarios,
  onInspectInMatchInspector,
}) => {
  const [viewMode, setViewMode] = useState<'traces' | 'flat'>('traces');
  const [search, setSearch] = useState('');
  const [traceIdFilter, setTraceIdFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [scenarioFilter, setScenarioFilter] = useState<string>('ALL');
  const [integrationFilter, setIntegrationFilter] = useState<string>('ALL');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Detail panel is closed by default. User clicks an item to open it.
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(null);
  const [expandedTraceIds, setExpandedTraceIds] = useState<Set<string>>(new Set());

  const isDynamicParameterMatch = (item: StudioRequestHistoryItem) => {
    return (
      item.resolutionStrategy === 'DYNAMIC_RULES' ||
      (typeof item.score === 'number' && item.score > 0) ||
      Boolean(
        item.diagnosticSummary &&
          /din[aâ]mico|regras|crit[eé]rios|pts/i.test(item.diagnosticSummary)
      )
    );
  };

  const toggleExpandTrace = (traceId: string) => {
    setExpandedTraceIds((prev) => {
      const next = new Set(prev);
      if (next.has(traceId)) {
        next.delete(traceId);
      } else {
        next.add(traceId);
      }
      return next;
    });
  };

  // Pagination state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const [activeDetailTab, setActiveDetailTab] = useState<
    'request' | 'response' | 'matching'
  >('request');
  const [headersOpen, setHeadersOpen] = useState(true);
  const [bodyOpen, setBodyOpen] = useState(true);
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);
  const [copiedTraceId, setCopiedTraceId] = useState<string | null>(null);
  const [isPanelExpanded, setIsPanelExpanded] = useState(false);

  // Close slide-over on ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedItemId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const getEffectiveScheme = (item: StudioRequestHistoryItem): 'https' | 'http' => {
    if (item.scheme) return item.scheme.toLowerCase() === 'https' ? 'https' : 'http';
    const protoHeader =
      item.requestHeaders?.['x-forwarded-proto'] ||
      item.requestHeaders?.['X-Forwarded-Proto'];
    if (protoHeader?.toLowerCase() === 'https') return 'https';
    if (item.host?.includes(':443') || item.endpoint?.startsWith('https://')) return 'https';
    return 'http';
  };

  const getEffectiveProtocol = (item: StudioRequestHistoryItem): string => {
    if (item.protocol) return item.protocol;
    const scheme = getEffectiveScheme(item);
    return scheme === 'https' ? 'HTTP/2' : 'HTTP/1.1';
  };

  const getFullUrl = (item: StudioRequestHistoryItem): string => {
    const scheme = getEffectiveScheme(item);
    const host = getEffectiveHost(item);
    const ep = item.endpoint.startsWith('/') ? item.endpoint : `/${item.endpoint}`;
    return `${scheme}://${host}${ep}`;
  };

  const ProtocolBadge: React.FC<{ item: StudioRequestHistoryItem; showProto?: boolean }> = ({
    item,
    showProto = false,
  }) => {
    const scheme = getEffectiveScheme(item);
    const proto = getEffectiveProtocol(item);
    const isHttps = scheme === 'https';

    return (
      <span
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold tracking-tight shrink-0 ${
          isHttps
            ? 'bg-[#064E3B] text-[#34D399] border border-[#059669]/60 shadow-xs shadow-[#059669]/20'
            : 'bg-[#1E293B] text-[#94A3B8] border border-[#334155]/60'
        }`}
        title={`Protocolo: ${isHttps ? 'HTTPS Seguro (TLS)' : 'HTTP Padrão'} • ${proto}`}
      >
        {isHttps ? <Lock className="w-2.5 h-2.5 text-[#34D399]" /> : <Unlock className="w-2.5 h-2.5 text-[#94A3B8]" />}
        <span>{isHttps ? 'HTTPS' : 'HTTP'}</span>
        {showProto && <span className="opacity-75 font-mono text-[9px]">({proto})</span>}
      </span>
    );
  };

  // Reset page to 1 whenever any filter or view mode changes
  useEffect(() => {
    setCurrentPage(1);
  }, [
    search,
    traceIdFilter,
    projectFilter,
    scenarioFilter,
    integrationFilter,
    methodFilter,
    statusFilter,
    viewMode,
  ]);

  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      const matchesProject =
        projectFilter === 'ALL' || item.projectId === projectFilter;
      const matchesScenario =
        scenarioFilter === 'ALL' || item.scenarioId === scenarioFilter;
      const matchesIntegration =
        integrationFilter === 'ALL' ||
        item.integrationId === integrationFilter ||
        item.integrationShortLabel === integrationFilter;
      const matchesMethod =
        methodFilter === 'ALL' || item.method === methodFilter;
      const matchesStatus =
        statusFilter === 'ALL' || String(item.httpStatus) === statusFilter;
      const matchesTrace =
        !traceIdFilter.trim() ||
        (item.traceId || '').toLowerCase().includes(traceIdFilter.toLowerCase()) ||
        (item.executionId || '').toLowerCase().includes(traceIdFilter.toLowerCase());
      const matchesSearch =
        !search.trim() ||
        item.endpoint.toLowerCase().includes(search.toLowerCase()) ||
        (item.selectedMockName || '').toLowerCase().includes(search.toLowerCase()) ||
        item.scenarioId.toLowerCase().includes(search.toLowerCase()) ||
        (item.traceId || '').toLowerCase().includes(search.toLowerCase()) ||
        (item.executionId || '').toLowerCase().includes(search.toLowerCase());

      return (
        matchesProject &&
        matchesScenario &&
        matchesIntegration &&
        matchesMethod &&
        matchesStatus &&
        matchesTrace &&
        matchesSearch
      );
    });
  }, [
    history,
    projectFilter,
    scenarioFilter,
    integrationFilter,
    methodFilter,
    statusFilter,
    traceIdFilter,
    search,
  ]);

  const traceSessions = useMemo(() => {
    return groupIntoTraceSessions(filteredHistory);
  }, [filteredHistory]);

  // Paginated items
  const totalItems = viewMode === 'traces' ? traceSessions.length : filteredHistory.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  const paginatedTraces = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return traceSessions.slice(start, start + pageSize);
  }, [traceSessions, currentPage, pageSize]);

  const paginatedHistory = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredHistory.slice(start, start + pageSize);
  }, [filteredHistory, currentPage, pageSize]);

  // Active detail record (null if panel closed)
  const activeRecord = useMemo(() => {
    if (!selectedItemId) return null;
    return filteredHistory.find((h) => h.id === selectedItemId) || null;
  }, [selectedItemId, filteredHistory]);

  const isDetailOpen = Boolean(activeRecord);

  const handleCopyEndpoint = (endpoint: string) => {
    navigator.clipboard?.writeText(endpoint).catch(() => {});
    setCopiedEndpoint(true);
    setTimeout(() => setCopiedEndpoint(false), 1400);
  };

  const handleCopyTraceId = (tid: string) => {
    navigator.clipboard?.writeText(tid).catch(() => {});
    setCopiedTraceId(tid);
    setTimeout(() => setCopiedTraceId(null), 1400);
  };

  const [copiedRequestBody, setCopiedRequestBody] = useState(false);
  const [copiedResponseBody, setCopiedResponseBody] = useState(false);

  const formatJsonString = (val: string | undefined | null): string => {
    if (!val || !val.trim()) return '';
    try {
      const parsed = JSON.parse(val);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return val;
    }
  };

  const formattedRequestBody = useMemo(() => {
    return formatJsonString(activeRecord?.requestBody);
  }, [activeRecord?.requestBody]);

  const formattedResponseBody = useMemo(() => {
    return formatJsonString(activeRecord?.responseBody);
  }, [activeRecord?.responseBody]);

  const requestBodyLines = useMemo(() => {
    return formattedRequestBody ? formattedRequestBody.split('\n') : [];
  }, [formattedRequestBody]);

  const responseBodyLines = useMemo(() => {
    return formattedResponseBody ? formattedResponseBody.split('\n') : [];
  }, [formattedResponseBody]);

  const handleCopyRequestBody = () => {
    if (!formattedRequestBody) return;
    navigator.clipboard?.writeText(formattedRequestBody).catch(() => {});
    setCopiedRequestBody(true);
    setTimeout(() => setCopiedRequestBody(false), 1400);
  };

  const handleCopyResponseBody = () => {
    if (!formattedResponseBody) return;
    navigator.clipboard?.writeText(formattedResponseBody).catch(() => {});
    setCopiedResponseBody(true);
    setTimeout(() => setCopiedResponseBody(false), 1400);
  };

  // Pagination helper: generate page numbers to display
  const pageNumbers = useMemo(() => {
    const pages: (number | 'ellipsis')[] = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('ellipsis');
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (currentPage < totalPages - 2) pages.push('ellipsis');
      pages.push(totalPages);
    }
    return pages;
  }, [currentPage, totalPages]);

  const hasActiveFilters = Boolean(
    search.trim() ||
      traceIdFilter.trim() ||
      projectFilter !== 'ALL' ||
      scenarioFilter !== 'ALL' ||
      integrationFilter !== 'ALL' ||
      methodFilter !== 'ALL' ||
      statusFilter !== 'ALL'
  );

  const handleResetFilters = () => {
    setSearch('');
    setTraceIdFilter('');
    setProjectFilter('ALL');
    setScenarioFilter('ALL');
    setIntegrationFilter('ALL');
    setMethodFilter('ALL');
    setStatusFilter('ALL');
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-[#FF7A00]">
            <History className="w-8 h-8 stroke-[2.2]" />
          </div>
          <div>
            <h1 className="text-[24px] font-bold text-white tracking-tight leading-tight">
              Histórico de Requisições
            </h1>
            <p className="text-[13px] text-[#9BA6B5]">
              Rastreamento ponta a ponta e auditoria com isolamento de concorrência por X-Trace-Id.
            </p>
          </div>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center p-1 rounded-xl bg-[#11161F] border border-[#242E3D]">
          <button
            type="button"
            onClick={() => {
              setViewMode('traces');
              setCurrentPage(1);
            }}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              viewMode === 'traces'
                ? 'bg-[#FF7A00] text-black shadow-md'
                : 'text-[#9BA6B5] hover:text-white'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>Fluxos por Trace ({traceSessions.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('flat');
              setCurrentPage(1);
            }}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              viewMode === 'flat'
                ? 'bg-[#FF7A00] text-black shadow-md'
                : 'text-[#9BA6B5] hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Lista Plana ({filteredHistory.length})</span>
          </button>
        </div>
      </div>

      {/* Organized Filter Toolbar */}
      <div className="rounded-xl bg-[#11161F] border border-[#202937] p-3 space-y-2.5 shadow-sm">
        {/* Row 1: Search & Tracing */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Main Search */}
          <div className="relative flex-1 min-w-[260px]">
            <Search className="w-3.5 h-3.5 text-[#8E9BAE] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por endpoint, mock, cenário..."
              className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-[#0D1117] border border-[#242E3D] focus:border-[#FF7A00] text-white placeholder-[#64748B] outline-none text-xs transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8E9BAE] hover:text-white text-xs"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Trace ID Filter */}
          <div className="relative w-full sm:w-[260px]">
            <GitBranch className="w-3.5 h-3.5 text-[#FF7A00] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={traceIdFilter}
              onChange={(e) => setTraceIdFilter(e.target.value)}
              placeholder="Filtrar por Trace ID..."
              className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-[#0D1117] border border-[#242E3D] focus:border-[#FF7A00] text-white placeholder-[#64748B] text-xs font-mono outline-none transition-colors"
            />
            {traceIdFilter && (
              <button
                type="button"
                onClick={() => setTraceIdFilter('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8E9BAE] hover:text-white text-xs"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Clear Filters Button */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#F87171] hover:text-white bg-[#450A0A]/40 hover:bg-[#450A0A] border border-[#EF4444]/40 transition-colors whitespace-nowrap"
              title="Limpar todos os filtros ativos"
            >
              <X className="w-3.5 h-3.5" />
              <span>Limpar filtros</span>
            </button>
          )}
        </div>

        {/* Row 2: Categorical Selectors */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1C2432] text-xs">
          <div className="flex items-center gap-1.5 text-[#8E9BAE] mr-1 text-[11px] uppercase tracking-wider font-semibold">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF7A00]" />
            <span>Filtros:</span>
          </div>

          {/* Projeto */}
          <div className="flex items-center bg-[#0D1117] rounded-lg border border-[#242E3D] hover:border-[#2D3748] px-2.5 py-1 transition-colors">
            <span className="text-[#8E9BAE] text-[11px] mr-1.5 font-medium">Projeto:</span>
            <div className="relative">
              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                aria-label="Filtrar por projeto"
                className="appearance-none pr-5 bg-transparent text-white font-medium text-xs outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-[#11161F]">Todos</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#11161F]">
                    {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-[#8E9BAE] absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Cenário */}
          <div className="flex items-center bg-[#0D1117] rounded-lg border border-[#242E3D] hover:border-[#2D3748] px-2.5 py-1 transition-colors">
            <span className="text-[#8E9BAE] text-[11px] mr-1.5 font-medium">Cenário:</span>
            <div className="relative">
              <select
                value={scenarioFilter}
                onChange={(e) => setScenarioFilter(e.target.value)}
                aria-label="Filtrar por cenário"
                className="appearance-none pr-5 bg-transparent text-white font-medium text-xs outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-[#11161F]">Todos</option>
                {scenarios.map((sc) => (
                  <option key={sc.id} value={sc.id} className="bg-[#11161F]">
                    {sc.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-[#8E9BAE] absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Integração */}
          <div className="flex items-center bg-[#0D1117] rounded-lg border border-[#242E3D] hover:border-[#2D3748] px-2.5 py-1 transition-colors">
            <span className="text-[#8E9BAE] text-[11px] mr-1.5 font-medium">Integração:</span>
            <div className="relative">
              <select
                value={integrationFilter}
                onChange={(e) => setIntegrationFilter(e.target.value)}
                aria-label="Filtrar por integração"
                className="appearance-none pr-5 bg-transparent text-white font-medium text-xs outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-[#11161F]">Todas</option>
                <option value="E-com → Cliente" className="bg-[#11161F]">E-com → Cliente</option>
                <option value="Cliente" className="bg-[#11161F]">Cliente</option>
                <option value="Pagamento" className="bg-[#11161F]">Pagamento</option>
                <option value="Pedido" className="bg-[#11161F]">Pedido</option>
                <option value="Catálogo" className="bg-[#11161F]">Catálogo</option>
                <option value="Entrega" className="bg-[#11161F]">Entrega</option>
              </select>
              <ChevronDown className="w-3 h-3 text-[#8E9BAE] absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Método */}
          <div className="flex items-center bg-[#0D1117] rounded-lg border border-[#242E3D] hover:border-[#2D3748] px-2.5 py-1 transition-colors">
            <span className="text-[#8E9BAE] text-[11px] mr-1.5 font-medium">Método:</span>
            <div className="relative">
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                aria-label="Filtrar por método"
                className="appearance-none pr-5 bg-transparent text-white font-medium text-xs outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-[#11161F]">Todos</option>
                <option value="POST" className="bg-[#11161F]">POST</option>
                <option value="GET" className="bg-[#11161F]">GET</option>
                <option value="PUT" className="bg-[#11161F]">PUT</option>
                <option value="DELETE" className="bg-[#11161F]">DELETE</option>
              </select>
              <ChevronDown className="w-3 h-3 text-[#8E9BAE] absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Status */}
          <div className="flex items-center bg-[#0D1117] rounded-lg border border-[#242E3D] hover:border-[#2D3748] px-2.5 py-1 transition-colors">
            <span className="text-[#8E9BAE] text-[11px] mr-1.5 font-medium">Status:</span>
            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filtrar por status"
                className="appearance-none pr-5 bg-transparent text-white font-medium text-xs outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-[#11161F]">Todos</option>
                <option value="200" className="bg-[#11161F]">200 OK</option>
                <option value="201" className="bg-[#11161F]">201 Created</option>
                <option value="400" className="bg-[#11161F]">400 Bad Request</option>
                <option value="404" className="bg-[#11161F]">404 Not Found</option>
                <option value="422" className="bg-[#11161F]">422 Unprocessable</option>
                <option value="500" className="bg-[#11161F]">500 Error</option>
              </select>
              <ChevronDown className="w-3 h-3 text-[#8E9BAE] absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Layout: List/Cards (Always full 100% width, no horizontal squeeze) */}
      <div className="w-full">
        {/* VIEW 1: TRACES GROUPED VIEW */}
        {viewMode === 'traces' ? (
          <div className="space-y-3 min-h-[550px]">
            {traceSessions.length === 0 ? (
              <div className="rounded-[12px] bg-[#11161F] border border-[#202937] p-12 text-center text-xs text-[#8E9BAE] space-y-2">
                <GitBranch className="w-10 h-10 text-[#FF7A00]/40 mx-auto" />
                <p className="text-sm font-semibold text-white">Nenhum fluxo de trace encontrado</p>
                <p>Nenhuma requisição corresponde aos filtros aplicados.</p>
              </div>
            ) : (
              paginatedTraces.map((session) => {
                const isSessionSelected =
                  session.steps.some((s) => s.id === activeRecord?.id) ||
                  selectedTraceId === session.traceId;
                const isExpanded = expandedTraceIds.has(session.traceId);
                const hasMoreSteps = session.steps.length > 1;
                const visibleSteps = isExpanded ? session.steps : [session.steps[0]];

                return (
                  <div
                    key={session.traceId}
                    className={`rounded-[12px] border transition-all overflow-hidden ${
                      isSessionSelected
                        ? 'bg-[#131924] border-[#FF7A00]/60 shadow-lg shadow-[#FF7A00]/5'
                        : 'bg-[#11161F] border-[#202937] hover:border-[#2D3748]'
                    }`}
                  >
                    {/* Session Card Header */}
                    <div
                      onClick={() => {
                        setSelectedTraceId(session.traceId);
                        toggleExpandTrace(session.traceId);
                      }}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2734] cursor-pointer bg-[#141B26] hover:bg-[#18212F] transition-colors"
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#FF850A] bg-[#2D1A0E] px-2.5 py-1 rounded-lg border border-[#FF7A00]/40">
                          <GitBranch className="w-3.5 h-3.5" />
                          {session.traceId}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopyTraceId(session.traceId);
                          }}
                          className="p-1 rounded bg-[#1C2432] hover:bg-[#253042] border border-[#2B3648] text-[#9BA6B5] hover:text-white"
                          title="Copiar Trace ID"
                        >
                          {copiedTraceId === session.traceId ? (
                            <Check className="w-3 h-3 text-[#22C55E]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>

                        {session.scenarioId && (
                          <span className="font-mono text-[11px] text-[#A5B4FC] bg-[#1E1B4B] px-2 py-0.5 rounded border border-[#6366F1]/40">
                            Cenário: {session.scenarioId}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs">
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

                        <span className="text-[#9BA6B5] text-[11px] tabular-nums">
                          {session.totalSteps} etapas • {session.durationMs} ms
                        </span>
                        <span className="text-[#64748B] text-[11px]">
                          {new Date(session.startedAt).toLocaleTimeString('pt-BR')}
                        </span>

                        {hasMoreSteps && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleExpandTrace(session.traceId);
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

                    {/* Step Timeline / Tree */}
                    <div className="p-3 divide-y divide-[#1A222E] space-y-1 text-xs">
                      {(() => {
                        let stepCounter = 0;
                        return visibleSteps.map((step, idx) => {
                          const isStepSelected = activeRecord?.id === step.id;
                          const isMocked =
                            step.executionMode === 'MOCKED' ||
                            step.matchingResult === 'MATCHED' ||
                            Boolean(step.selectedMockId);
                          const isReal =
                            step.executionMode === 'REAL_CALL' ||
                            step.matchingResult === 'REAL_CALL' ||
                            (!isMocked && step.executionMode !== 'INBOUND_ENTRY');

                          const prevStep = idx > 0 ? visibleSteps[idx - 1] : null;
                          const isPrevMocked = prevStep
                            ? prevStep.executionMode === 'MOCKED' ||
                              prevStep.matchingResult === 'MATCHED' ||
                              Boolean(prevStep.selectedMockId)
                            : false;

                          const isSubCandidate =
                            Boolean(step.parentEndpoint) ||
                            step.endpoint === '/v1/adquirente/autorizar' ||
                            step.originApiId === 'api_pagamento' ||
                            step.integrationId === 'int_adquirente';

                          // A mock can NEVER have a sub-request! Only a real API call can have downstream sub-requests.
                          const showAsSubRequest = isSubCandidate && !isPrevMocked;
                          if (!showAsSubRequest) {
                            stepCounter += 1;
                          }

                          return (
                            <div
                              key={step.id}
                              onClick={() => {
                                setSelectedTraceId(session.traceId);
                                setSelectedItemId((prev) => (prev === step.id ? null : step.id));
                              }}
                              className={`pt-2 pb-2 px-3 rounded-lg flex flex-wrap items-center justify-between gap-2.5 transition-all cursor-pointer ${
                                isStepSelected
                                  ? 'bg-gradient-to-r from-[#2D1A0E] via-[#211815] to-[#161B25] border border-[#FF7A00]/40'
                                  : 'hover:bg-[#161F2E]'
                              } ${showAsSubRequest ? 'ml-6 border-l-2 border-l-[#FF7A00]/60' : ''}`}
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                {showAsSubRequest ? (
                                  <CornerDownRight className="w-3.5 h-3.5 text-[#FF7A00] shrink-0" />
                                ) : (
                                  <span className="w-5 h-5 rounded-full bg-[#1F2937] text-[10px] font-bold text-[#9BA6B5] flex items-center justify-center shrink-0">
                                    {stepCounter}
                                  </span>
                                )}

                                <HttpMethodBadge method={step.method} />
                                <ProtocolBadge item={step} />

                                {getEffectiveHost(step) && (
                                  <span className="text-[#9BA6B5] text-[11px] font-mono font-normal bg-[#18212F] px-1.5 py-0.5 rounded border border-[#26354A]">
                                    {getEffectiveHost(step)}
                                  </span>
                                )}

                                <span className="font-mono text-white font-medium text-[12px]">
                                  {step.endpoint}
                                </span>

                                {isMocked ? (
                                  isDynamicParameterMatch(step) ? (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#022c22] text-[#34d399] border border-[#10b981]/50 whitespace-nowrap shadow-sm shadow-[#10b981]/20">
                                      <SlidersHorizontal className="w-3 h-3 text-[#34d399]" />
                                      MATCH POR PARÂMETROS ({step.score ?? 30} pts)
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1e1b4b] text-[#a5b4fc] border border-[#6366f1]/40 whitespace-nowrap">
                                      <CheckCircle2 className="w-3 h-3 text-[#818cf8]" />
                                      MOCK PADRÃO / FALLBACK (0 pts)
                                    </span>
                                  )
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

                                {isMocked && (step.selectedMockName || step.selectedMockId) && (
                                  <span
                                    className="text-[#FF850A] font-mono font-semibold text-[11px] bg-[#251A10] px-1.5 py-0.5 rounded border border-[#FF7A00]/30 max-w-[180px] truncate"
                                    title={step.selectedMockName || step.selectedMockId}
                                  >
                                    {step.selectedMockName || step.selectedMockId}
                                  </span>
                                )}

                                {showAsSubRequest && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/40 whitespace-nowrap">
                                    SUB-REQ
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-3 font-mono text-[11px] text-[#9BA6B5]">
                                <HttpStatusBadge status={step.httpStatus} />
                                <span className="tabular-nums">{step.durationMs} ms</span>
                                <span className="text-[10px] text-[#FF850A]">
                                  {isStepSelected ? 'Fechar' : 'Detalhes →'}
                                </span>
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                );
              })
            )}

            {/* Pagination Bar for Traces View */}
            {traceSessions.length > 0 && (
              <div className="rounded-[12px] bg-[#11161F] border border-[#202937] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#9BA6B5]">
                <div className="flex items-center gap-2">
                  <span>
                    Exibindo{' '}
                    <span className="font-semibold text-white">
                      {(currentPage - 1) * pageSize + 1}
                    </span>{' '}
                    a{' '}
                    <span className="font-semibold text-white">
                      {Math.min(currentPage * pageSize, traceSessions.length)}
                    </span>{' '}
                    de{' '}
                    <span className="font-semibold text-white">
                      {traceSessions.length}
                    </span>{' '}
                    fluxos
                  </span>

                  <span className="text-[#374151]">|</span>

                  <span className="text-xs">Por página:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="bg-[#161D29] border border-[#242E3D] text-white px-2 py-1 rounded text-xs outline-none cursor-pointer"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="px-2.5 py-1 rounded-[6px] bg-[#161D29] border border-[#242E3D] flex items-center gap-1 text-[#C4CDD8] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#202838] transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Anterior</span>
                  </button>

                  {pageNumbers.map((p, idx) =>
                    p === 'ellipsis' ? (
                      <span key={`ell_${idx}`} className="px-1 text-[#64748B]">
                        ...
                      </span>
                    ) : (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setCurrentPage(p)}
                        className={`w-7 h-7 rounded-[6px] text-[11px] font-semibold flex items-center justify-center transition-all ${
                          currentPage === p
                            ? 'bg-[#2D1A0E] border border-[#FF7A00] text-white shadow-sm'
                            : 'bg-[#161D29] border border-[#242E3D] text-[#C4CDD8] hover:bg-[#202838]'
                        }`}
                      >
                        {p}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="px-2.5 py-1 rounded-[6px] bg-[#161D29] border border-[#242E3D] flex items-center gap-1 text-[#C4CDD8] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#202838] transition-colors"
                  >
                    <span>Próximo</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* VIEW 2: FLAT TABLE VIEW */
          <div className="rounded-[12px] bg-[#11161F] border border-[#202937] overflow-hidden flex flex-col justify-between min-h-[550px] transition-all">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1E2734] text-[11px] font-medium text-[#8E9BAE]">
                    <th className="py-3 pl-3.5 pr-2 font-medium whitespace-nowrap">
                      Data e hora ↓
                    </th>
                    <th className="py-3 px-2 font-medium">Trace ID</th>
                    <th className="py-3 px-2 font-medium">Origem</th>
                    <th className="py-3 px-2 font-medium">Método</th>
                    <th className="py-3 px-2 font-medium">Endpoint</th>
                    <th className="py-3 px-2 font-medium">Status</th>
                    <th className="py-3 px-2 font-medium">Mock Utilizado</th>
                    <th className="py-3 px-2 font-medium">Cenário</th>
                    <th className="py-3 px-2 font-medium text-right">Tempo</th>
                    <th className="py-3 pl-1 pr-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A222E] text-[12px]">
                  {paginatedHistory.map((item) => {
                    const isSelected = activeRecord?.id === item.id;
                    const isMocked =
                      item.executionMode === 'MOCKED' ||
                      item.matchingResult === 'MATCHED' ||
                      Boolean(item.selectedMockId);
                    const isReal =
                      item.executionMode === 'REAL_CALL' ||
                      item.matchingResult === 'REAL_CALL' ||
                      (!isMocked && item.executionMode !== 'INBOUND_ENTRY');
                    const isSubRequest =
                      item.endpoint === '/v1/adquirente/autorizar' ||
                      item.originApiId === 'api_pagamento' ||
                      item.integrationId === 'int_adquirente';

                    return (
                      <tr
                        key={item.id}
                        onClick={() =>
                          setSelectedItemId((prev) => (prev === item.id ? null : item.id))
                        }
                        className={`transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-gradient-to-r from-[#2D1A0E] via-[#211815] to-[#161B25]'
                            : 'hover:bg-[#161D29]'
                        }`}
                      >
                        <td className="py-3 pl-3.5 pr-2 text-[#D0D7E2] tabular-nums whitespace-nowrap text-[11px]">
                          {item.formattedTimestamp ||
                            new Date(item.timestamp).toLocaleString('pt-BR')}
                        </td>
                        <td className="py-3 px-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setTraceIdFilter(item.traceId || item.executionId || '');
                            }}
                            className="font-mono text-[10px] text-[#FF850A] bg-[#2D1A0E] px-1.5 py-0.5 rounded border border-[#FF7A00]/30 hover:border-[#FF7A00] truncate max-w-[100px] inline-block"
                            title="Filtrar por este trace"
                          >
                            {item.traceId || item.executionId || '-'}
                          </button>
                        </td>
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-1">
                            {isMocked ? (
                              isDynamicParameterMatch(item) ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#022c22] text-[#34d399] border border-[#10b981]/50 whitespace-nowrap shadow-sm shadow-[#10b981]/20">
                                  <SlidersHorizontal className="w-3 h-3 text-[#34d399]" />
                                  MATCH POR REGRAS ({item.score ?? 30} pts)
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1e1b4b] text-[#a5b4fc] border border-[#6366f1]/40 whitespace-nowrap">
                                  <CheckCircle2 className="w-3 h-3 text-[#818cf8]" />
                                  MOCK PADRÃO (0 pts)
                                </span>
                              )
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
                            {isSubRequest && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/40 whitespace-nowrap">
                                SUB-REQ
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-1.5">
                            <HttpMethodBadge method={item.method} />
                            <ProtocolBadge item={item} />
                          </div>
                        </td>
                        <td className="py-3 px-2 text-white font-medium truncate max-w-[240px] font-mono text-[11px]">
                          <div className="flex items-center gap-1.5">
                            {isSubRequest && (
                              <CornerDownRight className="w-3.5 h-3.5 text-[#FF7A00] shrink-0" />
                            )}
                            {getEffectiveHost(item) && (
                              <span className="text-[#8E9BAE] text-[10px] bg-[#161D29] px-1.5 py-0.5 rounded border border-[#242E3D]">
                                {getEffectiveHost(item)}
                              </span>
                            )}
                            <span className="truncate">{item.endpoint}</span>
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <HttpStatusBadge status={item.httpStatus} />
                        </td>
                        <td className="py-3 px-2 truncate max-w-[180px]">
                          {isMocked ? (
                            <div className="flex flex-col">
                              <span className="font-mono text-[11px] font-bold text-[#FF850A] truncate">
                                {item.selectedMockName || item.selectedMockId || 'mock_ativo'}
                              </span>
                              {isDynamicParameterMatch(item) ? (
                                <span className="text-[10px] text-[#34d399] font-medium flex items-center gap-1">
                                  <SlidersHorizontal className="w-2.5 h-2.5 shrink-0" />
                                  <span>Filtro de payload/headers</span>
                                </span>
                              ) : (
                                <span className="text-[10px] text-[#818cf8] font-medium">
                                  Mock default do endpoint
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#64748B] italic">
                              — (Sem Mock)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-2 text-[#C4CDD8] truncate max-w-[130px] font-mono text-[11px]">
                          {item.scenarioId}
                        </td>
                        <td className="py-3 px-2 text-right text-[#D0D7E2] tabular-nums whitespace-nowrap text-[11px]">
                          {item.durationMs} ms
                        </td>
                        <td className="py-3 pl-1 pr-3 text-right text-[#8E9BAE]">
                          <span className="text-[11px] text-[#FF850A] hover:underline">
                            {isSelected ? 'Ocultar' : 'Detalhes'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Table Pagination Footer for Flat View */}
            <div className="px-4 py-3 border-t border-[#1E2734] flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#9BA6B5]">
              <div className="flex items-center gap-2">
                <span>
                  Exibindo{' '}
                  <span className="font-semibold text-white">
                    {(currentPage - 1) * pageSize + 1}
                  </span>{' '}
                  a{' '}
                  <span className="font-semibold text-white">
                    {Math.min(currentPage * pageSize, filteredHistory.length)}
                  </span>{' '}
                  de{' '}
                  <span className="font-semibold text-white">
                    {filteredHistory.length}
                  </span>{' '}
                  requisições
                </span>

                <span className="text-[#374151]">|</span>

                <span className="text-xs">Por página:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="bg-[#161D29] border border-[#242E3D] text-white px-2 py-1 rounded text-xs outline-none cursor-pointer"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-2.5 py-1 rounded-[6px] bg-[#161D29] border border-[#242E3D] flex items-center gap-1 text-[#C4CDD8] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#202838] transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Anterior</span>
                </button>

                {pageNumbers.map((p, idx) =>
                  p === 'ellipsis' ? (
                    <span key={`ell_${idx}`} className="px-1 text-[#64748B]">
                      ...
                    </span>
                  ) : (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCurrentPage(p)}
                      className={`w-7 h-7 rounded-[6px] text-[11px] font-semibold flex items-center justify-center transition-all ${
                        currentPage === p
                          ? 'bg-[#2D1A0E] border border-[#FF7A00] text-white shadow-sm'
                          : 'bg-[#161D29] border border-[#242E3D] text-[#C4CDD8] hover:bg-[#202838]'
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-2.5 py-1 rounded-[6px] bg-[#161D29] border border-[#242E3D] flex items-center gap-1 text-[#C4CDD8] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#202838] transition-colors"
                >
                  <span>Próximo</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Slide-over Detail Panel (Dedicated, readable inspection drawer) */}
      {activeRecord && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Dark Backdrop Overlay */}
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity cursor-pointer"
            onClick={() => setSelectedItemId(null)}
          />

          {/* Slide-over Container */}
          <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
            <div
              className={`w-screen ${
                isPanelExpanded ? 'max-w-4xl' : 'max-w-2xl lg:max-w-[760px]'
              } bg-[#10141D] border-l border-[#242E3D] shadow-2xl flex flex-col transition-all duration-200 ease-out`}
            >
              {/* Header */}
              <div className="px-5 py-4 border-b border-[#1E2734] bg-[#141A24] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileCode2 className="w-5 h-5 text-[#FF7A00] shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-[16px] font-bold text-white tracking-tight">
                        Detalhes da requisição
                      </h2>
                      <HttpStatusBadge status={activeRecord.httpStatus} withLabel />
                      <ProtocolBadge item={activeRecord} showProto />
                    </div>
                    <p className="text-[11px] text-[#8E9BAE] truncate font-mono mt-0.5">
                      {getFullUrl(activeRecord)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsPanelExpanded((v) => !v)}
                    className="p-1.5 rounded-lg bg-[#1B2331] hover:bg-[#253042] text-[#8E9BAE] hover:text-white transition-colors cursor-pointer"
                    title={isPanelExpanded ? 'Reduzir painel' : 'Expandir painel'}
                  >
                    {isPanelExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedItemId(null)}
                    className="p-1.5 rounded-lg bg-[#1B2331] hover:bg-[#253042] text-[#8E9BAE] hover:text-white transition-colors cursor-pointer"
                    title="Fechar detalhes (Esc)"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {/* Trace ID Banner */}
                {(activeRecord.traceId || activeRecord.executionId) && (
                  <div className="px-3.5 py-2.5 rounded-lg bg-[#141B26] border border-[#2B374B] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GitBranch className="w-4 h-4 text-[#FF7A00] shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] text-[#9BA6B5] block uppercase font-bold tracking-wider">
                          Trace de Execução
                        </span>
                        <span className="text-xs font-mono font-bold text-white break-all">
                          {activeRecord.traceId || activeRecord.executionId}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyTraceId(activeRecord.traceId || activeRecord.executionId || '')
                        }
                        className="px-2 py-1 rounded bg-[#1F2937] hover:bg-[#2B374B] border border-[#374151] text-[#9BA6B5] hover:text-white text-xs flex items-center gap-1 cursor-pointer"
                        title="Copiar Trace ID"
                      >
                        {copiedTraceId === (activeRecord.traceId || activeRecord.executionId) ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                            <span className="text-[#22C55E]">Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                      {viewMode === 'flat' && (
                        <button
                          type="button"
                          onClick={() => {
                            setTraceIdFilter(activeRecord.traceId || activeRecord.executionId || '');
                            setViewMode('traces');
                            setSelectedItemId(null);
                          }}
                          className="text-xs px-2.5 py-1 rounded bg-[#FF7A00]/20 text-[#FF850A] hover:bg-[#FF7A00]/30 font-semibold cursor-pointer"
                        >
                          Ver fluxo
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Method + Protocol + Endpoint Full Box */}
                <div className="px-3.5 py-2.5 rounded-[10px] bg-[#141B26] border border-[#222C3B] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                    <HttpMethodBadge method={activeRecord.method} />
                    <ProtocolBadge item={activeRecord} />
                    <div className="min-w-0 font-mono text-[13px] break-all">
                      <span className="text-[#60A5FA] font-medium">{getEffectiveScheme(activeRecord)}://</span>
                      <span className="text-[#93C5FD] font-semibold">{getEffectiveHost(activeRecord)}</span>
                      <span className="text-white font-bold">{activeRecord.endpoint}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyEndpoint(getFullUrl(activeRecord))}
                    className="p-1.5 rounded bg-[#1C2432] hover:bg-[#253042] border border-[#2B3648] text-[#9BA6B5] hover:text-white cursor-pointer shrink-0"
                    title="Copiar URL completa"
                  >
                    {copiedEndpoint ? (
                      <Check className="w-4 h-4 text-[#22C55E]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Resolution Origin Alert Banner */}
                {activeRecord.executionMode === 'MOCKED' ||
                activeRecord.matchingResult === 'MATCHED' ||
                Boolean(activeRecord.selectedMockId) ? (
                  <div className="p-3.5 rounded-[10px] bg-[#052E16] border border-[#22C55E]/50 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
                      <span className="text-xs font-bold text-[#4ADE80]">MOCK INTERCEPTADO</span>
                    </div>
                    <span className="font-mono text-xs font-bold text-white bg-[#143D28] px-2.5 py-1 rounded border border-[#22C55E]/30 break-all">
                      {activeRecord.selectedMockName || activeRecord.selectedMockId || 'Mock Ativo'}
                    </span>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-[10px] bg-[#172554] border border-[#3B82F6]/50 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-[#60A5FA] shrink-0" />
                      <span className="text-xs font-bold text-[#93C5FD]">CHAMADA REAL (PASSTHROUGH)</span>
                    </div>
                    <span className="text-xs text-[#93C5FD] font-mono font-medium">
                      Host: {getEffectiveHost(activeRecord)}
                    </span>
                  </div>
                )}

                {/* Informações Gerais & Metadados (Clean, Spacious Grid without truncation) */}
                <div className="p-4 rounded-[10px] bg-[#141B26] border border-[#222C3B] space-y-3 text-[12px]">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#8E9BAE] border-b border-[#1E2734] pb-2">
                    Informações Gerais
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div className="bg-[#0E131B] p-2.5 rounded-lg border border-[#1E2736]">
                      <span className="text-[#8E9BAE] text-[11px] block">Projeto</span>
                      <span className="font-semibold text-white break-words">
                        {projects.find((p) => p.id === activeRecord.projectId)?.name ||
                          activeRecord.projectId ||
                          'Padrão'}
                      </span>
                    </div>

                    <div className="bg-[#0E131B] p-2.5 rounded-lg border border-[#1E2736]">
                      <span className="text-[#8E9BAE] text-[11px] block">Cenário</span>
                      <span className="font-semibold text-white break-all">
                        {activeRecord.scenarioId}
                      </span>
                    </div>

                    <div className="bg-[#0E131B] p-2.5 rounded-lg border border-[#1E2736]">
                      <span className="text-[#8E9BAE] text-[11px] block">Data e hora</span>
                      <span className="font-semibold text-white tabular-nums">
                        {activeRecord.formattedTimestamp ||
                          new Date(activeRecord.timestamp).toLocaleString('pt-BR')}
                      </span>
                    </div>

                    <div className="bg-[#0E131B] p-2.5 rounded-lg border border-[#1E2736]">
                      <span className="text-[#8E9BAE] text-[11px] block">Protocolo & Segurança</span>
                      <div className="mt-1">
                        <ProtocolBadge item={activeRecord} showProto />
                      </div>
                    </div>

                    <div className="bg-[#0E131B] p-2.5 rounded-lg border border-[#1E2736]">
                      <span className="text-[#8E9BAE] text-[11px] block">Host de Destino</span>
                      <span className="font-semibold text-[#60A5FA] font-mono break-all">
                        {getEffectiveHost(activeRecord)}
                      </span>
                    </div>

                    <div className="bg-[#0E131B] p-2.5 rounded-lg border border-[#1E2736]">
                      <span className="text-[#8E9BAE] text-[11px] block">Target API ID</span>
                      <span className="font-semibold text-[#FFB366] font-mono">
                        {activeRecord.targetApiId || 'N/A'}
                      </span>
                    </div>

                    <div className="bg-[#0E131B] p-2.5 rounded-lg border border-[#1E2736]">
                      <span className="text-[#8E9BAE] text-[11px] block">Tamanho da resposta</span>
                      <span className="font-semibold text-white tabular-nums">
                        {activeRecord.responseSizeBytes} bytes
                      </span>
                    </div>

                    <div className="bg-[#0E131B] p-2.5 rounded-lg border border-[#1E2736]">
                      <span className="text-[#8E9BAE] text-[11px] block">Duração / Latência</span>
                      <span className="font-semibold text-white tabular-nums">
                        {activeRecord.durationMs} ms
                      </span>
                    </div>

                    <div className="bg-[#0E131B] p-2.5 rounded-lg border border-[#1E2736]">
                      <span className="text-[#8E9BAE] text-[11px] block">Status HTTP</span>
                      <div className="mt-1">
                        <HttpStatusBadge status={activeRecord.httpStatus} withLabel />
                      </div>
                    </div>
                  </div>

                  {(activeRecord.originApiId === 'api_pagamento' ||
                    activeRecord.endpoint === '/v1/adquirente/autorizar') && (
                    <div className="px-3 py-2 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/30 flex items-center justify-between text-[11px] text-[#FBBF24]">
                      <div className="flex items-center gap-1.5">
                        <CornerDownRight className="w-3.5 h-3.5 text-[#FF7A00]" />
                        <span className="font-semibold">Sub-request Downstream (Nível 2)</span>
                      </div>
                      <span className="font-mono text-[10px] text-[#C4CDD8]">
                        Origem: {activeRecord.originApiId || 'checkout.empresa.interno'}
                      </span>
                    </div>
                  )}

                  {/* Mock Rule info banner if mocked */}
                  <div className="pt-2 border-t border-[#1E2736] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[#8E9BAE]">Mock:</span>
                      <Box className="w-3.5 h-3.5 text-[#FF7A00] shrink-0" />
                      <span className="font-bold text-white break-all">
                        {activeRecord.selectedMockName ||
                          activeRecord.selectedMockId ||
                          (activeRecord.executionMode === 'REAL_CALL'
                            ? 'Sem Mock (Chamada Real)'
                            : 'Mock Padrão')}
                      </span>
                    </div>
                    {activeRecord.executionMode === 'REAL_CALL' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#172554] text-[#60A5FA] border border-[#3B82F6]/40 whitespace-nowrap">
                        <Globe className="w-3 h-3 text-[#60A5FA]" />
                        CHAMADA REAL
                      </span>
                    ) : isDynamicParameterMatch(activeRecord) ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-[#022c22] text-[#34d399] border border-[#10b981]/50 whitespace-nowrap shadow-sm shadow-[#10b981]/20">
                        <SlidersHorizontal className="w-3 h-3 text-[#34d399]" />
                        MATCH POR PARÂMETROS ({activeRecord.score ?? 30} pts)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#1e1b4b] text-[#a5b4fc] border border-[#6366f1]/40 whitespace-nowrap">
                        <CheckCircle2 className="w-3 h-3 text-[#818cf8]" />
                        MOCK PADRÃO (0 pts)
                      </span>
                    )}
                  </div>
                </div>

                {/* 3 Sub-Tabs: Requisição | Resposta | Matching */}
                <div className="flex items-center gap-1 border-b border-[#1E2734]">
                  <button
                    type="button"
                    onClick={() => setActiveDetailTab('request')}
                    className={`px-4 py-2 text-[12px] font-semibold relative transition-colors cursor-pointer ${
                      activeDetailTab === 'request'
                        ? 'text-white bg-gradient-to-t from-[#FF7A00]/20 to-transparent rounded-t-[6px]'
                        : 'text-[#9BA6B5] hover:text-white'
                    }`}
                  >
                    <span>Requisição</span>
                    {activeDetailTab === 'request' && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FF7A00]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveDetailTab('response')}
                    className={`px-4 py-2 text-[12px] font-semibold relative transition-colors cursor-pointer ${
                      activeDetailTab === 'response'
                        ? 'text-white bg-gradient-to-t from-[#FF7A00]/20 to-transparent rounded-t-[6px]'
                        : 'text-[#9BA6B5] hover:text-white'
                    }`}
                  >
                    <span>Resposta</span>
                    {activeDetailTab === 'response' && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FF7A00]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveDetailTab('matching')}
                    className={`px-4 py-2 text-[12px] font-semibold relative transition-colors cursor-pointer ${
                      activeDetailTab === 'matching'
                        ? 'text-white bg-gradient-to-t from-[#FF7A00]/20 to-transparent rounded-t-[6px]'
                        : 'text-[#9BA6B5] hover:text-white'
                    }`}
                  >
                    <span>Matching & Decisão</span>
                    {activeDetailTab === 'matching' && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FF7A00]" />
                    )}
                  </button>
                </div>

                {/* SUB-TAB 1: REQUISIÇÃO */}
                {activeDetailTab === 'request' && (
                  <div className="space-y-3">
                    {/* Collapsible Headers */}
                    <div className="rounded-[8px] bg-[#141A24] border border-[#222C3B] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setHeadersOpen((v) => !v)}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between text-[12px] font-semibold text-white hover:bg-[#19202D] cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-[#9BA6B5] transition-transform ${
                              headersOpen ? '' : '-rotate-90'
                            }`}
                          />
                          <span>
                            Headers da Requisição ({Object.keys(activeRecord.requestHeaders || {}).length})
                          </span>
                        </div>
                        <span className="text-[11px] font-normal text-[#8E9BAE]">
                          {headersOpen ? 'Ocultar' : 'Expandir'}
                        </span>
                      </button>

                      {headersOpen && (
                        <div className="px-3.5 pb-3 pt-1 border-t border-[#1E2736] divide-y divide-[#1E2736] text-[12px]">
                          {Object.keys(activeRecord.requestHeaders || {}).length === 0 ? (
                            <p className="py-2 text-xs text-[#64748B] italic">Nenhum header registrado.</p>
                          ) : (
                            Object.entries(activeRecord.requestHeaders || {}).map(([k, v]) => (
                              <div
                                key={k}
                                className="py-2 grid grid-cols-12 gap-3 items-start"
                              >
                                <span className="col-span-4 text-[#9BA6B5] font-mono text-[11px] break-all font-semibold">
                                  {k}
                                </span>
                                <span className="col-span-8 text-white font-mono text-[11px] break-all bg-[#0E131B] p-1.5 rounded border border-[#1E2736]">
                                  {v}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    {/* Collapsible Body (JSON) */}
                    <div className="rounded-[8px] bg-[#141A24] border border-[#222C3B] overflow-hidden">
                      <div className="w-full px-3.5 py-2.5 flex items-center justify-between text-[12px] font-semibold text-white bg-[#161D29] border-b border-[#1E2736]">
                        <button
                          type="button"
                          onClick={() => setBodyOpen((v) => !v)}
                          className="flex items-center gap-2 hover:text-[#FF850A] transition-colors cursor-pointer"
                        >
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-[#9BA6B5] transition-transform ${
                              bodyOpen ? '' : '-rotate-90'
                            }`}
                          />
                          <span>Corpo da Requisição (JSON / Payload)</span>
                          {formattedRequestBody && (
                            <span className="text-[11px] font-normal text-[#8E9BAE]">
                              ({requestBodyLines.length} {requestBodyLines.length === 1 ? 'linha' : 'linhas'})
                            </span>
                          )}
                        </button>

                        <div className="flex items-center gap-2">
                          {formattedRequestBody && (
                            <button
                              type="button"
                              onClick={handleCopyRequestBody}
                              className="px-2 py-0.5 rounded bg-[#1B2331] hover:bg-[#253042] border border-[#2D3A4F] text-[#8E9BAE] hover:text-white text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                              title="Copiar JSON formatado"
                            >
                              {copiedRequestBody ? (
                                <>
                                  <Check className="w-3 h-3 text-[#22C55E]" />
                                  <span className="text-[#22C55E]">Copiado</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copiar JSON</span>
                                </>
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setBodyOpen((v) => !v)}
                            className="text-[11px] font-normal text-[#8E9BAE] hover:text-white cursor-pointer"
                          >
                            {bodyOpen ? 'Ocultar' : 'Expandir'}
                          </button>
                        </div>
                      </div>

                      {bodyOpen && (
                        <div className="border-t border-[#1E2736] bg-[#0E131B] p-3 flex font-mono text-[12px] leading-relaxed">
                          {formattedRequestBody ? (
                            <>
                              <div className="pr-3 select-none text-right text-[#5E6B7E] border-r border-[#1E2736]">
                                {requestBodyLines.map((_, idx) => (
                                  <div key={idx}>{idx + 1}</div>
                                ))}
                              </div>
                              <pre className="flex-1 pl-3 text-[#F9A8D4] overflow-x-auto whitespace-pre">
                                {formattedRequestBody}
                              </pre>
                            </>
                          ) : (
                            <span className="text-xs text-[#64748B] italic">Nenhum payload enviado (Corpo vazio).</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SUB-TAB 2: RESPOSTA */}
                {activeDetailTab === 'response' && (
                  <div className="space-y-3">
                    <div className="rounded-[8px] bg-[#141A24] border border-[#222C3B] overflow-hidden">
                      <div className="px-3.5 py-2.5 text-[12px] font-semibold text-white border-b border-[#1E2736] flex items-center justify-between bg-[#161D29]">
                        <div className="flex items-center gap-2">
                          <span>Body da Resposta (JSON)</span>
                          {formattedResponseBody && (
                            <span className="text-[11px] font-normal text-[#8E9BAE]">
                              ({responseBodyLines.length} {responseBodyLines.length === 1 ? 'linha' : 'linhas'})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <HttpStatusBadge status={activeRecord.httpStatus} withLabel />
                          {formattedResponseBody && (
                            <button
                              type="button"
                              onClick={handleCopyResponseBody}
                              className="px-2 py-0.5 rounded bg-[#1B2331] hover:bg-[#253042] border border-[#2D3A4F] text-[#8E9BAE] hover:text-white text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                              title="Copiar JSON formatado"
                            >
                              {copiedResponseBody ? (
                                <>
                                  <Check className="w-3 h-3 text-[#22C55E]" />
                                  <span className="text-[#22C55E]">Copiado</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copiar JSON</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="bg-[#0E131B] p-3 flex font-mono text-[12px] leading-relaxed">
                        {formattedResponseBody ? (
                          <>
                            <div className="pr-3 select-none text-right text-[#5E6B7E] border-r border-[#1E2736]">
                              {responseBodyLines.map((_, idx) => (
                                <div key={idx}>{idx + 1}</div>
                              ))}
                            </div>
                            <pre className="flex-1 pl-3 text-[#4ADE80] overflow-x-auto whitespace-pre">
                              {formattedResponseBody}
                            </pre>
                          </>
                        ) : (
                          <span className="text-xs text-[#64748B] italic">Corpo de resposta vazio (0 bytes).</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* SUB-TAB 3: MATCHING */}
                {activeDetailTab === 'matching' && (
                  <div className="space-y-3.5">
                    {/* Match Strategy Card */}
                    <div
                      className={`p-4 rounded-[10px] border space-y-3 text-[12px] ${
                        isDynamicParameterMatch(activeRecord)
                          ? 'bg-gradient-to-br from-[#022c22]/70 via-[#0d1f19] to-[#141A24] border-[#10b981]/40'
                          : 'bg-[#141A24] border-[#222C3B]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-semibold text-white">
                          {isDynamicParameterMatch(activeRecord) ? (
                            <>
                              <div className="p-1.5 rounded-lg bg-[#10b981]/20 text-[#34d399]">
                                <SlidersHorizontal className="w-4 h-4" />
                              </div>
                              <div>
                                <span className="text-[13px] font-bold text-[#34d399]">
                                  Match Dinâmico por Parâmetros / Regras
                                </span>
                                <div className="text-[11px] font-normal text-[#9BA6B5]">
                                  Estratégia: {activeRecord.resolutionStrategy || 'DYNAMIC_RULES'}
                                </div>
                              </div>
                            </>
                          ) : activeRecord.executionMode === 'REAL_CALL' ? (
                            <>
                              <div className="p-1.5 rounded-lg bg-[#3B82F6]/20 text-[#60A5FA]">
                                <Globe className="w-4 h-4" />
                              </div>
                              <div>
                                <span className="text-[13px] font-bold text-[#60A5FA]">
                                  Execução na API Real (Passthrough)
                                </span>
                                <div className="text-[11px] font-normal text-[#9BA6B5]">
                                  Integração configurada sem mock ativo neste cenário
                                </div>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="p-1.5 rounded-lg bg-[#6366f1]/20 text-[#a5b4fc]">
                                <CheckCircle2 className="w-4 h-4" />
                              </div>
                              <div>
                                <span className="text-[13px] font-bold text-[#a5b4fc]">
                                  Mock Padrão / Fallback
                                </span>
                                <div className="text-[11px] font-normal text-[#9BA6B5]">
                                  Nenhuma regra específica satisfeita; aplicado mock default
                                </div>
                              </div>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-1 rounded-full font-bold text-[11px] border ${
                              isDynamicParameterMatch(activeRecord)
                                ? 'bg-[#10b981]/20 text-[#34d399] border-[#10b981]/40 shadow-sm shadow-[#10b981]/20'
                                : 'bg-[#1F2937] text-[#9BA6B5] border-[#374151]'
                            }`}
                          >
                            Score: {activeRecord.score ?? (isDynamicParameterMatch(activeRecord) ? 30 : 0)} pts
                          </span>
                        </div>
                      </div>

                      {/* Mock Resolved Info */}
                      <div className="p-3 rounded-lg bg-[#0E131B] border border-[#1E2736] space-y-1.5">
                        <div className="text-[11px] text-[#9BA6B5]">Mock Selecionado para Resposta:</div>
                        <div className="flex items-center gap-2">
                          <Box className="w-4 h-4 text-[#FF7A00]" />
                          <span className="font-mono text-[12px] font-bold text-[#FF850A]">
                            {activeRecord.selectedMockName || activeRecord.selectedMockId || 'Mock Default'}
                          </span>
                          {activeRecord.selectedMockId && (
                            <span className="text-[10px] text-[#64748B] font-mono">
                              (ID: {activeRecord.selectedMockId})
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Diagnostics text */}
                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-[#D0D7E2]">
                          Resumo da Decisão do Proxy:
                        </div>
                        <p className="text-[#C4CDD8] text-[12px] leading-relaxed bg-[#0E131B]/60 p-2.5 rounded border border-[#1E2736]">
                          {activeRecord.diagnosticSummary || 'Nenhum detalhe adicional fornecido pelo proxy.'}
                        </p>
                      </div>
                    </div>

                    {/* Parameters Breakdown Card */}
                    <div className="p-3.5 rounded-[10px] bg-[#141A24] border border-[#222C3B] space-y-2.5 text-[12px]">
                      <div className="flex items-center gap-2 font-semibold text-white">
                        <FileCode2 className="w-4 h-4 text-[#FF7A00]" />
                        <span>Parâmetros Recebidos na Requisição</span>
                      </div>

                      {formattedRequestBody ? (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-[#9BA6B5]">
                            <span>Payload / Body JSON:</span>
                            <button
                              type="button"
                              onClick={handleCopyRequestBody}
                              className="text-[10px] text-[#FF850A] hover:underline cursor-pointer"
                            >
                              {copiedRequestBody ? 'Copiado!' : 'Copiar'}
                            </button>
                          </div>
                          <pre className="p-2.5 rounded bg-[#0E131B] border border-[#1E2736] font-mono text-[11px] text-[#E2E8F0] overflow-x-auto max-h-[200px] whitespace-pre">
                            {formattedRequestBody}
                          </pre>
                        </div>
                      ) : null}

                      {Object.keys(activeRecord.requestHeaders || {}).length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[11px] text-[#9BA6B5]">Headers de Contexto:</div>
                          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
                            {Object.entries(activeRecord.requestHeaders)
                              .filter(([k]) => ['x-scenario-id', 'x-trace-id', 'content-type'].includes(k.toLowerCase()))
                              .map(([k, v]) => (
                                <div key={k} className="p-1.5 rounded bg-[#0E131B] border border-[#1E2736] truncate">
                                  <span className="text-[#8E9BAE]">{k}:</span>{' '}
                                  <span className="text-[#FBBF24]">{v}</span>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedItemId(null);
                        onInspectInMatchInspector(
                          activeRecord.scenarioId,
                          activeRecord.integrationId
                        );
                      }}
                      className="w-full py-2.5 px-3 rounded-[8px] bg-gradient-to-r from-[#2B1D12] to-[#1E2738] hover:from-[#3D2818] hover:to-[#2A374F] border border-[#FF7A00]/40 text-[12px] font-medium text-white inline-flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md"
                    >
                      <SlidersHorizontal className="w-4 h-4 text-[#FF7A00]" />
                      <span>Abrir Regras no Match Inspector</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
