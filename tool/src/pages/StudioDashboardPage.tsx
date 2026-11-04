import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Box,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  FileCode2,
  Home,
  Info,
  Layers,
  PieChart,
  PlayCircle,
  PlusCircle,
  RefreshCw,
  ShoppingCart,
  Truck,
  User,
} from 'lucide-react';
import type {
  StudioApi,
  StudioMock,
  StudioNavSection,
  StudioProject,
  StudioRequestHistoryItem,
  StudioScenario,
} from '../types';
import {
  EntityStatusBadge,
  HttpMethodBadge,
  HttpStatusBadge,
} from '../components/atoms/StudioBadges';

interface StudioDashboardPageProps {
  projects: StudioProject[];
  apis: StudioApi[];
  scenarios: StudioScenario[];
  mocks: StudioMock[];
  history: StudioRequestHistoryItem[];
  onRefresh: () => void;
  onNavigate: (section: StudioNavSection) => void;
  onSelectScenario: (scenarioId: string) => void;
}

export const StudioDashboardPage: React.FC<StudioDashboardPageProps> = ({
  projects,
  apis,
  scenarios,
  mocks,
  history,
  onRefresh,
  onNavigate,
  onSelectScenario,
}) => {
  const [periodLabel, setPeriodLabel] = useState('Últimos 7 dias');

  // Real KPI counts
  const totalScenarios = scenarios.length;
  const totalMocks = mocks.length;
  const totalRequests = history.length;

  const successRequests = useMemo(
    () => history.filter((h) => h.httpStatus >= 200 && h.httpStatus < 400).length,
    [history]
  );
  const clientErrors = useMemo(
    () => history.filter((h) => h.httpStatus >= 400 && h.httpStatus < 500).length,
    [history]
  );
  const serverErrors = useMemo(
    () => history.filter((h) => h.httpStatus >= 500).length,
    [history]
  );

  const successRateLabel =
    totalRequests > 0
      ? `${((successRequests / totalRequests) * 100).toFixed(1).replace('.', ',')}%`
      : '0%';

  const successPercent =
    totalRequests > 0 ? (successRequests / totalRequests) * 100 : 0;
  const clientPercent =
    totalRequests > 0 ? (clientErrors / totalRequests) * 100 : 0;
  const serverPercent =
    totalRequests > 0 ? (serverErrors / totalRequests) * 100 : 0;

  const scenarioIconFor = (id: string) => {
    if (id.includes('compra')) return ShoppingCart;
    if (id.includes('cliente')) return User;
    if (id.includes('pagamento')) return CreditCard;
    if (id.includes('cancelamento')) return ArrowLeftRight;
    if (id.includes('entrega')) return Truck;
    return Layers;
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-[#FF7A00]">
            <Home className="w-8 h-8 stroke-[2]" />
          </div>
          <div>
            <h1 className="text-[24px] font-bold text-white tracking-tight leading-tight">
              Dashboard
            </h1>
            <p className="text-[13px] text-[#9BA6B5]">
              Visão geral do seu ambiente de mocks, cenários e integrações no MongoDB.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Calendar className="w-4 h-4 text-[#9BA6B5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              aria-label="Selecionar período"
              className="appearance-none pl-9 pr-9 py-2 rounded-[8px] bg-[#131822] hover:bg-[#19202D] border border-[#242E3D] text-[13px] font-medium text-[#E8EDF2] outline-none cursor-pointer"
            >
              <option value="Últimos 7 dias">Últimos 7 dias</option>
              <option value="Últimas 24 horas">Últimas 24 horas</option>
              <option value="Últimos 30 dias">Últimos 30 dias</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#9BA6B5] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="w-9 h-9 rounded-[8px] bg-[#131822] hover:bg-[#19202D] border border-[#242E3D] flex items-center justify-center text-[#C4CDD8] hover:text-white transition-colors cursor-pointer"
            title="Atualizar indicadores"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Cenários */}
        <div
          onClick={() => onNavigate('scenarios')}
          className="p-4 rounded-[12px] border border-[#FF7A00]/65 bg-gradient-to-br from-[#351E0C] via-[#1C1515] to-[#11161F] shadow-[0_0_28px_rgba(255,122,0,0.14)] flex items-center justify-between cursor-pointer"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-[10px] bg-[#2B190B] border border-[#FF7A00]/40 flex items-center justify-center text-[#FF7A00]">
              <Layers className="w-6 h-6 stroke-[2]" />
            </div>
            <div>
              <div className="text-[13px] font-medium text-[#D0D7E2]">Cenários</div>
              <div className="text-[28px] font-bold text-white leading-tight tabular-nums">
                {totalScenarios}
              </div>
            </div>
          </div>
          <div className="self-end text-[12px] font-medium text-[#8E9BAE]">
            {totalScenarios === 0 ? 'Sem cenários' : 'Cadastrados'}
          </div>
        </div>

        {/* Card 2: Mocks */}
        <div
          onClick={() => onNavigate('mocks')}
          className="p-4 rounded-[12px] bg-[#11161F] border border-[#202937] hover:border-[#2E3B4E] flex items-center justify-between cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-[10px] bg-[#181F2C] border border-[#283344] flex items-center justify-center text-white">
              <Box className="w-6 h-6 stroke-[1.9]" />
            </div>
            <div>
              <div className="text-[13px] font-medium text-[#D0D7E2]">Mocks</div>
              <div className="text-[28px] font-bold text-white leading-tight tabular-nums">
                {totalMocks}
              </div>
            </div>
          </div>
          <div className="self-end text-[12px] font-medium text-[#8E9BAE]">
            {totalMocks === 0 ? 'Sem mocks' : 'Cadastrados'}
          </div>
        </div>

        {/* Card 3: Requisições */}
        <div
          onClick={() => onNavigate('request-history')}
          className="p-4 rounded-[12px] bg-[#11161F] border border-[#202937] hover:border-[#2E3B4E] flex items-center justify-between cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-[10px] bg-[#181F2C] border border-[#283344] flex items-center justify-center text-white">
              <ArrowLeftRight className="w-6 h-6 stroke-[1.9]" />
            </div>
            <div>
              <div className="text-[13px] font-medium text-[#D0D7E2]">Requisições</div>
              <div className="text-[28px] font-bold text-white leading-tight tabular-nums">
                {totalRequests}
              </div>
            </div>
          </div>
          <div className="self-end text-[12px] font-medium text-[#8E9BAE]">
            {totalRequests === 0 ? 'Sem execuções' : 'Registradas'}
          </div>
        </div>

        {/* Card 4: Taxa de Sucesso */}
        <div className="p-4 rounded-[12px] bg-[#11161F] border border-[#202937] flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-[10px] bg-[#0D281B] border border-[#22C55E]/35 flex items-center justify-center text-[#22C55E]">
              <Activity className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div>
              <div className="text-[13px] font-medium text-[#D0D7E2] inline-flex items-center gap-1.5">
                <span>Taxa de Sucesso</span>
                <Info className="w-3.5 h-3.5 text-[#8E9BAE]" />
              </div>
              <div className="text-[28px] font-bold text-white leading-tight tabular-nums">
                {successRateLabel}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Row: 3 Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Card 1: Requisições por dia */}
        <div className="lg:col-span-5 p-4 rounded-[12px] bg-[#11161F] border border-[#202937] flex flex-col justify-between">
          <div className="flex items-center gap-2.5 mb-2">
            <BarChart3 className="w-5 h-5 text-[#FF7A00]" />
            <h2 className="text-[15px] font-semibold text-white">Requisições por dia</h2>
          </div>

          {totalRequests === 0 ? (
            <div className="py-12 text-center text-xs text-[#9BA6B5] space-y-2">
              <BarChart3 className="w-10 h-10 text-[#FF7A00]/30 mx-auto" />
              <p>Nenhuma requisição registrada no MongoDB local.</p>
              <p className="text-[11px] text-[#64748B]">
                Execute testes ou chame a API de Mock para gerar telemetria em tempo real.
              </p>
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-white">
              {totalRequests} requisições registradas no histórico
            </div>
          )}
        </div>

        {/* Card 2: Requisições por status */}
        <div className="lg:col-span-4 p-4 rounded-[12px] bg-[#11161F] border border-[#202937] flex flex-col justify-between">
          <div className="flex items-center gap-2.5 mb-2">
            <PieChart className="w-5 h-5 text-[#FF7A00]" />
            <h2 className="text-[15px] font-semibold text-white">Requisições por status</h2>
          </div>

          <div className="flex items-center justify-between gap-4 my-auto py-2">
            {/* Donut Ring */}
            <div className="relative w-[150px] h-[150px] shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#1C2432"
                  strokeWidth="14"
                />
                {totalRequests > 0 && successPercent > 0 && (
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#12D964"
                    strokeWidth="14"
                    strokeDasharray={`${(successPercent / 100) * 289} 289`}
                    strokeLinecap="butt"
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[22px] font-bold text-white leading-tight tabular-nums">
                  {totalRequests}
                </span>
                <span className="text-[12px] text-[#9BA6B5]">requisições</span>
              </div>
            </div>

            {/* Right Status Legend */}
            <div className="flex-1 space-y-3.5 text-[12px]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#D0D7E2]">
                  <span className="w-3 h-3 rounded-[3px] bg-[#12D964] shrink-0" />
                  <span>2xx (Sucesso)</span>
                </div>
                <span className="font-semibold text-white tabular-nums">
                  {successRequests} ({totalRequests > 0 ? successPercent.toFixed(1) : 0}%)
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#D0D7E2]">
                  <span className="w-3 h-3 rounded-[3px] bg-[#FACC15] shrink-0" />
                  <span>4xx (Cliente)</span>
                </div>
                <span className="font-semibold text-white tabular-nums">
                  {clientErrors} ({totalRequests > 0 ? clientPercent.toFixed(1) : 0}%)
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#D0D7E2]">
                  <span className="w-3 h-3 rounded-[3px] bg-[#EF4444] shrink-0" />
                  <span>5xx (Erro)</span>
                </div>
                <span className="font-semibold text-white tabular-nums">
                  {serverErrors} ({totalRequests > 0 ? serverPercent.toFixed(1) : 0}%)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Atividade recente */}
        <div className="lg:col-span-3 p-4 rounded-[12px] bg-[#11161F] border border-[#202937] flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-3.5">
              <Clock className="w-5 h-5 text-[#FF7A00]" />
              <h2 className="text-[15px] font-semibold text-white">Atividade recente</h2>
            </div>

            {history.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#9BA6B5] space-y-1">
                <Clock className="w-8 h-8 text-[#FF7A00]/30 mx-auto mb-2" />
                <p>Nenhuma atividade recente.</p>
                <p className="text-[11px] text-[#64748B]">
                  Execuções de testes e chamadas aparecerão aqui.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#1D2532]">
                {history.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-2 text-[12px]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
                      <span className="text-[#C4CDD8] truncate font-mono">
                        {item.method} {item.endpoint}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#8E9BAE] shrink-0">
                      {item.formattedTimestamp || 'recente'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 text-right">
            <button
              type="button"
              onClick={() => onNavigate('request-history')}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#FF7A00] hover:text-[#FF9F3D] cursor-pointer"
            >
              <span>Ver todas as atividades</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Row: Cenários ativos + Últimas requisições */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Cenários ativos */}
        <div className="lg:col-span-5 p-4 rounded-[12px] bg-[#11161F] border border-[#202937]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <Layers className="w-5 h-5 text-[#FF7A00]" />
              <h2 className="text-[15px] font-semibold text-white">Cenários ativos</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('scenarios')}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#FF7A00] hover:text-[#FF9F3D] cursor-pointer"
            >
              <span>Ver todos</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {scenarios.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#9BA6B5] space-y-2">
              <Layers className="w-8 h-8 text-[#FF7A00]/30 mx-auto" />
              <p>Nenhum cenário cadastrado no MongoDB local.</p>
              <button
                type="button"
                onClick={() => onNavigate('scenarios')}
                className="px-3 py-1.5 rounded-lg bg-[#192230] border border-[#2B384C] text-[#FF9F3D] hover:text-white cursor-pointer"
              >
                + Criar Primeiro Cenário
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1E2734] text-[12px] font-medium text-[#8E9BAE]">
                    <th className="py-2 pr-3 font-medium">Cenário</th>
                    <th className="py-2 px-3 font-medium text-center">Integrações</th>
                    <th className="py-2 px-3 font-medium text-center">Mocks</th>
                    <th className="py-2 pl-3 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A222E] text-[13px]">
                  {scenarios.slice(0, 5).map((sc) => {
                    const RowIcon = scenarioIconFor(sc.id);
                    const intCount = (sc.integrations || []).length;
                    const mckCount = mocks.filter((m) => m.scenarioId === sc.id).length;
                    return (
                      <tr
                        key={sc.id}
                        onClick={() => {
                          onSelectScenario(sc.id);
                          onNavigate('scenarios');
                        }}
                        className="hover:bg-[#171E2B] transition-colors cursor-pointer"
                      >
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <RowIcon className="w-4 h-4 text-[#FF7A00] shrink-0" />
                            <span className="font-medium text-[#E8EDF2] truncate font-mono">
                              {sc.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-center text-[#D0D7E2] tabular-nums font-mono">
                          {intCount}
                        </td>
                        <td className="py-2.5 px-3 text-center text-[#D0D7E2] tabular-nums font-mono">
                          {mckCount}
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <EntityStatusBadge status={sc.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Últimas requisições */}
        <div className="lg:col-span-7 p-4 rounded-[12px] bg-[#11161F] border border-[#202937]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <FileCode2 className="w-5 h-5 text-[#FF7A00]" />
              <h2 className="text-[15px] font-semibold text-white">Últimas requisições</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('request-history')}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#FF7A00] hover:text-[#FF9F3D] cursor-pointer"
            >
              <span>Ver histórico completo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {history.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#9BA6B5] space-y-2">
              <FileCode2 className="w-8 h-8 text-[#FF7A00]/30 mx-auto" />
              <p>Nenhuma requisição registrada no MongoDB local.</p>
              <p className="text-[11px] text-[#64748B]">
                As chamadas interceptadas pelos SDKs e testes aparecerão aqui em tempo real.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1E2734] text-[12px] font-medium text-[#8E9BAE]">
                    <th className="py-2 pr-3 font-medium">Data e hora</th>
                    <th className="py-2 px-3 font-medium">Método</th>
                    <th className="py-2 px-3 font-medium">Endpoint</th>
                    <th className="py-2 px-3 font-medium">Status</th>
                    <th className="py-2 pl-3 font-medium">Mock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A222E] text-[13px]">
                  {history.slice(0, 5).map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => onNavigate('request-history')}
                      className="hover:bg-[#171E2B] transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 pr-3 text-[#C4CDD8] tabular-nums whitespace-nowrap">
                        {item.formattedTimestamp ||
                          (item.timestamp
                            ? new Date(item.timestamp).toLocaleString('pt-BR')
                            : '-')}
                      </td>
                      <td className="py-2.5 px-3">
                        <HttpMethodBadge method={item.method} />
                      </td>
                      <td className="py-2.5 px-3 text-[#E8EDF2] font-mono truncate max-w-[200px]">
                        {item.endpoint}
                      </td>
                      <td className="py-2.5 px-3">
                        <HttpStatusBadge status={item.httpStatus} />
                      </td>
                      <td className="py-2.5 pl-3 text-[#E8EDF2] truncate max-w-[180px] font-mono">
                        {item.selectedMockName || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
