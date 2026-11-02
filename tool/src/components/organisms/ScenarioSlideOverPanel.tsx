import React, { useState } from 'react';
import { Edit3, Play, Plus, Trash2, X } from 'lucide-react';
import type { Integration, MockDefinition, Scenario } from '../../types';
import { ModeSwitchButton } from '../atoms/ModeSwitchButton';
import { IntegrationAddSelector } from '../molecules/IntegrationAddSelector';

interface ScenarioSlideOverPanelProps {
  scenario: Scenario;
  integrations: Integration[];
  mocks: MockDefinition[];
  onClose: () => void;
  onEditScenario: (scenario: Scenario) => void;
  onPublishScenario: (scenarioId: string) => void;
  onSimulateFlow: (scenarioId: string) => void;
  onUpdateBinding: (
    scenarioId: string,
    integrationId: string,
    resolutionMode: 'EXPLICIT' | 'MATCH' | '',
    mockId?: string
  ) => void;
  onCreateIntegrationInline: (newInteg: {
    id: string;
    name: string;
    protocol: 'HTTP' | 'SOAP';
    host: string;
    method: string;
    path: string;
  }) => Promise<void>;
  onOpenMockEditorForIntegration: (
    scenario: Scenario,
    integration: Integration,
    explicitMockId?: string
  ) => void;
}

