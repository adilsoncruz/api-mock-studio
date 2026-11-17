import React, { useEffect, useState } from 'react';
import {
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
  Share2,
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
  initialIntegrationId,
  onEvaluate,
}) => {
  const [scenarioId, setScenarioId] = useState<string>(
    initialScenarioId || scenarios[0]?.id || 'cenario_compra_sucesso'
  );

  const selectedScenario =
    scenarios.find((s) => s.id === scenarioId) || scenarios[0];

  const currentIntegrations = selectedScenario?.integrations || [];

  const [integrationId, setIntegrationId] = useState<string>(
    initialIntegrationId || currentIntegrations[0]?.id || 'int_ecom_cliente'
  );

  const selectedIntegration =
    currentIntegrations.find((i) => i.id === integrationId) ||
    currentIntegrations[0];

  // Collapsible request builder sections
  const [headersExpanded, setHeadersExpanded] = useState(true);
  const [queryExpanded, setQueryExpanded] = useState(false);
  const [bodyExpanded, setBodyExpanded] = useState(true);

  const [method, setMethod] = useState<HttpMethod>(
    selectedIntegration?.method || 'POST'
  );
  const [endpoint, setEndpoint] = useState<string>(
    selectedIntegration?.endpoint || '/ecommerce/checkout'
  );

  const [headersList, setHeadersList] = useState<
    Array<{ key: string; value: string }>
  >([
    { key: 'X-Scenario-Id', value: 'cenario_compra_sucesso' },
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
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>(
    'identidade_aprovada'
  );
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    grp_1: true,
    grp_2: true,
    grp_rep_1: true,
    grp_rep_2: true,
  });
  const [layoutMode, setLayoutMode] = useState<'stacked' | 'split'>('stacked');

  useEffect(() => {
    if (initialScenarioId) setScenarioId(initialScenarioId);
    if (initialIntegrationId) setIntegrationId(initialIntegrationId);
  }, [initialScenarioId, initialIntegrationId]);

  useEffect(() => {
    if (selectedIntegration) {
      setMethod(selectedIntegration.method);
      setEndpoint(selectedIntegration.endpoint);
    }
  }, [selectedIntegration]);

  const triggerEvaluation = async () => {
    if (!selectedScenario) return;
    setEvaluating(true);
    try {
      const headersObj: Record<string, string> = {};
      for (const h of headersList) {
        if (h.key.trim()) headersObj[h.key.trim()] = h.value;
      }
      if (!headersObj['X-Scenario-Id']) {
        headersObj['X-Scenario-Id'] = selectedScenario.id;
      }

      const queryObj: Record<string, string> = {};
      for (const q of queryList) {
        if (q.key.trim()) queryObj[q.key.trim()] = q.value;
      }

      const res = await onEvaluate({
        scenarioId: selectedScenario.id,
        integrationId: selectedIntegration?.id || '',
        method,
        endpoint,
        headers: headersObj,
        query: queryObj,
        body: bodyJson,
        recordInHistory: true,
      });
      setResult(res);
      if (res.selectedMock) {
        setSelectedCandidateId(res.selectedMock.id);
      } else if (res.candidates[0]) {
        setSelectedCandidateId(res.candidates[0].mockId);
      }
    } finally {
      setEvaluating(false);
    }
  };

  useEffect(() => {
    triggerEvaluation();
  }, [selectedScenario?.id, selectedIntegration?.id]);

  const handleReset = () => {
    setMethod('POST');
    setEndpoint('/ecommerce/checkout');
    setHeadersList([
      { key: 'X-Scenario-Id', value: selectedScenario?.id || 'cenario_compra_sucesso' },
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
      <div className="flex items-center gap-3.5">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center text-[#FF7A00]">
          <Search className="w-8 h-8 stroke-[2.2]" />
        </div>
        <div>
          <h1 className="text-[24px] font-bold text-white tracking-tight leading-tight">
            Match Inspector
          </h1>
          <p className="text-[13px] text-[#9BA6B5]">
            Simule uma requisição e veja como o mock será resolvido conforme a integração do
            cenário.
          </p>
        </div>
      </div>

      {/* Top Context Selector Bar */}
      <div className="flex flex-wrap items-center gap-4">
        {/* Cenário * */}
        <div className="flex items-center gap-2.5">
          <span className="text-[13px] font-medium text-[#D0D7E2] whitespace-nowrap">
            Cenário <span className="text-[#FF7A00]">*</span>
          </span>
          <div className="relative">
            <Layers className="w-4 h-4 text-[#FF7A00] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={selectedScenario?.id || ''}
              onChange={(e) => {
                const newId = e.target.value;
                setScenarioId(newId);
                const sc = scenarios.find((s) => s.id === newId);
                const scIntegs = sc?.integrations || [];
                if (scIntegs[0]) {
                  setIntegrationId(scIntegs[0].id);
                } else {
                  setIntegrationId('');
                }
              }}
              aria-label="Selecionar cenário"
              className="appearance-none pl-9 pr-9 py-2 rounded-[8px] bg-[#11161F] border border-[#242E3D] text-[13px] font-medium text-white outline-none cursor-pointer min-w-[230px]"
            >
              {scenarios.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#8E9BAE] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Integração * */}
        <div className="flex items-center gap-2.5">
          <span className="text-[13px] font-medium text-[#D0D7E2] whitespace-nowrap">
            Integração <span className="text-[#FF7A00]">*</span>
          </span>
          <div className="relative">
            <Share2 className="w-4 h-4 text-[#FF7A00] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={selectedIntegration?.id || ''}
              onChange={(e) => setIntegrationId(e.target.value)}
              aria-label="Selecionar integração"
              className="appearance-none pl-9 pr-9 py-2 rounded-[8px] bg-[#11161F] border border-[#242E3D] text-[13px] font-medium text-white outline-none cursor-pointer min-w-[220px]"
            >
              {currentIntegrations.length === 0 && (
                <option value="">Nenhuma integração cadastrada</option>
              )}
              {currentIntegrations.map((integ) => (
                <option key={integ.id} value={integ.id}>
                  {integ.name} [targetApiId: {integ.targetApiId || 'N/A'}]
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#8E9BAE] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Target API Badge Box */}
        {selectedIntegration?.targetApiId && (
          <div className="px-3 py-2 rounded-[8px] bg-[#11161F] border border-[#242E3D] flex items-center gap-1.5 text-[12px] font-mono">
            <span className="text-[#9BA6B5]">targetApiId:</span>
            <span className="font-semibold text-[#FFB366] bg-[#291804] px-1.5 py-0.5 rounded border border-[#F59E0B]/30">
              {selectedIntegration.targetApiId}
            </span>
          </div>
        )}

        {/* Read-only Strategy Box */}
        <div className="flex-1 min-w-[280px] px-4 py-2 rounded-[8px] bg-[#11161F] border border-[#242E3D] flex items-center gap-2.5 text-[13px]">
          <SlidersHorizontal className="w-4 h-4 text-[#FF7A00] shrink-0" />
          <span className="text-[#9BA6B5]">Estratégia:</span>
          <span className="font-semibold text-white">
            {selectedIntegration?.resolutionStrategy === 'DIRECT_MOCK_ID'
              ? 'Direct Mock ID'
              : 'Automatic Matching'}
          </span>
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
        {/* Requisição (simulação) */}
        <div
          className={`${
            layoutMode === 'stacked' ? 'w-full' : 'lg:col-span-5'
          } rounded-[12px] bg-[#11161F] border border-[#202937] p-4 space-y-3.5`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Send className="w-4 h-4 text-[#FF7A00]" />
              <h2 className="text-[15px] font-semibold text-white">
                Requisição (simulação)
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

          {/* Method + Endpoint Bar */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as HttpMethod)}
                aria-label="Método HTTP"
                className="appearance-none pl-3 pr-7 py-2 rounded-[8px] bg-[#2B1D52] border border-[#6D4AFF]/45 text-[12px] font-bold text-[#C4B5FD] outline-none cursor-pointer"
              >
                <option value="POST">POST</option>
                <option value="GET">GET</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#C4B5FD] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <input
              type="text"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-[8px] bg-[#151B26] border border-[#242E3D] focus:border-[#FF7A00] text-[13px] text-white outline-none"
            />
          </div>

          {/* Collapsible 1: Headers (2) */}
          <div className="rounded-[10px] bg-[#141A24] border border-[#222C3B] overflow-hidden">
            <button
              type="button"
              onClick={() => setHeadersExpanded((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center gap-2 text-[13px] font-semibold text-white hover:bg-[#19202D] transition-colors cursor-pointer"
            >
              {headersExpanded ? (
                <ChevronDown className="w-4 h-4 text-[#9BA6B5]" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#9BA6B5]" />
              )}
              <span>Headers ({headersList.length})</span>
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
                      className="col-span-5 px-2.5 py-1.5 rounded-[6px] bg-[#10151E] border border-[#242E3D] text-[12px] text-[#E8EDF2] outline-none"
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
                      className="col-span-6 px-2.5 py-1.5 rounded-[6px] bg-[#10151E] border border-[#242E3D] text-[12px] text-[#E8EDF2] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setHeadersList((prev) => prev.filter((_, i) => i !== idx))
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

          {/* Collapsible 2: Query (0) */}
          <div className="rounded-[10px] bg-[#141A24] border border-[#222C3B] overflow-hidden">
            <button
              type="button"
              onClick={() => setQueryExpanded((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center gap-2 text-[13px] font-semibold text-white hover:bg-[#19202D] transition-colors cursor-pointer"
            >
              {queryExpanded ? (
                <ChevronDown className="w-4 h-4 text-[#9BA6B5]" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#9BA6B5]" />
              )}
              <span>Query ({queryList.length})</span>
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
                      placeholder="source"
                      className="col-span-5 px-2.5 py-1.5 rounded-[6px] bg-[#10151E] border border-[#242E3D] text-[12px] text-[#E8EDF2] outline-none"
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
                      placeholder="checkout"
                      className="col-span-6 px-2.5 py-1.5 rounded-[6px] bg-[#10151E] border border-[#242E3D] text-[12px] text-[#E8EDF2] outline-none"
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
                    setQueryList((prev) => [
                      ...prev,
                      { key: 'source', value: 'checkout' },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#FF7A00] hover:text-[#FF9F3D] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar query param</span>
                </button>
              </div>
            )}
          </div>

          {/* Collapsible 3: Body (JSON) with Line Numbers */}
          <div className="rounded-[10px] bg-[#141A24] border border-[#222C3B] overflow-hidden">
            <button
              type="button"
              onClick={() => setBodyExpanded((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center gap-2 text-[13px] font-semibold text-white hover:bg-[#19202D] transition-colors cursor-pointer"
            >
              {bodyExpanded ? (
                <ChevronDown className="w-4 h-4 text-[#9BA6B5]" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#9BA6B5]" />
              )}
              <span>Body (JSON)</span>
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

          {/* Action Buttons: Limpar + Simular Requisição */}
          <div className="pt-1 flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-2.5 rounded-[8px] bg-[#161D29] hover:bg-[#1E2736] border border-[#283344] text-[13px] font-medium text-[#D0D7E2] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpar</span>
            </button>

            <button
              type="button"
              onClick={triggerEvaluation}
              disabled={evaluating}
              className="flex-1 py-2.5 px-4 rounded-[8px] bg-gradient-to-r from-[#FF850A] to-[#F26700] hover:from-[#FF9424] hover:to-[#FF7A00] text-white font-semibold text-[13px] inline-flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(255,122,0,0.3)] transition-all cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{evaluating ? 'Simulando...' : 'Simular Requisição'}</span>
            </button>
          </div>
        </div>

        {/* RESULTS AREA: Top Green Banner + 2 Sub-Columns */}
        <div
          className={`${
            layoutMode === 'stacked' ? 'w-full' : 'lg:col-span-7'
          } space-y-4`}
        >
          {/* Top Green Banner */}
          <div className="px-4 py-3 rounded-[10px] bg-gradient-to-r from-[#0D2B1D] via-[#0F261D] to-[#121A24] border border-[#22C55E]/45 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-[15px]">
              <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0" />
              <span className="text-[#E8EDF2]">Mock selecionado:</span>
              <span className="font-bold text-white">
                {result?.selectedMock?.name || 'identidade_aprovada'}
              </span>
            </div>

            <div className="flex items-center gap-3 text-[12px] text-[#C4CDD8]">
              <span>{candidates.length || 2} candidatos avaliados</span>
              <span className="text-[#475569]">|</span>
              <span className="font-semibold text-white tabular-nums">
                {result?.evaluationTimeMs ?? 3} ms
              </span>
            </div>
          </div>

          {/* 2 Sub-Columns: Candidatos avaliados (2) + Selected Candidate Rule Evaluation */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {/* Middle Column (5 cols): Candidatos avaliados (2) */}
            <div className="md:col-span-5 rounded-[12px] bg-[#11161F] border border-[#202937] p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Box className="w-4 h-4 text-[#FF7A00]" />
                <h3 className="text-[14px] font-semibold text-white">
                  Candidatos avaliados ({candidates.length})
                </h3>
              </div>

              <div className="space-y-3">
                {candidates.map((cand, idx) => {
                  const isWinner = idx === 0 && cand.matched;
                  const isActive = activeCandidate?.mockId === cand.mockId;
                  const matchedRulesCount = cand.evaluatedConditions.filter(
                    (c) => c.matched
                  ).length;
                  const totalRulesCount = cand.evaluatedConditions.length || 3;
                  const groupsCount = cand.evaluatedGroupsSummary.length || 2;

                  return (
                    <div
                      key={cand.mockId}
                      onClick={() => setSelectedCandidateId(cand.mockId)}
                      className={`p-3.5 rounded-[10px] border transition-all cursor-pointer space-y-2.5 ${
                        isWinner
                          ? 'bg-[#0E231B] border-[#22C55E]/70 shadow-[0_0_20px_rgba(34,197,94,0.12)]'
                          : isActive
                          ? 'bg-[#171F2C] border-[#FF7A00]/60'
                          : 'bg-[#141A24] border-[#222C3B] hover:border-[#303E52]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Box className="w-4 h-4 text-[#FF7A00] shrink-0" />
                          <span className="text-[13px] font-bold text-white truncate">
                            {cand.mockName}
                          </span>
                        </div>
                        {isWinner ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#0E3121] border border-[#22C55E]/50 text-[11px] font-semibold text-[#4ADE80] shrink-0">
                            Selecionado
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-[#1C2432] border border-[#2E3A4E] text-[11px] font-medium text-[#9BA6B5] shrink-0">
                            Não selecionado
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[12px] text-[#9BA6B5] pt-1 border-t border-white/5">
                        <span>
                          Pontuação:{' '}
                          <strong
                            className={
                              isWinner ? 'text-[#4ADE80]' : 'text-white'
                            }
                          >
                            {cand.totalScore}
                          </strong>
                        </span>
                        <span>
                          Regras:{' '}
                          <strong className="text-white">
                            {matchedRulesCount}/{totalRulesCount}
                          </strong>
                        </span>
                        <span>
                          Grupos: <strong className="text-white">{groupsCount}</strong>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Column (7 cols): Active Candidate Rule Breakdown */}
            {activeCandidate && (
              <div className="md:col-span-7 rounded-[12px] bg-[#11161F] border border-[#202937] p-4 space-y-4">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Box className="w-4 h-4 text-[#FF7A00]" />
                    <h3 className="text-[15px] font-bold text-white">
                      {activeCandidate.mockName}
                    </h3>
                  </div>
                  <button
                    type="button"
                    className="p-1 rounded hover:bg-[#1B2331] text-[#8E9BAE] hover:text-white"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </div>

                {/* Top 3 Score Metrics Box */}
                <div className="grid grid-cols-3 rounded-[8px] bg-[#151B26] border border-[#222C3B] divide-x divide-[#222C3B] text-center py-2.5">
                  <div className="px-2 flex items-center justify-center gap-1.5 text-[12px]">
                    <span className="text-[#9BA6B5]">Pontuação</span>
                    <span className="text-[16px] font-bold text-[#4ADE80] tabular-nums">
                      {activeCandidate.totalScore}
                    </span>
                  </div>
                  <div className="px-2 flex items-center justify-center gap-1.5 text-[12px]">
                    <span className="text-[#9BA6B5]">Regras</span>
                    <span className="text-[16px] font-bold text-white tabular-nums">
                      {
                        activeCandidate.evaluatedConditions.filter((c) => c.matched)
                          .length
                      }
                      /{activeCandidate.evaluatedConditions.length || 3}
                    </span>
                  </div>
                  <div className="px-2 flex items-center justify-center gap-1.5 text-[12px]">
                    <span className="text-[#9BA6B5]">Grupos</span>
                    <span className="text-[16px] font-bold text-white tabular-nums">
                      {activeCandidate.evaluatedGroupsSummary.length || 2}
                    </span>
                  </div>
                </div>

                {/* Avaliação das Regras */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-[#FF7A00]" />
                    <h4 className="text-[13px] font-semibold text-white">
                      Avaliação das Regras
                    </h4>
                  </div>

                  {activeCandidate.evaluatedGroupsSummary.map((grp) => {
                    const isOpen = openGroups[grp.groupId] ?? true;
                    const groupConditions = activeCandidate.evaluatedConditions.filter(
                      (c) => c.groupName === grp.groupName
                    );

                    return (
                      <div
                        key={grp.groupId}
                        className="rounded-[8px] bg-[#0D2119] border border-[#22C55E]/40 overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOpenGroups((prev) => ({
                              ...prev,
                              [grp.groupId]: !isOpen,
                            }))
                          }
                          className="w-full px-3 py-2 flex items-center justify-between text-[12px] font-semibold text-white hover:bg-[#122B21] cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                            <span>
                              {grp.groupName} ({grp.logicalOperator}) –{' '}
                              {grp.matchedCount}/{grp.totalCount}
                            </span>
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 text-[#9BA6B5] transition-transform ${
                              isOpen ? '' : '-rotate-90'
                            }`}
                          />
                        </button>

                        {isOpen && (
                          <div className="px-3 pb-2.5 pt-1 bg-[#101820]/90 border-t border-[#22C55E]/25 divide-y divide-[#1E2734] text-[12px]">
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
                                  <span className="text-white font-medium">
                                    {cond.field}
                                  </span>
                                  <span className="text-[#9BA6B5]">=</span>
                                  <span className="text-[#E8EDF2]">
                                    {cond.expectedValue}
                                  </span>
                                </div>
                                <span className="text-[11px] text-[#9BA6B5] shrink-0 whitespace-nowrap">
                                  (Peso: {cond.weight})
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Conclusão Box */}
                <div className="p-3.5 rounded-[8px] bg-[#141A24] border border-[#222C3B] space-y-1.5">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-white">
                    <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                    <span>Conclusão</span>
                  </div>
                  <p className="text-[12px] text-[#C4CDD8] leading-relaxed">
                    Todas as condições obrigatórias foram atendidas.
                    <br />
                    Pontuação total:{' '}
                    <strong className="text-white">
                      {activeCandidate.totalScore}.
                    </strong>
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
