import React, { useState } from 'react';
import { Play, Plus, X, ArrowRight } from 'lucide-react';
import type { FlowStepResult, KeyValueRow, ResolutionLog, Scenario } from '../types';

interface SimulatorPageProps {
  scenarios: Scenario[];
  simulatorMode: 'flow' | 'resolve';
  onChangeSimulatorMode: (mode: 'flow' | 'resolve') => void;
  flowScenarioId: string;
  onChangeFlowScenarioId: (scenarioId: string) => void;
  flowSteps: FlowStepResult[];
  runningFlow: boolean;
  onRunDistributedFlow: (params: {
    scenarioId?: string;
    downstreamAttemptedScenarioHeader?: string;
    sdkConfig: {
      alwaysTryMock: boolean;
      alwaysTryMockBy: string[];
      fallbackMode: 'MOCK_THEN_REAL' | 'MOCK_ONLY' | 'REAL_ONLY';
    };
    clientTierHeader?: string;
    customerId?: string;
  }) => Promise<void>;
  lastResolveResult: ResolutionLog | null;
  onRunSingleResolve: (payload: {
    scenarioId?: string;
    request: {
      host: string;
      method: string;
      path: string;
      query: Record<string, string>;
      headers: Record<string, string>;
      body?: Record<string, unknown>;
      soapAction?: string;
      rawXmlBody?: string;
    };
  }) => Promise<void>;
}

