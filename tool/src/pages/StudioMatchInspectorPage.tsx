import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Layers,
  MoreVertical,
  Play,
  Plus,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type {
  HttpMethod,
  MatchInspectorEvaluationResult,
  StudioApi,
  StudioScenario,
} from '../types';

interface StudioMatchInspectorPageProps {
  scenarios: StudioScenario[];
  apis: StudioApi[];
  initialScenarioId?: string;
  initialIntegrationId?: string;
  onEvaluate: (payload: {
    scenarioId: string;
    integrationId: string;
    method: HttpMethod;
    endpoint: string;
    headers: Record<string, string>;
    query: Record<string, string>;
    body: string;
    recordInHistory: boolean;
  }) => Promise<MatchInspectorEvaluationResult>;
}

const DEFAULT_BODY_JSON = `{\n  "document": {\n    "type": "CUSTOMER"\n  }\n}`;

export const StudioMatchInspectorPage: React.FC<StudioMatchInspectorPageProps> = ({
  scenarios,
  initialScenarioId,
  onEvaluate,
}) => {
  // Scenario filter is strictly optional (default ALL to test across all active mocks)
  const [scenarioFilter, setScenarioFilter] = useState<string>(
    initialScenarioId || 'ALL'
  );

  // Method & Endpoint
  const [method, setMethod] = useState<HttpMethod>('POST');
  const [endpoint, setEndpoint] = useState<string>('/process');

  // Collapsible request builder sections
  const [headersExpanded, setHeadersExpanded] = useState(true);
  const [queryExpanded, setQueryExpanded] = useState(false);
  const [bodyExpanded, setBodyExpanded] = useState(true);

  const [headersList, setHeadersList] = useState<
    Array<{ key: string; value: string }>
  >([
    {
      key: 'X-Scenario-Id',
      value: initialScenarioId || 'cenario_matching_dinamico',
    },
    { key: 'Content-Type', value: 'application/json' },
  ]);

  const [queryList, setQueryList] = useState<
    Array<{ key: string; value: string }>
  >([]);

  const [bodyJson, setBodyJson] = useState<string>(DEFAULT_BODY_JSON);

  const [evaluating, setEvaluating] = useState<boolean>(false);
  const [result, setResult] = useState<MatchInspectorEvaluationResult | null>(
    null
  );
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [layoutMode, setLayoutMode] = useState<'stacked' | 'split'>('stacked');

  // Sync initial scenario ID if passed from another view
  useEffect(() => {
    if (initialScenarioId) {
      setScenarioFilter(initialScenarioId);
      setHeadersList((prev) => {
        const hasHeader = prev.some(
          (h) => h.key.toLowerCase() === 'x-scenario-id'
        );
        if (hasHeader) {
          return prev.map((h) =>
            h.key.toLowerCase() === 'x-scenario-id'
              ? { ...h, value: initialScenarioId }
              : h
          );
        }
        return [{ key: 'X-Scenario-Id', value: initialScenarioId }, ...prev];
      });
    }
  }, [initialScenarioId]);

  const triggerEvaluation = async () => {
    setEvaluating(true);
    try {
      const headersObj: Record<string, string> = {};
      for (const h of headersList) {
        if (h.key.trim()) headersObj[h.key.trim()] = h.value;
      }
      if (
        scenarioFilter &&
        scenarioFilter !== 'ALL' &&
        !headersObj['X-Scenario-Id']
      ) {
        headersObj['X-Scenario-Id'] = scenarioFilter;
      }

      const queryObj: Record<string, string> = {};
      for (const q of queryList) {
        if (q.key.trim()) queryObj[q.key.trim()] = q.value;
      }

      const res = await onEvaluate({
        scenarioId: scenarioFilter === 'ALL' ? '' : scenarioFilter,
        integrationId: '',
        method,
        endpoint,
        headers: headersObj,
        query: queryObj,
        body: bodyJson,
        recordInHistory: false,
      });

      setResult(res);
      if (res?.selectedMock) {
        setSelectedCandidateId(res.selectedMock.id);
      } else if (res?.candidates && res.candidates.length > 0) {
        setSelectedCandidateId(res.candidates[0].mockId);
      } else {
        setSelectedCandidateId('');
      }
    } catch (err) {
      console.error('Falha ao avaliar matching:', err);
    } finally {
      setEvaluating(false);
    }
  };

  // Evaluate automatically on mount
  useEffect(() => {
    triggerEvaluation();
  }, []);

  const handleReset = () => {
    setMethod('POST');
    setEndpoint('/process');
    setScenarioFilter('ALL');
    setHeadersList([
      { key: 'X-Scenario-Id', value: 'cenario_matching_dinamico' },
      { key: 'Content-Type', value: 'application/json' },
    ]);
    setQueryList([]);
    setBodyJson(DEFAULT_BODY_JSON);
  };

  const candidates = result?.candidates || [];
  const activeCandidate =
    candidates.find((c) => c.mockId === selectedCandidateId) || candidates[0];

  const sourceLabel = (src: string) => {
    if (src === 'HEADER') return 'Header';
    if (src === 'BODY_JSONPATH') return 'Body';
    if (src === 'QUERY_PARAM') return 'Query Param';
    return src;
  };

  const bodyLines = bodyJson.split('\n');

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#26170E] border border-[#FF7A00]/30 flex items-center justify-center text-[#FF7A00]">
            <Search className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <h1 className="text-[22px] font-bold text-white tracking-tight leading-tight">
              Match Inspector
            </h1>
            <p className="text-[13px] text-[#9BA6B5]">
              Simule requisições HTTP e inspecione em tempo real quais mocks são elegíveis e as regras avaliadas.
            </p>
          </div>
        </div>

        {/* Optional Scenario Filter */}
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-medium text-[#9BA6B5]">
            Cenário:
          </span>
          <div className="relative">
            <select
              value={scenarioFilter}
              onChange={(e) => {
                const val = e.target.value;
                setScenarioFilter(val);
                setHeadersList((prev) => {
                  const filtered = prev.filter(
                    (h) => h.key.toLowerCase() !== 'x-scenario-id'
                  );
                  if (val && val !== 'ALL') {
                    return [{ key: 'X-Scenario-Id', value: val }, ...filtered];
                  }
                  return filtered;
                });
              }}
              aria-label="Filtrar por cenário"
              className="appearance-none pl-3 pr-8 py-1.5 rounded-[8px] bg-[#11161F] border border-[#242E3D] text-[12px] font-medium text-white outline-none cursor-pointer hover:border-[#FF7A00]/50"
            >
              <option value="ALL">Todos os Cenários (Global)</option>
              {scenarios.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#8E9BAE] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Main Layout (Resultados Abaixo ou Lado a Lado) */}
      <div
        className={
          layoutMode === 'stacked'
            ? 'flex flex-col gap-4'
            : 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start'
        }
      >
        {/* Requisição (Simulação) */}
        <div
          className={`${
            layoutMode === 'stacked' ? 'w-full' : 'lg:col-span-5'
          } rounded-[12px] bg-[#11161F] border border-[#202937] p-4 space-y-3.5 shadow-sm`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Send className="w-4 h-4 text-[#FF7A00]" />
              <h2 className="text-[14px] font-semibold text-white">
                Requisição HTTP de Teste
              </h2>
            </div>

            <div className="inline-flex items-center rounded-lg bg-[#151B26] border border-[#242E3D] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setLayoutMode('stacked')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  layoutMode === 'stacked'
                    ? 'bg-[#FF7A00] text-white'
                    : 'text-[#9BA6B5] hover:text-white'
                }`}
              >
                Resultados Abaixo
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('split')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  layoutMode === 'split'
                    ? 'bg-[#FF7A00] text-white'
                    : 'text-[#9BA6B5] hover:text-white'
                }`}
              >
                Lado a Lado
              </button>
            </div>
          </div>

          {/* Method + Endpoint + Send Button Bar */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as HttpMethod)}
                aria-label="Método HTTP"
                className="appearance-none pl-3 pr-7 h-[40px] rounded-[8px] bg-[#2B1D52] border border-[#6D4AFF]/45 text-[12px] font-bold text-[#C4B5FD] outline-none cursor-pointer"
              >
                <option value="POST">POST</option>
                <option value="GET">GET</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
                <option value="PATCH">PATCH</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#C4B5FD] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <input
              type="text"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              placeholder="/process"
              className="flex-1 h-[40px] px-3.5 rounded-[8px] bg-[#151B26] border border-[#242E3D] focus:border-[#FF7A00] font-mono text-[13px] text-white outline-none"
            />

            <button
              type="button"
              onClick={triggerEvaluation}
              disabled={evaluating}
              className="h-[40px] px-5 rounded-[8px] bg-gradient-to-r from-[#FF850A] to-[#F26700] hover:from-[#FF9424] hover:to-[#FF7A00] disabled:opacity-60 text-white font-semibold text-[13px] inline-flex items-center justify-center gap-2 shadow-[0_2px_12px_rgba(255,122,0,0.3)] transition-all cursor-pointer shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{evaluating ? 'Simulando...' : 'Simular'}</span>
            </button>
          </div>

          {/* Collapsible 1: Headers */}
          <div className="rounded-[10px] bg-[#141A24] border border-[#222C3B] overflow-hidden">
            <button
              type="button"
              onClick={() => setHeadersExpanded((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-[12px] font-semibold text-white hover:bg-[#19202D] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                {headersExpanded ? (
                  <ChevronDown className="w-4 h-4 text-[#9BA6B5]" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-[#9BA6B5]" />
                )}
                <span>Headers ({headersList.length})</span>
              </div>
              <span className="text-[11px] text-[#8E9BAE] font-normal">
                Clique para expandir/recolher
              </span>
            </button>

            {headersExpanded && (
              <div className="px-3.5 pb-3.5 pt-1 border-t border-[#1E2736] space-y-2">
                {headersList.map((h, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={h.key}
                      onChange={(e) => {
                        const val = e.target.value;
                        setHeadersList((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, key: val } : item
                          )
                        );
                      }}
                      placeholder="Header Name"
                      className="col-span-5 px-2.5 py-1.5 rounded-[6px] bg-[#10151E] border border-[#242E3D] text-[12px] text-[#E8EDF2] font-mono outline-none"
                    />
                    <input
                      type="text"
                      value={h.value}
                      onChange={(e) => {
                        const val = e.target.value;
                        setHeadersList((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, value: val } : item
                          )
                        );
                      }}
                      placeholder="Header Value"
                      className="col-span-6 px-2.5 py-1.5 rounded-[6px] bg-[#10151E] border border-[#242E3D] text-[12px] text-[#E8EDF2] font-mono outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setHeadersList((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      className="col-span-1 flex justify-center text-[#8E9BAE] hover:text-[#EF4444] cursor-pointer"
                      title="Remover header"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setHeadersList((prev) => [...prev, { key: '', value: '' }])
                  }
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#FF7A00] hover:text-[#FF9F3D] pt-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar header</span>
                </button>
              </div>
            )}
          </div>

          {/* Collapsible 2: Query Params */}
          <div className="rounded-[10px] bg-[#141A24] border border-[#222C3B] overflow-hidden">
            <button
              type="button"
              onClick={() => setQueryExpanded((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-[12px] font-semibold text-white hover:bg-[#19202D] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                {queryExpanded ? (
                  <ChevronDown className="w-4 h-4 text-[#9BA6B5]" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-[#9BA6B5]" />
                )}
                <span>Query Params ({queryList.length})</span>
              </div>
            </button>

            {queryExpanded && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-[#1E2736] space-y-2">
                {queryList.map((q, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={q.key}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQueryList((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, key: val } : item
                          )
                        );
                      }}
                      placeholder="Param"
                      className="col-span-5 px-2.5 py-1.5 rounded-[6px] bg-[#10151E] border border-[#242E3D] text-[12px] text-[#E8EDF2] font-mono outline-none"
                    />
                    <input
                      type="text"
                      value={q.value}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQueryList((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, value: val } : item
                          )
                        );
                      }}
                      placeholder="Value"
                      className="col-span-6 px-2.5 py-1.5 rounded-[6px] bg-[#10151E] border border-[#242E3D] text-[12px] text-[#E8EDF2] font-mono outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setQueryList((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 flex justify-center text-[#8E9BAE] hover:text-[#EF4444] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setQueryList((prev) => [...prev, { key: '', value: '' }])
                  }
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#FF7A00] hover:text-[#FF9F3D] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar query param</span>
                </button>
              </div>
            )}
          </div>

          {/* Collapsible 3: Body (JSON) */}
          <div className="rounded-[10px] bg-[#141A24] border border-[#222C3B] overflow-hidden">
            <button
              type="button"
              onClick={() => setBodyExpanded((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-[12px] font-semibold text-white hover:bg-[#19202D] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                {bodyExpanded ? (
                  <ChevronDown className="w-4 h-4 text-[#9BA6B5]" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-[#9BA6B5]" />
                )}
                <span>Payload Body (JSON)</span>
              </div>
            </button>

            {bodyExpanded && (
              <div className="border-t border-[#1E2736] bg-[#0E131B] p-3 flex font-mono text-[12px] leading-relaxed">
                <div className="pr-3 select-none text-right text-[#5E6B7E] border-r border-[#1E2736]">
                  {bodyLines.map((_, idx) => (
                    <div key={idx}>{idx + 1}</div>
                  ))}
                </div>
                <textarea
                  rows={Math.max(5, bodyLines.length)}
                  value={bodyJson}
                  onChange={(e) => setBodyJson(e.target.value)}
                  className="flex-1 pl-3 bg-transparent text-[#F9A8D4] outline-none resize-none font-mono text-[12px] leading-relaxed"
                />
              </div>
            )}
          </div>

          {/* Bottom Action Buttons */}
          <div className="pt-2 flex items-center justify-between border-t border-[#1E2734]">
            <button
              type="button"
              onClick={handleReset}
              className="h-[36px] px-4 rounded-[8px] bg-[#161D29] hover:bg-[#1E2736] border border-[#283344] text-[12px] font-medium text-[#D0D7E2] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpar</span>
            </button>

            <button
              type="button"
              onClick={triggerEvaluation}
              disabled={evaluating}
              className="h-[36px] px-6 rounded-[8px] bg-gradient-to-r from-[#FF850A] to-[#F26700] hover:from-[#FF9424] hover:to-[#FF7A00] disabled:opacity-60 text-white font-semibold text-[13px] inline-flex items-center justify-center gap-2 shadow-[0_2px_10px_rgba(255,122,0,0.25)] transition-all cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{evaluating ? 'Simulando...' : 'Simular Requisição'}</span>
            </button>
          </div>
        </div>

        {/* RESULTS AREA */}
        <div
          className={`${
            layoutMode === 'stacked' ? 'w-full' : 'lg:col-span-7'
          } space-y-4`}
        >
          {/* Top Status Banner */}
          {result?.selectedMock ? (
            <div className="px-4 py-3 rounded-[10px] bg-gradient-to-r from-[#0D2B1D] via-[#0F261D] to-[#121A24] border border-[#22C55E]/45 flex flex-wrap items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-2.5 text-[14px]">
                <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0" />
                <span className="text-[#E8EDF2]">Mock vencedor selecionado:</span>
                <span className="font-bold text-[#4ADE80]">
                  {result.selectedMock.name}
                </span>
                <span className="text-[11px] font-mono text-[#9BA6B5] bg-[#161D29] px-2 py-0.5 rounded border border-[#242E3D]">
                  {result.selectedMock.id}
                </span>
              </div>

              <div className="flex items-center gap-3 text-[12px] text-[#C4CDD8]">
                <span>{candidates.length} candidatos avaliados</span>
                <span className="text-[#475569]">|</span>
                <span className="font-semibold text-white tabular-nums">
                  {result.evaluationTimeMs} ms
                </span>
              </div>
            </div>
          ) : result && candidates.length > 0 ? (
            <div className="px-4 py-3 rounded-[10px] bg-gradient-to-r from-[#2A180E] via-[#211512] to-[#161B25] border border-[#FF7A00]/45 flex flex-wrap items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-2.5 text-[14px]">
                <AlertCircle className="w-5 h-5 text-[#FF7A00] shrink-0" />
                <span className="text-[#E8EDF2]">
                  Nenhum mock elegível correspondeu integralmente às regras para este payload/headers.
                </span>
              </div>
              <div className="text-[12px] text-[#9BA6B5]">
                {candidates.length} candidato(s) analisado(s)
              </div>
            </div>
          ) : result ? (
            <div className="px-4 py-3 rounded-[10px] bg-[#141A24] border border-[#242E3D] text-[13px] text-[#9BA6B5]">
              Nenhum mock cadastrado para o endpoint{' '}
              <strong className="text-white">{endpoint}</strong> ({method}).
            </div>
          ) : null}

          {/* 2 Sub-Columns: Candidatos avaliados + Selected Candidate Rule Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {/* Left Column (5 cols): Candidatos avaliados */}
            <div className="md:col-span-5 rounded-[12px] bg-[#11161F] border border-[#202937] p-4 space-y-3 shadow-sm">
              <div className="flex items-center gap-2">
                <Box className="w-4 h-4 text-[#FF7A00]" />
                <h3 className="text-[13px] font-semibold text-white">
                  Candidatos Avaliados ({candidates.length})
                </h3>
              </div>

              <div className="space-y-2.5">
                {candidates.length === 0 && (
                  <div className="p-3 text-[12px] text-[#8E9BAE] italic bg-[#141A24] rounded border border-[#222C3B]">
                    Nenhum mock avaliado para esta rota.
                  </div>
                )}

                {candidates.map((cand, idx) => {
                  const isWinner = result?.selectedMock?.id === cand.mockId;
                  const isActive = activeCandidate?.mockId === cand.mockId;
                  const conditions = cand.evaluatedConditions || [];
                  const matchedRulesCount = conditions.filter(
                    (c) => c.matched
                  ).length;
                  const totalRulesCount = conditions.length;
                  const groupsCount = (cand.evaluatedGroupsSummary || []).length;

                  return (
                    <div
                      key={cand.mockId || idx}
                      onClick={() => setSelectedCandidateId(cand.mockId)}
                      className={`p-3 rounded-[10px] border transition-all cursor-pointer space-y-2 ${
                        isWinner
                          ? 'bg-[#0E231B] border-[#22C55E]/70 shadow-[0_0_16px_rgba(34,197,94,0.1)]'
                          : isActive
                          ? 'bg-[#171F2C] border-[#FF7A00]/60'
                          : 'bg-[#141A24] border-[#222C3B] hover:border-[#303E52]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Box className="w-3.5 h-3.5 text-[#FF7A00] shrink-0" />
                          <span className="text-[12px] font-bold text-white truncate">
                            {cand.mockName}
                          </span>
                        </div>
                        {isWinner ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#0E3121] border border-[#22C55E]/50 text-[10px] font-bold text-[#4ADE80] shrink-0">
                            Vencedor
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#1C2432] border border-[#2E3A4E] text-[10px] font-medium text-[#9BA6B5] shrink-0">
                            Não selecionado
                          </span>
                        )}
                      </div>

                      {cand.rejectionReason && (
                        <div className="text-[10px] text-[#F87171] bg-[#450A0A]/30 border border-[#EF4444]/20 px-2 py-0.5 rounded">
                          {cand.rejectionReason}
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-[#9BA6B5] pt-1 border-t border-white/5">
                        <span>
                          Score:{' '}
                          <strong
                            className={
                              isWinner ? 'text-[#4ADE80]' : 'text-white'
                            }
                          >
                            {cand.totalScore}
                          </strong>
                        </span>
                        {totalRulesCount > 0 ? (
                          <span>
                            Regras:{' '}
                            <strong className="text-white">
                              {matchedRulesCount}/{totalRulesCount}
                            </strong>
                          </span>
                        ) : (
                          <span className="text-[#818cf8] font-medium">
                            Fallback
                          </span>
                        )}
                        <span>
                          Grupos:{' '}
                          <strong className="text-white">{groupsCount}</strong>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Column (7 cols): Active Candidate Rule Breakdown */}
            {activeCandidate ? (
              <div className="md:col-span-7 rounded-[12px] bg-[#11161F] border border-[#202937] p-4 space-y-4 shadow-sm">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Box className="w-4 h-4 text-[#FF7A00]" />
                    <h3 className="text-[14px] font-bold text-white">
                      {activeCandidate.mockName}
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-[#9BA6B5] bg-[#161D29] px-2 py-0.5 rounded border border-[#242E3D]">
                    ID: {activeCandidate.mockId}
                  </span>
                </div>

                {/* Score Metrics Box */}
                {(() => {
                  const conditions = activeCandidate.evaluatedConditions || [];
                  const groupSummaries =
                    activeCandidate.evaluatedGroupsSummary || [];
                  const matchedCount = conditions.filter(
                    (c) => c.matched
                  ).length;

                  return (
                    <div className="grid grid-cols-3 rounded-[8px] bg-[#151B26] border border-[#222C3B] divide-x divide-[#222C3B] text-center py-2.5">
                      <div className="px-2 flex items-center justify-center gap-1.5 text-[12px]">
                        <span className="text-[#9BA6B5]">Pontuação</span>
                        <span className="text-[15px] font-bold text-[#4ADE80] tabular-nums">
                          {activeCandidate.totalScore}
                        </span>
                      </div>
                      <div className="px-2 flex items-center justify-center gap-1.5 text-[12px]">
                        <span className="text-[#9BA6B5]">Regras</span>
                        <span className="text-[15px] font-bold text-white tabular-nums">
                          {conditions.length > 0
                            ? `${matchedCount}/${conditions.length}`
                            : '0 (Fallback)'}
                        </span>
                      </div>
                      <div className="px-2 flex items-center justify-center gap-1.5 text-[12px]">
                        <span className="text-[#9BA6B5]">Grupos</span>
                        <span className="text-[15px] font-bold text-white tabular-nums">
                          {groupSummaries.length}
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* Avaliação das Regras */}
                {(() => {
                  const conditions = activeCandidate.evaluatedConditions || [];
                  const groupSummaries =
                    activeCandidate.evaluatedGroupsSummary || [];

                  if (groupSummaries.length === 0) {
                    return (
                      <div className="p-3.5 rounded-[8px] bg-[#141A24] border border-[#222C3B] text-[12px] space-y-1.5">
                        <div className="text-white font-semibold flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#818cf8]" />
                          <span>Mock Padrão / Fallback da Rota</span>
                        </div>
                        <p className="text-[#C4CDD8] leading-relaxed">
                          Este mock não possui regras condicionais dinâmicas de payload ou headers. Ele atua como resposta padrão quando o método ({method}) e endpoint ({endpoint}) coincidem.
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF7A00]" />
                        <h4 className="text-[12px] font-semibold text-white">
                          Avaliação das Regras Condicionais
                        </h4>
                      </div>

                      {groupSummaries.map((grp) => {
                        const isOpen = openGroups[grp.groupId] ?? true;
                        const groupConditions = conditions.filter(
                          (c) => c.groupName === grp.groupName
                        );

                        return (
                          <div
                            key={grp.groupId}
                            className={`rounded-[8px] overflow-hidden border ${
                              grp.passed
                                ? 'bg-[#0D2119] border-[#22C55E]/40'
                                : 'bg-[#1C1518] border-[#EF4444]/40'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setOpenGroups((prev) => ({
                                  ...prev,
                                  [grp.groupId]: !isOpen,
                                }))
                              }
                              className="w-full px-3 py-2 flex items-center justify-between text-[12px] font-semibold text-white hover:bg-black/20 cursor-pointer"
                            >
                              <div className="flex items-center gap-2">
                                <CheckCircle2
                                  className={`w-4 h-4 ${
                                    grp.passed
                                      ? 'text-[#22C55E]'
                                      : 'text-[#EF4444]'
                                  }`}
                                />
                                <span>
                                  {grp.groupName} ({grp.logicalOperator}) –{' '}
                                  {grp.matchedCount}/{grp.totalCount} atendidas
                                </span>
                              </div>
                              <ChevronDown
                                className={`w-4 h-4 text-[#9BA6B5] transition-transform ${
                                  isOpen ? '' : '-rotate-90'
                                }`}
                              />
                            </button>

                            {isOpen && (
                              <div className="px-3 pb-2.5 pt-1 bg-[#101820]/90 border-t border-white/10 divide-y divide-[#1E2734] text-[12px]">
                                {groupConditions.map((cond) => (
                                  <div
                                    key={cond.conditionId}
                                    className="py-2 flex items-center justify-between gap-2"
                                  >
                                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                                      <CheckCircle2
                                        className={`w-3.5 h-3.5 shrink-0 ${
                                          cond.matched
                                            ? 'text-[#22C55E]'
                                            : 'text-[#EF4444]'
                                        }`}
                                      />
                                      <span className="px-2 py-0.5 rounded bg-[#1A2332] border border-[#2B374B] text-[11px] font-medium text-[#D0D7E2]">
                                        {sourceLabel(cond.source)}
                                      </span>
                                      <span className="text-white font-medium font-mono text-[11px]">
                                        {cond.field}
                                      </span>
                                      <span className="text-[#9BA6B5]">{cond.operator || 'EQUALS'}</span>
                                      <span className="text-[#E8EDF2] font-mono text-[11px] bg-[#161D29] px-1.5 py-0.5 rounded">
                                        "{cond.expectedValue}"
                                      </span>
                                      <span className="text-[#8E9BAE] text-[10px]">
                                        (Recebido: <span className="text-[#FBBF24]">"{cond.actualValue}"</span>)
                                      </span>
                                    </div>
                                    <span className="text-[11px] text-[#9BA6B5] shrink-0 whitespace-nowrap">
                                      Peso: {cond.earnedWeight}/{cond.weight} pts
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                {/* Conclusão Box */}
                <div className="p-3 rounded-[8px] bg-[#141A24] border border-[#222C3B] space-y-1">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-white">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        activeCandidate.matched
                          ? 'text-[#22C55E]'
                          : 'text-[#EF4444]'
                      }`}
                    />
                    <span>
                      {activeCandidate.matched
                        ? 'Mock Elegível e Válido'
                        : 'Mock Rejeitado / Incompatível'}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#C4CDD8] leading-relaxed">
                    {activeCandidate.selectionReason ||
                      activeCandidate.rejectionReason ||
                      'Avaliação concluída pelo motor de matching.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="md:col-span-7 rounded-[12px] bg-[#11161F] border border-[#202937] p-8 text-center text-[#9BA6B5] text-[13px]">
                Selecione um mock candidato ao lado para inspecionar os detalhes de regras.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
