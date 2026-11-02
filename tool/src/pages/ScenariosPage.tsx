import React, { useState } from 'react';
import { Edit3, Play } from 'lucide-react';
import type { Integration, MockDefinition, Scenario } from '../types';
import { SearchFilterBar } from '../components/molecules/SearchFilterBar';
import { ScenarioSlideOverPanel } from '../components/organisms/ScenarioSlideOverPanel';

interface ScenariosPageProps {
  scenarios: Scenario[];
  integrations: Integration[];
  mocks: MockDefinition[];
  selectedScenario?: Scenario;
  onSelectScenarioId: (id: string) => void;
  onNewScenarioClick: () => void;
  onEditScenarioClick: (scenario: Scenario) => void;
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

export const ScenariosPage: React.FC<ScenariosPageProps> = ({
  scenarios,
  integrations,
  mocks,
  selectedScenario,
  onSelectScenarioId,
  onNewScenarioClick,
  onEditScenarioClick,
  onPublishScenario,
  onSimulateFlow,
  onUpdateBinding,
  onCreateIntegrationInline,
  onOpenMockEditorForIntegration,
}) => {
  const [scenarioSearch, setScenarioSearch] = useState<string>('');
  const [showScenarioPanel, setShowScenarioPanel] = useState<boolean>(false);

  const filteredScenarios = scenarios.filter(
    (s) =>
      !scenarioSearch.trim() ||
      s.id.toLowerCase().includes(scenarioSearch.toLowerCase()) ||
      s.name.toLowerCase().includes(scenarioSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <SearchFilterBar
        value={scenarioSearch}
        onChange={setScenarioSearch}
        placeholder="Filter by X-Scenario-Id or Scenario Name..."
        actionLabel="New Scenario"
        onAction={onNewScenarioClick}
      />

      <div className="border border-slate-800 rounded-lg divide-y divide-slate-800 overflow-hidden bg-slate-900/40">
        {filteredScenarios.map((sc) => {
          const isSelected = showScenarioPanel && sc.id === selectedScenario?.id;
          const bindingEntries = Object.entries(sc.bindings || {});

          return (
            <div
              key={sc.id}
              onClick={() => {
                onSelectScenarioId(sc.id);
                setShowScenarioPanel(true);
              }}
              className={`p-5 transition-colors cursor-pointer space-y-3 text-xs ${
                isSelected ? 'bg-blue-950/25 hover:bg-blue-950/35' : 'hover:bg-slate-900/70'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono font-bold text-sm text-slate-100">{sc.id}</span>
                    <span className="text-slate-300 font-medium">— {sc.name}</span>
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center gap-3 font-mono tabular-nums shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="text-slate-300">
                    v{sc.version} · <strong className="text-slate-100">{sc.status}</strong>
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className={sc.immutable ? 'text-emerald-400' : 'text-amber-400'}>
                    {sc.immutable ? 'Immutable Snapshot' : 'Editable Draft'}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-400">TTL {Math.round(sc.defaultTtl / 86400)}d</span>

                  <div className="inline-flex items-center gap-1.5 ml-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectScenarioId(sc.id);
                        setShowScenarioPanel(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-mono font-semibold text-blue-300 hover:text-white bg-blue-950/60 hover:bg-blue-600 border border-blue-500/40 rounded transition-colors cursor-pointer"
                    >
                      Abrir Painel ({bindingEntries.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditScenarioClick(sc)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono text-slate-200 hover:text-blue-400 bg-slate-950 border border-slate-800 rounded transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => onSimulateFlow(sc.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono text-slate-200 hover:text-emerald-400 bg-slate-950 border border-slate-800 rounded transition-colors cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Simular
                    </button>
                  </div>
                </div>
              </div>

              <div className="pl-3.5 border-l-2 border-slate-700 space-y-2">
                <p className="text-xs text-slate-300 leading-relaxed">{sc.description}</p>

                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span className="text-slate-500">
                    Integrações Mockadas ({bindingEntries.length}):
                  </span>
                  {bindingEntries.length === 0 ? (
                    <span className="text-slate-400">Nenhuma (100% Real API Passthrough)</span>
                  ) : (
                    bindingEntries.map(([integId, b]) => (
                      <span
                        key={integId}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-200"
                      >
                        <span className="text-blue-400 font-semibold">{integId}</span>
                        <span className="text-slate-500">→</span>
                        {b.resolutionMode === 'EXPLICIT' ? (
                          <span className="text-emerald-300">
                            EXPLICIT ({b.mockId || 'sem ID'})
                          </span>
                        ) : (
                          <span className="text-amber-300">MATCH (Dynamic)</span>
                        )}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {showScenarioPanel && selectedScenario && (
        <ScenarioSlideOverPanel
          scenario={selectedScenario}
          integrations={integrations}
          mocks={mocks}
          onClose={() => setShowScenarioPanel(false)}
          onEditScenario={onEditScenarioClick}
          onPublishScenario={onPublishScenario}
          onSimulateFlow={(scenarioId) => {
            setShowScenarioPanel(false);
            onSimulateFlow(scenarioId);
          }}
          onUpdateBinding={onUpdateBinding}
          onCreateIntegrationInline={onCreateIntegrationInline}
          onOpenMockEditorForIntegration={onOpenMockEditorForIntegration}
        />
      )}
    </div>
  );
};
