import React from 'react';
import { Trash2, X } from 'lucide-react';
import type {
  Integration,
  MockDefinition,
  ScenarioBindingsDraft,
  ScenarioFormState,
} from '../../types';
import { ModeSwitchButton } from '../atoms/ModeSwitchButton';
import { IntegrationAddSelector } from '../molecules/IntegrationAddSelector';

interface ScenarioFormModalProps {
  editingScenarioId: string | null;
  form: ScenarioFormState;
  onChangeForm: (next: ScenarioFormState) => void;
  bindingsDraft: ScenarioBindingsDraft;
  onChangeBindingsDraft: React.Dispatch<React.SetStateAction<ScenarioBindingsDraft>>;
  integrations: Integration[];
  mocks: MockDefinition[];
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const ScenarioFormModal: React.FC<ScenarioFormModalProps> = ({
  editingScenarioId,
  form,
  onChangeForm,
  bindingsDraft,
  onChangeBindingsDraft,
  integrations,
  mocks,
  onClose,
  onSubmit,
}) => {
  const unmockedInDraft = integrations.filter((i) => !bindingsDraft[i.id]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-start justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-3xl w-full p-6 my-8">
        <div className="pb-4 border-b border-slate-800 space-y-3">
          <div className="flex items-start justify-between gap-4 w-full">
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-bold text-slate-100">
                {editingScenarioId
                  ? `Configure Scenario & Integrations: ${editingScenarioId}`
                  : 'Create Scenario & Select Integrations to Mock'}
              </h3>
              <div className="mt-1.5 pl-3.5 border-l-2 border-blue-500/50">
                <p className="text-xs text-slate-300 leading-relaxed">
                  Defina o <code className="text-slate-200">X-Scenario-Id</code> e adicione ao
                  cenário{' '}
                  <strong className="text-slate-100">somente as integrações que serão mockadas</strong>{' '}
                  (seja por <code className="text-blue-400">Mock ID explícito</code> ou por{' '}
                  <code className="text-blue-400">Match dinâmico</code>). Não é necessário listar
                  APIs que chamarão o serviço real.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-200 rounded-md transition-colors shrink-0 cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-md font-mono tabular-nums text-xs">
            <span className="text-blue-400 font-semibold">
              Integrações Mockadas no Cenário: {Object.keys(bindingsDraft).length}
            </span>
            <button
              type="button"
              onClick={() => {
                onChangeBindingsDraft({
                  'pdf.generate': {
                    resolutionMode: 'EXPLICIT',
                    mockId: 'mock-pdf-generation-error',
                  },
                });
                if (!editingScenarioId) {
                  onChangeForm({
                    id: 'payment-pdf-generation-failure',
                    name: 'Fluxo de Pagamento — Falha na API Geradora de PDF',
                    description:
                      'Cenário enxuto contendo apenas a integração mockada pdf.generate (mock-pdf-generation-error -> HTTP 500).',
                    defaultTtl: 604800,
                  });
                }
              }}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-[11px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Preset Limpo: Apenas pdf.generate → mock-pdf-generation-error
            </button>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-5 text-xs mt-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                Scenario ID (X-Scenario-Id)
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editingScenarioId)}
                value={form.id}
                onChange={(e) => onChangeForm({ ...form, id: e.target.value })}
                placeholder="payment-pdf-failure"
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 font-mono text-slate-100 disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Display Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => onChangeForm({ ...form, name: e.target.value })}
                placeholder="Fluxo de Pagamento — Falha no PDF"
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 text-slate-100"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                Scenario TTL (Seconds)
              </label>
              <input
                type="number"
                value={form.defaultTtl}
                onChange={(e) =>
                  onChangeForm({
                    ...form,
                    defaultTtl: Number(e.target.value),
                  })
                }
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 font-mono text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-300 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => onChangeForm({ ...form, description: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded p-3 text-slate-100"
            />
          </div>

          <div className="pt-3 border-t border-slate-800">
            <div className="mb-3">
              <div className="font-semibold text-slate-200 font-mono">
                Integrações Mockadas neste Cenário (Somente EXPLICIT ou MATCH)
              </div>
              <div className="mt-1 pl-3.5 border-l-2 border-slate-700">
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Adicione apenas as integrações que devem ser interceptadas por mock neste
                  cenário. As demais integrações não precisam ser adicionadas e chamarão a API Real
                  automaticamente.
                </p>
              </div>
            </div>

            <IntegrationAddSelector
              unmockedIntegrations={unmockedInDraft}
              title="+ Selecionar Integração para Mockar:"
              onAddIntegration={(target, mode) => {
                const candidateMocks = mocks.filter(
                  (m) =>
                    m.integrationId === target.id ||
                    (m.request.host.toLowerCase() === target.host.toLowerCase() &&
                      m.request.method.toUpperCase() === target.method.toUpperCase())
                );
                onChangeBindingsDraft((prev) => ({
                  ...prev,
                  [target.id]: {
                    resolutionMode: mode,
                    mockId:
                      mode === 'EXPLICIT'
                        ? candidateMocks[0]?.id || `mock-${target.id.replace(/\./g, '-')}-error`
                        : '',
                  },
                }));
              }}
            />

            {Object.keys(bindingsDraft).length === 0 ? (
              <div className="p-5 border border-slate-800 rounded-lg bg-slate-950/40 text-center text-slate-400 font-mono text-[11px]">
                Nenhuma integração mockada adicionada. Selecione acima apenas as APIs que deseja
                mockar por ID ou Match.
              </div>
            ) : (
              <div className="border border-slate-800 rounded-lg divide-y divide-slate-800 overflow-hidden bg-slate-950/40">
                {Object.entries(bindingsDraft).map(([integId, draftCfg]) => {
                  const integ = integrations.find((i) => i.id === integId) || {
                    id: integId,
                    name: integId,
                    protocol: 'HTTP' as const,
                    host: 'unknown.example.com',
                    method: 'POST',
                    path: '/',
                  };
                  const candidateMocks = mocks.filter(
                    (m) =>
                      m.integrationId === integ.id ||
                      (m.request.host.toLowerCase() === integ.host.toLowerCase() &&
                        m.request.method.toUpperCase() === integ.method.toUpperCase())
                  );

                  return (
                    <div key={integ.id} className="p-3.5 bg-blue-950/20">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div>
                          <div className="font-mono font-bold text-slate-100">
                            {integ.id}{' '}
                            <span className="font-sans font-normal text-slate-400">
                              — {integ.name}
                            </span>
                          </div>
                          <div className="mt-0.5 pl-3 border-l-2 border-slate-800 text-[11px] text-slate-400 font-mono">
                            <span className="text-blue-400 font-semibold">{integ.method}</span>{' '}
                            {integ.host}
                            {integ.path}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                          <div className="inline-flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded">
                            <ModeSwitchButton
                              active={draftCfg.resolutionMode === 'EXPLICIT'}
                              onClick={() =>
                                onChangeBindingsDraft({
                                  ...bindingsDraft,
                                  [integ.id]: {
                                    resolutionMode: 'EXPLICIT',
                                    mockId:
                                      draftCfg.mockId ||
                                      candidateMocks[0]?.id ||
                                      `mock-${integ.id.replace(/\./g, '-')}-error`,
                                  },
                                })
                              }
                            >
                              EXPLICIT (Mock ID)
                            </ModeSwitchButton>
                            <ModeSwitchButton
                              active={draftCfg.resolutionMode === 'MATCH'}
                              onClick={() =>
                                onChangeBindingsDraft({
                                  ...bindingsDraft,
                                  [integ.id]: {
                                    resolutionMode: 'MATCH',
                                    mockId: '',
                                  },
                                })
                              }
                            >
                              MATCH (Dynamic)
                            </ModeSwitchButton>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              const next = { ...bindingsDraft };
                              delete next[integ.id];
                              onChangeBindingsDraft(next);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-mono text-rose-400 hover:text-rose-300 bg-slate-950 hover:bg-rose-950/40 border border-slate-800 rounded whitespace-nowrap shrink-0 cursor-pointer"
                            title="Remover integração do cenário"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remover
                          </button>
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2.5 border-t border-slate-800/80 pl-3.5 border-l-2 border-blue-500/50">
                        {draftCfg.resolutionMode === 'EXPLICIT' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-mono text-slate-400 mb-1">
                                Selecionar Mock Existente ({candidateMocks.length}):
                              </label>
                              <select
                                value={draftCfg.mockId}
                                onChange={(e) =>
                                  onChangeBindingsDraft({
                                    ...bindingsDraft,
                                    [integ.id]: {
                                      resolutionMode: 'EXPLICIT',
                                      mockId: e.target.value,
                                    },
                                  })
                                }
                                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 font-mono text-slate-100"
                              >
                                {candidateMocks.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.id} (HTTP {m.response.status} — {m.name})
                                  </option>
                                ))}
                                {draftCfg.mockId &&
                                  !candidateMocks.some((m) => m.id === draftCfg.mockId) && (
                                    <option value={draftCfg.mockId}>
                                      {draftCfg.mockId} (Custom / Novo Mock ID)
                                    </option>
                                  )}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-mono text-slate-400 mb-1">
                                Definir / Digitar Mock ID Explícito:
                              </label>
                              <input
                                type="text"
                                value={draftCfg.mockId}
                                onChange={(e) =>
                                  onChangeBindingsDraft({
                                    ...bindingsDraft,
                                    [integ.id]: {
                                      resolutionMode: 'EXPLICIT',
                                      mockId: e.target.value,
                                    },
                                  })
                                }
                                placeholder={`ex: mock-${integ.id.replace(/\./g, '-')}-error`}
                                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 font-mono text-blue-300"
                              />
                            </div>
                          </div>
                        )}
                        {draftCfg.resolutionMode === 'MATCH' && (
                          <div className="font-mono text-slate-300 text-[11px]">
                            Matching Dinâmico: verifica os mocks de{' '}
                            <span className="text-blue-400">{integ.host}</span> por Specificity
                            Score (Query, Header, Body/JSONPath).
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer"
            >
              {editingScenarioId
                ? 'Save Scenario & Integrations'
                : 'Create Scenario & Bind Mocks'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
