import React from 'react';
import type { ActiveSection } from '../../types';
import { StatCounter } from '../atoms/StatCounter';

interface ContextHeroBannerProps {
  activeSection: ActiveSection;
  scenariosCount: number;
  mocksCount: number;
  integrationsCount: number;
}

export const ContextHeroBanner: React.FC<ContextHeroBannerProps> = ({
  activeSection,
  scenariosCount,
  mocksCount,
  integrationsCount,
}) => {
  return (
    <div className="mb-8 pb-6 border-b border-slate-800 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
      <div>
        <p className="text-xs font-mono text-slate-400 mb-2">
          Control Plane for API Behavior Simulation · Query, Header, JSONPath &amp; XPath Matching
          · Client SDKs
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-100 tracking-tight">
          {activeSection === 'scenarios' && '01. Scenarios & Integration Bindings'}
          {activeSection === 'mocks' && '02. Mock Registry'}
          {activeSection === 'simulator' && '03. Resolution Simulator'}
          {activeSection === 'monorepo' && '04. Client SDKs — Como Usar em Cada Linguagem'}
          {activeSection === 'observability' && '05. Observability & Audit Logs'}
        </h1>
      </div>

      <div className="flex flex-wrap items-center gap-6 text-slate-400">
        <StatCounter label="Scenarios" value={scenariosCount} />
        <span aria-hidden="true">·</span>
        <StatCounter label="Registered Mocks" value={mocksCount} />
        <span aria-hidden="true">·</span>
        <StatCounter label="Integrations" value={integrationsCount} />
        <span aria-hidden="true">·</span>
        <StatCounter label="SDKs" value="5 Linguagens" />
      </div>
    </div>
  );
};
