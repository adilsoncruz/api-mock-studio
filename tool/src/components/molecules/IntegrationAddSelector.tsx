import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import type { Integration } from '../../types';
import { ModeSwitchButton } from '../atoms/ModeSwitchButton';

interface IntegrationAddSelectorProps {
  unmockedIntegrations: Integration[];
  onAddIntegration: (integration: Integration, mode: 'EXPLICIT' | 'MATCH') => void;
  title?: string;
}

export const IntegrationAddSelector: React.FC<IntegrationAddSelectorProps> = ({
  unmockedIntegrations,
  onAddIntegration,
  title = '+ Adicionar Integração para Mockar neste Cenário:',
}) => {
  const [selectedId, setSelectedId] = useState<string>('');
  const [mode, setMode] = useState<'EXPLICIT' | 'MATCH'>('EXPLICIT');

  const effectiveId =
    selectedId && unmockedIntegrations.some((i) => i.id === selectedId)
      ? selectedId
      : unmockedIntegrations[0]?.id || '';

  return (
    <div className="p-3.5 bg-slate-950/90 border border-slate-800 rounded-lg mb-4 overflow-hidden">
      <div className="text-[11px] font-mono text-slate-400 mb-2">{title}</div>
      {unmockedIntegrations.length === 0 ? (
        <div className="text-xs font-mono text-slate-400">
          Todas as integrações cadastradas já estão configuradas neste cenário.
        </div>
      ) : (
        <div className="space-y-2.5">
          <select
            value={effectiveId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full min-w-0 bg-slate-900 border border-slate-800 rounded px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-blue-500"
          >
            {unmockedIntegrations.map((integ) => (
              <option key={integ.id} value={integ.id}>
                {integ.id} — {integ.name} ({integ.method} {integ.host}
                {integ.path})
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded shrink-0">
              <ModeSwitchButton active={mode === 'EXPLICIT'} onClick={() => setMode('EXPLICIT')}>
                EXPLICIT (Mock ID)
              </ModeSwitchButton>
              <ModeSwitchButton active={mode === 'MATCH'} onClick={() => setMode('MATCH')}>
                MATCH (Dynamic)
              </ModeSwitchButton>
            </div>

            <button
              type="button"
              onClick={() => {
                const target = unmockedIntegrations.find((i) => i.id === effectiveId);
                if (target) {
                  onAddIntegration(target, mode);
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-mono font-semibold rounded whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Adicionar ao Cenário
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
