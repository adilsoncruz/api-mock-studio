import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { ResolutionLog } from '../types';
import { MethodLabel } from '../components/atoms/MethodLabel';

interface ObservabilityPageProps {
  logs: ResolutionLog[];
  onRefresh: () => void;
}

export const ObservabilityPage: React.FC<ObservabilityPageProps> = ({ logs, onRefresh }) => {
  return (
    <div className="space-y-6">
      <div className="border border-slate-800 rounded-lg bg-slate-900/40 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-200">
              Resolution Decision Audit Log
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Every resolution records Scenario ID, Version, Request Fingerprint, Candidate Scores,
              Priorities, Engine, and Latency.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Logs
          </button>
        </div>

        <div className="divide-y divide-slate-800/80 text-xs font-mono tabular-nums">
          {logs.map((log) => (
            <div key={log.id} className="p-4 hover:bg-slate-900/60 transition-colors space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-slate-400">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="text-slate-600">·</span>
                  <MethodLabel method={log.request.method} />
                  <span className="text-slate-100 font-semibold">
                    {log.request.host}
                    {log.request.path}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {log.matched ? (
                    <span className="text-emerald-400 font-semibold">
                      Mock: {log.selectedMockId}
                    </span>
                  ) : (
                    <span className="text-amber-400 font-semibold">REAL_API_FALLBACK</span>
                  )}
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-200">Score: {log.score}</span>
                  <span className="text-slate-500">(Prio {log.priority})</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-300">{log.latencyMs}ms</span>
                </div>
              </div>

              <div className="pl-3.5 border-l-2 border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
                <div>
                  <span className="text-slate-500">Cenário: </span>
                  <span className="text-blue-400 font-semibold">
                    {log.scenarioId || 'GLOBAL'}
                  </span>
                  {log.scenarioVersion && (
                    <span className="text-slate-500"> (v{log.scenarioVersion})</span>
                  )}
                </div>
                <div>
                  <span className="text-slate-500">Modo: </span>
                  <span className="text-slate-300">{log.resolutionMode}</span>
                </div>
                <div>
                  <span className="text-slate-500">Engine: </span>
                  <span className="text-slate-300">{log.engine}</span>
                </div>
                <div>
                  <span className="text-slate-500">Candidatos: </span>
                  <span className="text-slate-300">{log.candidates.length}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