export const SimulatorPage: React.FC<SimulatorPageProps> = ({
  scenarios,
  simulatorMode,
  onChangeSimulatorMode,
  flowScenarioId,
  onChangeFlowScenarioId,
  flowSteps,
  runningFlow,
  onRunDistributedFlow,
  lastResolveResult,
  onRunSingleResolve,
}) => {
  // Simplified Scenario Flow state
  const [flowFallbackMode, setFlowFallbackMode] = useState<
    'MOCK_THEN_REAL' | 'MOCK_ONLY' | 'REAL_ONLY'
  >('MOCK_THEN_REAL');

  // Single /resolve local controls
  const [selectedPreset, setSelectedPreset] = useState<string>('ultra');
  const [resolveScenarioId, setResolveScenarioId] = useState<string>('checkout-payment-failure');
  const [resolveHost, setResolveHost] = useState<string>('payment.example.com');
  const [resolveMethod, setResolveMethod] = useState<string>('POST');
  const [resolvePath, setResolvePath] = useState<string>('/payments');
  const [resolveQueryRows, setResolveQueryRows] = useState<KeyValueRow[]>([
    { key: 'channel', value: 'MOBILE' },
    { key: 'region', value: 'BR' },
  ]);
  const [resolveHeaderRows, setResolveHeaderRows] = useState<KeyValueRow[]>([
    { key: 'X-Client-Type', value: 'premium' },
    { key: 'X-Device-OS', value: 'iOS' },
    { key: 'Content-Type', value: 'application/json' },
  ]);
  const [resolveBodyJson, setResolveBodyJson] = useState<string>(
    '{\n  "customerId": "123",\n  "amount": 459.90,\n  "currency": "BRL",\n  "paymentMethod": {\n    "type": "CREDIT_CARD",\n    "installments": 3\n  }\n}'
  );
  const [resolveSoapAction, setResolveSoapAction] = useState<string>('');
  const [resolveXmlBody, setResolveXmlBody] = useState<string>('');

  const applyPreset = (presetKey: string) => {
    setSelectedPreset(presetKey);
    if (presetKey === 'ultra') {
      setResolveScenarioId('checkout-payment-failure');
      setResolveHost('payment.example.com');
      setResolveMethod('POST');
      setResolvePath('/payments');
      setResolveQueryRows([
        { key: 'channel', value: 'MOBILE' },
        { key: 'region', value: 'BR' },
      ]);
      setResolveHeaderRows([
        { key: 'X-Client-Type', value: 'premium' },
        { key: 'X-Device-OS', value: 'iOS' },
        { key: 'Content-Type', value: 'application/json' },
      ]);
      setResolveBodyJson(
        '{\n  "customerId": "123",\n  "amount": 459.90,\n  "currency": "BRL",\n  "paymentMethod": {\n    "type": "CREDIT_CARD",\n    "installments": 3\n  }\n}'
      );
      setResolveSoapAction('');
      setResolveXmlBody('');
    } else if (presetKey === 'vip') {
      setResolveScenarioId('checkout-payment-failure');
      setResolveHost('payment.example.com');
      setResolveMethod('POST');
      setResolvePath('/payments');
      setResolveQueryRows([]);
      setResolveHeaderRows([
        { key: 'X-Client-Type', value: 'premium' },
        { key: 'Content-Type', value: 'application/json' },
      ]);
      setResolveBodyJson('{\n  "customerId": "123",\n  "amount": 150.00\n}');
      setResolveSoapAction('');
      setResolveXmlBody('');
    } else if (presetKey === 'tiebreak') {
      setResolveScenarioId('checkout-payment-failure');
      setResolveHost('payment.example.com');
      setResolveMethod('POST');
      setResolvePath('/payments');
      setResolveQueryRows([]);
      setResolveHeaderRows([
        { key: 'X-Client-Type', value: 'premium' },
        { key: 'Content-Type', value: 'application/json' },
      ]);
      setResolveBodyJson('{\n  "customerId": "999",\n  "amount": 80.00\n}');
      setResolveSoapAction('');
      setResolveXmlBody('');
    } else if (presetKey === 'soap') {
      setResolveScenarioId('soap-legacy-billing');
      setResolveHost('erp-soap.example.com');
      setResolveMethod('POST');
      setResolvePath('/ws/BillingService');
      setResolveQueryRows([]);
      setResolveHeaderRows([{ key: 'Content-Type', value: 'text/xml' }]);
      setResolveSoapAction('http://erp.example.com/Billing/IssueInvoice');
      setResolveXmlBody(
        '<InvoiceRequest><TaxId>99.999.999/0001-99</TaxId><Country>BR</Country></InvoiceRequest>'
      );
    }
  };

  const handleSubmitSingleResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    let parsedBody: Record<string, unknown> | undefined;
    try {
      parsedBody = resolveBodyJson.trim() ? JSON.parse(resolveBodyJson) : undefined;
    } catch {
      parsedBody = undefined;
    }

    const query: Record<string, string> = {};
    for (const row of resolveQueryRows) {
      if (row.key.trim()) {
        query[row.key.trim()] = row.value;
      }
    }

    const headers: Record<string, string> = {};
    for (const row of resolveHeaderRows) {
      if (row.key.trim()) {
        headers[row.key.trim()] = row.value;
      }
    }

    await onRunSingleResolve({
      scenarioId: resolveScenarioId || undefined,
      request: {
        host: resolveHost,
        method: resolveMethod,
        path: resolvePath,
        query,
        headers,
        body: parsedBody,
        soapAction: resolveSoapAction || undefined,
        rawXmlBody: resolveXmlBody || undefined,
      },
    });
  };

  const triggerFlowExecution = () => {
    onRunDistributedFlow({
      scenarioId: flowScenarioId || undefined,
      sdkConfig: {
        alwaysTryMock: false,
        alwaysTryMockBy: ['payment.example.com', 'fraud.example.com'],
        fallbackMode: flowFallbackMode,
      },
      clientTierHeader: 'premium',
      customerId: '123',
    });
  };

  return (
    <div className="space-y-6">
      {/* Clean Mode Switcher */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-md">
          <button
            type="button"
            onClick={() => onChangeSimulatorMode('resolve')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              simulatorMode === 'resolve'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Testar Request (/resolve)
          </button>
          <button
            type="button"
            onClick={() => onChangeSimulatorMode('flow')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              simulatorMode === 'flow'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Simular Fluxo do Cenário
          </button>
        </div>
      </div>

      {simulatorMode === 'resolve' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Request Builder */}
          <form
            onSubmit={handleSubmitSingleResolve}
            className="lg:col-span-5 border border-slate-800 rounded-lg bg-slate-900/40 p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <h2 className="text-sm font-semibold text-slate-200">Request HTTP</h2>
              <div className="flex items-center gap-2">
                <label className="text-[11px] font-mono text-slate-400">Preset:</label>
                <select
                  value={selectedPreset}
                  onChange={(e) => applyPreset(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-xs font-mono text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  <option value="ultra">1. REST Completo</option>
                  <option value="vip">2. Cliente VIP</option>
                  <option value="tiebreak">3. Desempate por Prioridade</option>
                  <option value="soap">4. SOAP / XML</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Cenário (X-Scenario-Id)
              </label>
              <select
                value={resolveScenarioId}
                onChange={(e) => setResolveScenarioId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs font-mono text-slate-100"
              >
                <option value="">(Global — Sem Cenário)</option>
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} (v{s.version})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Método</label>
                <select
                  value={resolveMethod}
                  onChange={(e) => setResolveMethod(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs font-mono text-slate-100"
                >
                  <option value="POST">POST</option>
                  <option value="GET">GET</option>
                  <option value="PUT">PUT</option>
                  <option value="DELETE">DELETE</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1">Host</label>
                <input
                  type="text"
                  value={resolveHost}
                  onChange={(e) => setResolveHost(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs font-mono text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Path</label>
              <input
                type="text"
                value={resolvePath}
                onChange={(e) => setResolvePath(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs font-mono text-slate-100"
              />
            </div>

            {/* Query String Builder */}
            <div className="pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-300">Query Params</span>
                <button
                  type="button"
                  onClick={() => setResolveQueryRows([...resolveQueryRows, { key: '', value: '' }])}
                  className="inline-flex items-center gap-1 text-xs font-mono text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar
                </button>
              </div>
              {resolveQueryRows.length === 0 ? (
                <div className="text-[11px] text-slate-500 font-mono">Nenhum parâmetro</div>
              ) : (
                <div className="space-y-2">
                  {resolveQueryRows.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="chave"
                        value={row.key}
                        onChange={(e) => {
                          const next = [...resolveQueryRows];
                          next[idx] = { ...row, key: e.target.value };
                          setResolveQueryRows(next);
                        }}
                        className="w-1/2 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      />
                      <input
                        type="text"
                        placeholder="valor"
                        value={row.value}
                        onChange={(e) => {
                          const next = [...resolveQueryRows];
                          next[idx] = { ...row, value: e.target.value };
                          setResolveQueryRows(next);
                        }}
                        className="w-1/2 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setResolveQueryRows(resolveQueryRows.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-slate-500 hover:text-red-400 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Headers Builder */}
            <div className="pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-300">Headers</span>
                <button
                  type="button"
                  onClick={() =>
                    setResolveHeaderRows([...resolveHeaderRows, { key: '', value: '' }])
                  }
                  className="inline-flex items-center gap-1 text-xs font-mono text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar
                </button>
              </div>
              {resolveHeaderRows.length === 0 ? (
                <div className="text-[11px] text-slate-500 font-mono">Nenhum header</div>
              ) : (
                <div className="space-y-2">
                  {resolveHeaderRows.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Header"
                        value={row.key}
                        onChange={(e) => {
                          const next = [...resolveHeaderRows];
                          next[idx] = { ...row, key: e.target.value };
                          setResolveHeaderRows(next);
                        }}
                        className="w-1/2 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      />
                      <input
                        type="text"
                        placeholder="Valor"
                        value={row.value}
                        onChange={(e) => {
                          const next = [...resolveHeaderRows];
                          next[idx] = { ...row, value: e.target.value };
                          setResolveHeaderRows(next);
                        }}
                        className="w-1/2 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setResolveHeaderRows(resolveHeaderRows.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-slate-500 hover:text-red-400 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {resolveSoapAction ? (
              <div className="pt-2 border-t border-slate-800/80 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    SOAPAction
                  </label>
                  <input
                    type="text"
                    value={resolveSoapAction}
                    onChange={(e) => setResolveSoapAction(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    XML Payload
                  </label>
                  <textarea
                    rows={3}
                    value={resolveXmlBody}
                    onChange={(e) => setResolveXmlBody(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2.5 text-xs font-mono text-slate-100"
                  />
                </div>
              </div>
            ) : (
              <div className="pt-2 border-t border-slate-800/80">
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Body (JSON)
                </label>
                <textarea
                  rows={5}
                  value={resolveBodyJson}
                  onChange={(e) => setResolveBodyJson(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-md p-3 text-xs font-mono text-slate-100"
                />
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-md transition-colors cursor-pointer"
            >
              Testar Resolução
            </button>
          </form>

          {/* Resolution Result */}
          <div className="lg:col-span-7 border border-slate-800 rounded-lg bg-slate-900/40 p-6">
            {lastResolveResult ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
                  <div>
                    <span className="text-xs font-mono text-slate-400">Resultado</span>
                    <h3 className="text-base font-bold text-slate-100 mt-0.5">
                      {lastResolveResult.matched
                        ? `Mock Vencedor: ${lastResolveResult.selectedMockId}`
                        : 'Nenhum Mock Compatível (Segue para API Real)'}
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums text-xs">
                    <span className="text-blue-400 font-semibold">
                      Modo: {lastResolveResult.resolutionMode}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-300">
                      Score: <strong className="text-slate-100">{lastResolveResult.score}</strong>
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-300">
                      Prioridade:{' '}
                      <strong className="text-slate-100">{lastResolveResult.priority}</strong>
                    </span>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-300 mb-2.5">
                    Candidatos Avaliados ({lastResolveResult.candidates.length})
                  </h4>
                  <div className="border border-slate-800 rounded-lg divide-y divide-slate-800 overflow-hidden">
                    {lastResolveResult.candidates.map((cand, idx) => {
                      const isWinner =
                        lastResolveResult.matched &&
                        cand.mockId === lastResolveResult.selectedMockId;
                      return (
                        <div
                          key={cand.mockId}
                          className={`p-3.5 text-xs font-mono tabular-nums space-y-1.5 ${
                            isWinner ? 'bg-blue-950/30' : 'bg-slate-950/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-slate-500">#{idx + 1}</span>
                              <span className="font-bold text-slate-100">{cand.mockId}</span>
                              {cand.expired ? (
                                <span className="text-red-400">· EXPIRADO</span>
                              ) : isWinner ? (
                                <span className="text-blue-400 font-semibold">· VENCEDOR</span>
                              ) : cand.matched ? (
                                <span className="text-emerald-400">· COMPATÍVEL</span>
                              ) : (
                                <span className="text-slate-500">· NÃO ATENDEU</span>
                              )}
                            </div>
                            <div className="text-slate-400">
                              Score <strong className="text-slate-200">{cand.score}</strong> · Prio{' '}
                              <strong className="text-slate-200">{cand.priority}</strong>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] pt-1">
                            {Object.entries(cand.matchedCriteria).map(([k, v]) => (
                              <span key={k} className="text-emerald-300">
                                ✓ <span className="text-slate-400">{k}:</span> {v}
                              </span>
                            ))}
                            {cand.failedCriteria &&
                              Object.entries(cand.failedCriteria).map(([k, v]) => (
                                <span key={k} className="text-red-400">
                                  ✗ <span className="text-slate-400">{k}:</span> {v}
                                </span>
                              ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {lastResolveResult.response && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-semibold text-slate-300">
                        Resposta Retornada (HTTP {lastResolveResult.response.status} ·{' '}
                        {lastResolveResult.latencyMs}ms)
                      </h4>
                      {lastResolveResult.interpolatedVariables &&
                        lastResolveResult.interpolatedVariables.length > 0 && (
                          <span className="text-[11px] font-mono text-emerald-400">
                            {lastResolveResult.interpolatedVariables.length} variável(is) dinâmica(s)
                            aplicada(s)
                          </span>
                        )}
                    </div>
                    <pre className="bg-slate-950 border border-slate-800 rounded-lg p-4 text-xs font-mono text-slate-200 overflow-x-auto">
                      {JSON.stringify(lastResolveResult.response, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                Clique em <strong>Testar Resolução</strong> para avaliar os mocks candidatos.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Simplified Scenario Flow View */
        <div className="space-y-6">
          {/* Top Compact Control Bar */}
          <div className="border border-slate-800 rounded-lg bg-slate-900/40 p-4 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 max-w-2xl">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Cenário (X-Scenario-Id)
                </label>
                <select
                  value={flowScenarioId}
                  onChange={(e) => onChangeFlowScenarioId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  <option value="">(Sem Cenário — Fluxo 100% API Real)</option>
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id} — {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Política do SDK quando não há Mock
                </label>
                <select
                  value={flowFallbackMode}
                  onChange={(e) =>
                    setFlowFallbackMode(
                      e.target.value as 'MOCK_THEN_REAL' | 'MOCK_ONLY' | 'REAL_ONLY'
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  <option value="MOCK_THEN_REAL">MOCK_THEN_REAL (Segue para API Real)</option>
                  <option value="MOCK_ONLY">MOCK_ONLY (Bloqueia chamada externa)</option>
                  <option value="REAL_ONLY">REAL_ONLY (Ignora mocks)</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={triggerFlowExecution}
              disabled={runningFlow}
              className="py-2 px-5 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-md transition-colors inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              {runningFlow ? 'Executando...' : 'Simular Chamadas do Cenário'}
            </button>
          </div>

          {/* Clean Pipeline of Integrations */}
          <div className="border border-slate-800 rounded-lg bg-slate-900/40 divide-y divide-slate-800 overflow-hidden">
            {flowSteps.map((step) => {
              const isMock = step.outcome === 'MOCK_RESOLVED';
              const isReal = step.outcome === 'REAL_API';

              return (
                <div
                  key={step.stepOrder}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-900/60 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-mono text-slate-500">
                        0{step.stepOrder}.
                      </span>
                      <span className="text-sm font-semibold text-slate-100">
                        {step.serviceName}
                      </span>
                      <span className="text-xs font-mono text-slate-400">
                        ({step.integrationId})
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-400 truncate">
                      <span className="text-slate-300">{step.method}</span> {step.realUrl}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums shrink-0">
                    <div className="flex items-center gap-2">
                      <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                      {isMock ? (
                        <span className="text-blue-400 font-semibold">
                          MOCK ({step.resolution?.selectedMockId})
                        </span>
                      ) : isReal ? (
                        <span className="text-emerald-400 font-semibold">
                          API REAL (Passthrough)
                        </span>
                      ) : (
                        <span className="text-red-400 font-semibold">
                          BLOQUEADO (MOCK_ONLY)
                        </span>
                      )}
                    </div>

                    <span className="text-slate-600">·</span>

                    <span
                      className={
                        step.finalStatus >= 400
                          ? 'text-amber-400 font-semibold'
                          : 'text-emerald-400 font-semibold'
                      }
                    >
                      HTTP {step.finalStatus}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
