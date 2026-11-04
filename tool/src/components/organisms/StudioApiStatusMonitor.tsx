import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  GitPullRequest,
  Globe,
  KeyRound,
  Pause,
  Play,
  RefreshCw,
  Rocket,
  ShieldCheck,
} from 'lucide-react';
import type {
  ApiHealthDiagnostic,
  ApiHealthMonitorResponse,
  StudioApi,
} from '../../types';
import { EntityStatusBadge } from '../atoms/StudioBadges';

interface StudioApiStatusMonitorProps {
  apis: StudioApi[];
  selectedApiId?: string;
  onSelectApi?: (apiId: string) => void;
  onApisSynchronized?: (updatedApis: StudioApi[]) => void;
}

export const StudioApiStatusMonitor: React.FC<StudioApiStatusMonitorProps> = ({
  apis,
  selectedApiId,
  onSelectApi,
  onApisSynchronized,
}) => {
  const [autoPollEnabled, setAutoPollEnabled] = useState(true);
  const [pollIntervalSec, setPollIntervalSec] = useState<number>(10);
  const [isPolling, setIsPolling] = useState(false);
  const [validatingApiId, setValidatingApiId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [monitorData, setMonitorData] =
    useState<ApiHealthMonitorResponse | null>(null);

  const runHealthCheckPoll = useCallback(async () => {
    setIsPolling(true);
    try {
      const res = await fetch('/api/studio/apis/health-check');
      if (res.ok) {
        const data: ApiHealthMonitorResponse = await res.json();
        setMonitorData(data);
        if (onApisSynchronized && Array.isArray(data.apis)) {
          onApisSynchronized(data.apis);
        }
      }
    } catch {
      // Ignore transient network errors during background poll
    } finally {
      setTimeout(() => setIsPolling(false), 300);
    }
  }, [onApisSynchronized]);

  const handleValidateSingleApi = async (
    e: React.MouseEvent,
    apiId: string
  ) => {
    e.stopPropagation();
    setValidatingApiId(apiId);
    try {
      const res = await fetch(
        `/api/studio/apis/${encodeURIComponent(apiId)}/validate`,
        {
          method: 'POST',
        }
      );
      if (res.ok) {
        const data: ApiHealthMonitorResponse = await res.json();
        setMonitorData(data);
        if (onApisSynchronized && Array.isArray(data.apis)) {
          onApisSynchronized(data.apis);
        }
      }
    } finally {
      setTimeout(() => setValidatingApiId(null), 350);
    }
  };

  // Initial probe on mount or when APIs count changes
  useEffect(() => {
    runHealthCheckPoll();
  }, [apis.length, runHealthCheckPoll]);

  // Background polling timer
  useEffect(() => {
    if (!autoPollEnabled) return;
    const timer = window.setInterval(() => {
      runHealthCheckPoll();
    }, pollIntervalSec * 1000);
    return () => window.clearInterval(timer);
  }, [autoPollEnabled, pollIntervalSec, runHealthCheckPoll]);

  const diagnostics: ApiHealthDiagnostic[] = monitorData?.diagnostics || [];
  const readyCount =
    monitorData?.readyCount ??
    apis.filter((a) => a.status === 'Ativa').length;
  const onboardingCount =
    monitorData?.onboardingCount ??
    apis.filter((a) => a.status !== 'Ativa').length;

  const formattedCheckedTime = monitorData?.checkedAt
    ? new Date(monitorData.checkedAt).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'sincronizando...';

  return (
    <div className="rounded-[12px] bg-[#101620] border border-[#222E40] overflow-hidden shadow-md">
      {/* Compact Monitor Header Bar */}
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Live Status Indicator */}
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#151E2C] border border-[#28364C]">
            <span
              className={`w-2 h-2 rounded-full ${
                autoPollEnabled
                  ? 'bg-[#22C55E] animate-pulse'
                  : 'bg-[#94A0AE]'
              }`}
            />
            <Activity className="w-3.5 h-3.5 text-[#FF7A00]" />
            <span className="text-[11px] font-bold text-white">
              Monitor de Tráfego Mock Proxy (:8085)
            </span>
          </div>

          {/* Summary Counters */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#0C261A] border border-[#22C55E]/40 text-[#4ADE80] font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{readyCount} Ativas com Tráfego</span>
            </span>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#2A1B0E] border border-[#FF7A00]/40 text-[#FFB366] font-semibold">
              <Clock className="w-3.5 h-3.5" />
              <span>{onboardingCount} Aguardando Tráfego</span>
            </span>

            <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] text-[#94A0AE] pl-1">
              <span>Proxy Port:</span>
              <code className="font-mono text-[#93C5FD] bg-[#0B0F16] px-1.5 py-0.5 rounded border border-[#1E2736]">
                HTTP_PROXY=http://localhost:8085
              </code>
            </span>
          </div>
        </div>

        {/* Right Controls: Last Checked, Interval, Pause/Resume, Poll Now, Expand */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[11px] text-[#94A0AE] hidden sm:inline">
            Última verificação:{' '}
            <strong className="text-[#D0D7E2] font-mono">
              {formattedCheckedTime}
            </strong>
          </span>

          {/* Interval Selector */}
          <select
            value={pollIntervalSec}
            onChange={(e) => setPollIntervalSec(Number(e.target.value))}
            aria-label="Intervalo de polling"
            className="px-2 py-1 rounded-lg bg-[#151D2A] border border-[#283446] text-[11px] text-[#C4CDD8] outline-none cursor-pointer"
          >
            <option value={10}>A cada 10s</option>
            <option value={30}>A cada 30s</option>
            <option value={60}>A cada 60s</option>
          </select>

          {/* Toggle Auto-Polling */}
          <button
            type="button"
            onClick={() => setAutoPollEnabled((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
              autoPollEnabled
                ? 'bg-[#151D2A] border-[#283446] text-[#C4CDD8] hover:text-white'
                : 'bg-[#2A1B0E] border-[#FF7A00]/50 text-[#FFB366]'
            }`}
            title={
              autoPollEnabled
                ? 'Pausar verificação automática em segundo plano'
                : 'Retomar verificação automática em segundo plano'
            }
          >
            {autoPollEnabled ? (
              <>
                <Pause className="w-3 h-3" />
                <span>Auto</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3" />
                <span>Pausado</span>
              </>
            )}
          </button>

          {/* Manual Immediate Probe */}
          <button
            type="button"
            onClick={() => runHealthCheckPoll()}
            disabled={isPolling}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1B2536] hover:bg-[#233046] border border-[#314159] text-[11px] font-semibold text-[#FFB366] cursor-pointer"
          >
            <RefreshCw
              className={`w-3 h-3 ${isPolling ? 'animate-spin' : ''}`}
            />
            <span>{isPolling ? 'Validando...' : 'Validar Agora'}</span>
          </button>

          {/* Expand / Collapse Diagnostics Table */}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#151D2A] hover:bg-[#1C2636] border border-[#283446] text-[11px] font-medium text-[#E8EDF2] cursor-pointer"
          >
            <span>Diagnóstico ({diagnostics.length})</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5 text-[#94A0AE]" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-[#94A0AE]" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Real-Time Validation Matrix */}
      {expanded && diagnostics.length > 0 && (
        <div className="border-t border-[#1E2838] bg-[#0B0F16] px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9BA6B5]">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#FF7A00]" />
              <span>
                Detecção automática de tráfego via Mock Proxy (<strong className="text-white font-mono">{monitorData?.mockApiHost || 'http://localhost:8085'}</strong>). 
                APIs tornam-se <strong className="text-[#4ADE80]">Ativas</strong> assim que uma requisição correspondente ao seu Host é interceptada.
              </span>
            </div>
            <span>
              Clique em uma API para inspecionar ou forçar revalidação de tráfego
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#1A2332] text-[11px] text-[#8E9BAE]">
                  <th className="py-2 pr-3 font-medium">API</th>
                  <th className="py-2 px-2 font-medium">Host Detectado</th>
                  <th className="py-2 px-2 font-medium text-center">Proxy Conectado</th>
                  <th className="py-2 px-2 font-medium">Último Tráfego</th>
                  <th className="py-2 px-2 font-medium text-center">Total Requests</th>
                  <th className="py-2 px-2 font-medium">Diagnóstico</th>
                  <th className="py-2 px-2 font-medium text-center">Status</th>
                  <th className="py-2 pl-2 font-medium text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#151D29]">
                {diagnostics.map((diag) => {
                  const isSelected = selectedApiId === diag.apiId;
                  const isValidatingThis = validatingApiId === diag.apiId;
                  const isProxyOk = diag.proxyTrafficOk || diag.status === 'Ativa';
                  return (
                    <tr
                      key={diag.apiId}
                      onClick={() => onSelectApi && onSelectApi(diag.apiId)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#1A2232]'
                          : 'hover:bg-[#121924]'
                      }`}
                    >
                      <td className="py-2 pr-3">
                        <div className="font-semibold text-white">
                          {diag.apiName}
                        </div>
                        <div className="text-[10px] font-mono text-[#8E9BAE]">
                          {diag.baseUrl}
                        </div>
                      </td>

                      <td className="py-2 px-2 font-mono text-[11px] text-[#93C5FD]">
                        {diag.host || diag.baseUrl.replace(/^https?:\/\//i, '').split('/')[0]}
                      </td>

                      <td className="py-2 px-2 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            isProxyOk
                              ? 'bg-[#0C261A] text-[#4ADE80] border border-[#22C55E]/30'
                              : 'bg-[#26190E] text-[#FFB366] border border-[#FF7A00]/30'
                          }`}
                        >
                          <Activity className="w-3 h-3" />
                          {isProxyOk ? 'Ativo' : 'Aguardando'}
                        </span>
                      </td>

                      <td className="py-2 px-2 font-mono text-[11px] text-[#C4CDD8]">
                        {diag.lastTrafficAt
                          ? new Date(diag.lastTrafficAt).toLocaleTimeString('pt-BR')
                          : '—'}
                      </td>

                      <td className="py-2 px-2 text-center font-mono font-bold text-white text-[11px]">
                        {diag.totalRequestsCount ?? 0}
                      </td>

                      <td className="py-2 px-2 text-[11px] text-[#C4CDD8]">
                        <div className="flex items-center gap-1.5">
                          {isProxyOk ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-[#FF7A00] shrink-0" />
                          )}
                          <span className="truncate max-w-[240px]">
                            {diag.diagnosticMessage}
                          </span>
                        </div>
                      </td>

                      <td className="py-2 px-2 text-center">
                        <EntityStatusBadge status={diag.status} showDot />
                      </td>

                      <td className="py-2 pl-2 text-right">
                        <button
                          type="button"
                          onClick={(e) => handleValidateSingleApi(e, diag.apiId)}
                          disabled={isValidatingThis}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#161F2D] hover:bg-[#1E2A3D] border border-[#2A374B] text-[10px] font-semibold text-[#FFB366] cursor-pointer"
                        >
                          <RefreshCw
                            className={`w-2.5 h-2.5 ${
                              isValidatingThis ? 'animate-spin' : ''
                            }`}
                          />
                          <span>Validar</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
