import React, { useState } from 'react';
import type { MonorepoFileMeta, Scenario, SdkLanguage } from '../types';
import { buildScenarioCurlCommand, buildSdkGuides } from '../constants/sdkGuides';
import { CopyButton } from '../components/atoms/CopyButton';
import { CodeSnippetCard } from '../components/molecules/CodeSnippetCard';
import { MonorepoExplorerOrganism } from '../components/organisms/MonorepoExplorerOrganism';

interface SdksPageProps {
  scenarios: Scenario[];
  selectedScenarioId: string;
  onSelectScenarioId: (id: string) => void;
  monorepoFiles: MonorepoFileMeta[];
}

const SDK_TABS: Array<{ id: SdkLanguage; label: string }> = [
  { id: 'KOTLIN', label: 'Kotlin (Spring Boot)' },
  { id: 'JAVA', label: 'Java (Spring Boot)' },
  { id: 'GO', label: 'Golang (net/http)' },
  { id: 'NODE', label: 'Node.js / TypeScript' },
  { id: 'PYTHON', label: 'Python (FastAPI / HTTPX)' },
];

export const SdksPage: React.FC<SdksPageProps> = ({
  scenarios,
  selectedScenarioId,
  onSelectScenarioId,
  monorepoFiles,
}) => {
  const [selectedSdkLang, setSelectedSdkLang] = useState<SdkLanguage>('KOTLIN');

  const activeScenId = selectedScenarioId || 'payment-pdf-generation-failure';
  const sdkGuides = buildSdkGuides(activeScenId);
  const currentGuide = sdkGuides[selectedSdkLang];
  const curlCommand = buildScenarioCurlCommand(activeScenId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border border-slate-800 bg-slate-900/40 p-4 rounded-lg">
        <div className="w-full flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-950 border border-slate-800 rounded-md">
          {SDK_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedSdkLang(tab.id)}
              className={`px-3.5 py-2 text-xs font-mono rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedSdkLang === tab.id
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2 border-t border-slate-800/80 text-xs font-mono">
          <span className="text-slate-400 shrink-0">Cenário nos exemplos:</span>
          <select
            value={selectedScenarioId}
            onChange={(e) => onSelectScenarioId(e.target.value)}
            className="w-full sm:w-auto sm:min-w-[320px] max-w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs font-mono text-blue-300 focus:outline-none focus:border-blue-500"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} (v{s.version}) — {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Overview Card for Selected Language */}
      <div className="border border-slate-800 rounded-lg bg-slate-900/40 p-5 space-y-4">
        <div className="flex flex-col gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-100">{currentGuide.title}</h2>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">{currentGuide.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-md bg-blue-950/40 border border-blue-500/40 text-xs font-mono">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-400">Dependência do SDK:</span>
              <code className="text-blue-300 font-semibold">{currentGuide.sdkArtifact}</code>
            </div>
            <CopyButton
              text={currentGuide.sdkArtifact}
              label="Copiar Dependência"
              copiedLabel="Copiado!"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-800/80 text-xs">
          <div className="p-3.5 rounded-md bg-slate-950/70 border border-slate-800/80 space-y-1">
            <div className="font-mono text-[11px] text-blue-400 font-semibold">
              1. Propagação do X-Scenario-Id
            </div>
            <div className="font-mono text-slate-200">{currentGuide.contextMechanism}</div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              O header recebido na borda é fixado como única fonte de verdade e propagado
              automaticamente.
            </p>
          </div>

          <div className="p-3.5 rounded-md bg-slate-950/70 border border-slate-800/80 space-y-1">
            <div className="font-mono text-[11px] text-emerald-400 font-semibold">
              2. Interceptação Outbound Transparente
            </div>
            <div className="font-mono text-slate-200">{currentGuide.httpInterceptor}</div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Nenhuma URL de produção é alterada no código. O SDK intercepta antes de abrir socket
              de rede.
            </p>
          </div>

          <div className="p-3.5 rounded-md bg-slate-950/70 border border-slate-800/80 space-y-1">
            <div className="font-mono text-[11px] text-amber-400 font-semibold">
              3. Pacote Importado do SDK
            </div>
            <div className="font-mono text-slate-200">{currentGuide.sdkPackage}</div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Integrações não incluídas no cenário seguem direto para a API Real sem interferência.
            </p>
          </div>
        </div>
      </div>

      <CodeSnippetCard title={currentGuide.installTitle} code={currentGuide.installCode} />

      <CodeSnippetCard title={currentGuide.configTitle} code={currentGuide.configCode} />

      <CodeSnippetCard title={currentGuide.usageTitle} code={currentGuide.usageCode} />

      <CodeSnippetCard
        icon="play"
        title={
          <>
            4. Como Disparar o Cenário na Sua Aplicação (cURL enviando X-Scenario-Id:{' '}
            <span className="text-blue-400">{activeScenId}</span>)
          </>
        }
        code={curlCommand}
        codeColorClass="text-emerald-300"
        copyLabel="Copiar cURL"
      />

      <MonorepoExplorerOrganism files={monorepoFiles} />
    </div>
  );
};