export const ScenarioSlideOverPanel: React.FC<ScenarioSlideOverPanelProps> = ({
  scenario,
  integrations,
  mocks,
  onClose,
  onEditScenario,
  onPublishScenario,
  onSimulateFlow,
  onUpdateBinding,
  onCreateIntegrationInline,
  onOpenMockEditorForIntegration,
}) => {
  const [showNewIntegrationInline, setShowNewIntegrationInline] = useState(false);
  const [newIntegrationForm, setNewIntegrationForm] = useState({
    id: 'invoice.pdf.generate',
    name: 'Invoice PDF Generator API',
    protocol: 'HTTP' as 'HTTP' | 'SOAP',
    host: 'pdf-service.example.com',
    method: 'POST',
    path: '/v1/pdf/generate',
  });

  const unmockedIntegrations = integrations.filter((i) => !scenario.bindings?.[i.id]);
  const mockedEntries = Object.entries(scenario.bindings || {});

  const handleInlineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIntegrationForm.id.trim() || !newIntegrationForm.host.trim()) return;
    await onCreateIntegrationInline(newIntegrationForm);
    setShowNewIntegrationInline(false);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-slate-900 border-l border-slate-800 h-full flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Panel Header */}
        <div className="px-6 py-5 border-b border-slate-800 bg-slate-950/90 flex flex-col gap-4 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono tabular-nums mb-1.5">
                <span>
                  X-Scenario-Id: <strong className="text-slate-100">{scenario.id}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>Version: v{scenario.version}</span>
                <span aria-hidden="true">·</span>
                <span className={scenario.immutable ? 'text-emerald-400' : 'text-amber-400'}>
                  {scenario.immutable ? 'Immutable Published Snapshot' : 'Editable Draft'}
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-100">{scenario.name}</h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-md transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
              Fechar
            </button>
          </div>

          <div className="pl-3.5 border-l-2 border-blue-500/50">
            <p className="text-xs text-slate-300 leading-relaxed">{scenario.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onEditScenario(scenario)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Configure Scenario Integrations
            </button>
            <button
              type="button"
              onClick={() => onPublishScenario(scenario.id)}
              className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer font-mono tabular-nums"
            >
              Publish Snapshot (v{scenario.version + 1})
            </button>
            <button
              type="button"
              onClick={() => onSimulateFlow(scenario.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Simulate Payment Flow
            </button>
          </div>
        </div>

        {/* Scrollable Panel Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {showNewIntegrationInline && (
            <form
              onSubmit={handleInlineSubmit}
              className="p-4 bg-slate-950 border border-slate-800 rounded-lg space-y-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-semibold text-slate-200">
                    Register New External Integration Service
                  </h4>
                  <p className="text-slate-400 text-[11px] mt-0.5">
                    Add a microservice or external API (e.g. pdf.generate, boleto.issue) to bind
                    mocks to in Scenarios.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewIntegrationInline(false)}
                  className="text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Integration ID (e.g. pdf.generate)"
                  value={newIntegrationForm.id}
                  onChange={(e) =>
                    setNewIntegrationForm({ ...newIntegrationForm, id: e.target.value })
                  }
                  className="bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 font-mono text-slate-100"
                />
                <input
                  type="text"
                  required
                  placeholder="Service Name"
                  value={newIntegrationForm.name}
                  onChange={(e) =>
                    setNewIntegrationForm({ ...newIntegrationForm, name: e.target.value })
                  }
                  className="bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-slate-100"
                />
                <select
                  value={newIntegrationForm.method}
                  onChange={(e) =>
                    setNewIntegrationForm({
                      ...newIntegrationForm,
                      method: e.target.value,
                    })
                  }
                  className="bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 font-mono text-slate-100"
                >
                  <option value="POST">POST</option>
                  <option value="GET">GET</option>
                  <option value="PUT">PUT</option>
                  <option value="DELETE">DELETE</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Host (e.g. pdf-service.example.com)"
                  value={newIntegrationForm.host}
                  onChange={(e) =>
                    setNewIntegrationForm({ ...newIntegrationForm, host: e.target.value })
                  }
                  className="bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 font-mono text-slate-100"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Path (/v1/pdf/generate)"
                    value={newIntegrationForm.path}
                    onChange={(e) =>
                      setNewIntegrationForm({
                        ...newIntegrationForm,
                        path: e.target.value,
                      })
                    }
                    className="flex-1 bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 font-mono text-slate-100"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            </form>
          )}

          <div>
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-200">
                  Integrações Mockadas neste Cenário ({mockedEntries.length})
                </h3>
                <div className="mt-1.5 pl-3.5 border-l-2 border-slate-700">
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Adicione ao cenário{' '}
                    <strong className="text-slate-200">
                      somente as integrações que serão mockadas
                    </strong>{' '}
                    (por <code className="text-blue-400">Mock ID explícito</code> ou{' '}
                    <code className="text-blue-400">Match dinâmico</code>). As APIs que não estão
                    listadas abaixo são chamadas normalmente no serviço real.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNewIntegrationInline(!showNewIntegrationInline)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono text-slate-200 bg-slate-800 hover:bg-slate-700 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start"
              >
                <Plus className="w-3.5 h-3.5" />
                Cadastrar Nova API
              </button>
            </div>

            <IntegrationAddSelector
              unmockedIntegrations={unmockedIntegrations}
              onAddIntegration={(targetInteg, mode) => {
                const candidateMocksForTarget = mocks.filter(
                  (m) =>
                    m.integrationId === targetInteg.id ||
                    (m.request.host.toLowerCase() === targetInteg.host.toLowerCase() &&
                      m.request.method.toUpperCase() === targetInteg.method.toUpperCase())
                );
                const defaultMockId =
                  mode === 'EXPLICIT'
                    ? candidateMocksForTarget[0]?.id ||
                      `mock-${targetInteg.id.replace(/\./g, '-')}-error`
                    : undefined;
                onUpdateBinding(scenario.id, targetInteg.id, mode, defaultMockId);
              }}
            />

            {mockedEntries.length === 0 ? (
              <div className="p-6 border border-slate-800 rounded-lg bg-slate-950/40 text-center space-y-1.5">
                <div className="text-xs font-mono text-slate-300 font-semibold">
                  Nenhuma integração mockada neste cenário (100% Real API Passthrough)
                </div>
                <p className="text-xs text-slate-400 max-w-xl mx-auto">
                  Todas as chamadas seguem para as APIs reais. Use a barra acima para adicionar
                  apenas as integrações que devem retornar mock neste cenário.
                </p>
              </div>
            ) : (
              <div className="border border-slate-800 rounded-lg divide-y divide-slate-800 overflow-hidden bg-slate-950/30">
                {mockedEntries.map(([integId, binding]) => {
                  const integ = integrations.find((i) => i.id === integId) || {
                    id: integId,
                    name: integId,
                    protocol: 'HTTP' as const,
                    host: 'unknown.example.com',
                    method: 'POST',
                    path: '/',
                  };
                  const currentMode = binding.resolutionMode;
                  const candidateMocksForInteg = mocks.filter(
                    (m) =>
                      m.integrationId === integ.id ||
                      (m.request.host.toLowerCase() === integ.host.toLowerCase() &&
                        m.request.method.toUpperCase() === integ.method.toUpperCase())
                  );

                  return (
                    <div
                      key={integ.id}
                      className="p-4 bg-blue-950/15 hover:bg-blue-950/25 transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-sm text-slate-100">
                              {integ.id}
                            </span>
                            <span className="text-xs text-slate-400">— {integ.name}</span>
                          </div>
                          <div className="mt-1 pl-3 border-l-2 border-slate-700 font-mono text-xs text-slate-300">
                            <span className="text-blue-400 font-semibold">{integ.method}</span>{' '}
                            <span>{integ.host}</span>
                            <span className="text-slate-400">{integ.path}</span>
                            <span className="text-slate-500"> · Protocol: {integ.protocol}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
                          <div className="inline-flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-md">
                            <ModeSwitchButton
                              active={currentMode === 'EXPLICIT'}
                              onClick={() =>
                                onUpdateBinding(
                                  scenario.id,
                                  integ.id,
                                  'EXPLICIT',
                                  binding?.mockId ||
                                    candidateMocksForInteg[0]?.id ||
                                    `mock-${integ.id.replace(/\./g, '-')}-error`
                                )
                              }
                            >
                              EXPLICIT (Mock ID)
                            </ModeSwitchButton>
                            <ModeSwitchButton
                              active={currentMode === 'MATCH'}
                              onClick={() => onUpdateBinding(scenario.id, integ.id, 'MATCH')}
                            >
                              MATCH (Dynamic)
                            </ModeSwitchButton>
                          </div>

                          <button
                            type="button"
                            onClick={() => onUpdateBinding(scenario.id, integ.id, '')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono text-rose-400 hover:text-rose-300 bg-slate-950 hover:bg-rose-950/40 border border-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            title="Remover integração do cenário (voltará a chamar a API Real)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remover
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-800/80 pl-3.5 border-l-2 border-blue-500/50 text-xs">
                        {currentMode === 'EXPLICIT' && (
                          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                            <div className="md:col-span-5">
                              <label className="block text-[11px] font-mono text-slate-400 mb-1">
                                1. Selecionar Mock Registrado ({candidateMocksForInteg.length}{' '}
                                disponíveis):
                              </label>
                              <select
                                value={binding?.mockId || ''}
                                onChange={(e) =>
                                  onUpdateBinding(
                                    scenario.id,
                                    integ.id,
                                    'EXPLICIT',
                                    e.target.value
                                  )
                                }
                                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-blue-500"
                              >
                                {candidateMocksForInteg.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.id} — HTTP {m.response.status} ({m.name})
                                  </option>
                                ))}
                                {binding?.mockId &&
                                  !candidateMocksForInteg.some(
                                    (m) => m.id === binding.mockId
                                  ) && (
                                    <option value={binding.mockId}>
                                      {binding.mockId} (Custom Mock ID)
                                    </option>
                                  )}
                              </select>
                            </div>

                            <div className="md:col-span-5">
                              <label className="block text-[11px] font-mono text-slate-400 mb-1">
                                2. Ou Definir / Digitar Mock ID Explícito:
                              </label>
                              <input
                                type="text"
                                value={binding?.mockId || ''}
                                onChange={(e) =>
                                  onUpdateBinding(
                                    scenario.id,
                                    integ.id,
                                    'EXPLICIT',
                                    e.target.value
                                  )
                                }
                                placeholder={`ex: mock-${integ.id.replace(/\./g, '-')}-error`}
                                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs font-mono text-blue-300 focus:outline-none focus:border-blue-500"
                              />
                            </div>

                            <div className="md:col-span-2">
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenMockEditorForIntegration(scenario, integ, binding?.mockId)
                                }
                                className="w-full py-1.5 px-3 text-xs font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 rounded whitespace-nowrap shrink-0 cursor-pointer text-center"
                              >
                                {mocks.some((m) => m.id === binding?.mockId)
                                  ? 'Edit Mock'
                                  : '+ Define Mock'}
                              </button>
                            </div>
                          </div>
                        )}
                        {currentMode === 'MATCH' && (
                          <div className="font-mono text-slate-300">
                            Matching Dinâmico Ativo: avalia {candidateMocksForInteg.length} mock(s)
                            candidato(s) para <span className="text-blue-400">{integ.host}</span>{' '}
                            via Specificity Score (Query, Header, Body/JSONPath, XPath).
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
