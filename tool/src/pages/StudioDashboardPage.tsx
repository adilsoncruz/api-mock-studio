import React, { useState } from 'react';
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
  Pencil,
  PieChart,
  PlayCircle,
  PlusCircle,
  RefreshCw,
  ShoppingCart,
  Truck,
  User,
  UserPlus,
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

const CHART_POINTS = [
  { date: '25 out', value: 840 },
  { date: '26 out', value: 1120 },
  { date: '27 out', value: 1490 },
  { date: '28 out', value: 1260 },
  { date: '29 out', value: 1930 },
  { date: '30 out', value: 1760 },
  { date: '31 out', value: 2610 },
];

export const StudioDashboardPage: React.FC<StudioDashboardPageProps> = ({
  scenarios,
  history,
  onRefresh,
  onNavigate,
  onSelectScenario,
}) => {
  const [periodLabel, setPeriodLabel] = useState('Últimos 7 dias');

  // SVG coordinates for "Requisições por dia"
  const svgW = 420;
  const svgH = 190;
  const padL = 42;
  const padR = 16;
  const padT = 14;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxVal = 3000;

  const coords = CHART_POINTS.map((pt, idx) => {
    const x = padL + (idx / (CHART_POINTS.length - 1)) * plotW;
    const y = padT + plotH - (pt.value / maxVal) * plotH;
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
    padT + plotH
  ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const yTicks = [
    { label: '3.000', val: 3000 },
    { label: '2.500', val: 2500 },
    { label: '2.000', val: 2000 },
    { label: '1.500', val: 1500 },
    { label: '1.000', val: 1000 },
    { label: '500', val: 500 },
    { label: '0', val: 0 },
  ];

  const scenarioIconFor = (id: string) => {
    if (id.includes('compra')) return ShoppingCart;
    if (id.includes('cliente')) return User;
    if (id.includes('pagamento')) return CreditCard;
    if (id.includes('cancelamento')) return ArrowLeftRight;
    if (id.includes('entrega')) return Truck;
    return Layers;
  };

  const recentActivities = [
    {
      icon: CheckCircle2,
      iconColor: 'text-[#22C55E]',
      text: (
        <>
          Mock <span className="text-white font-medium">"identidade_aprovada"</span> atualizado
        </>
      ),
      time: 'há 5 min',
    },
    {
      icon: PlusCircle,
      iconColor: 'text-[#22C55E]',
      text: (
        <>
          Novo Mock <span className="text-white font-medium">"identidade_reprovada"</span> criado
        </>
      ),
      time: 'há 12 min',
    },
    {
      icon: PlayCircle,
      iconColor: 'text-[#D0D7E2]',
      text: (
        <>
          Cenário <span className="text-white font-medium">"cenario_compra_sucesso"</span> ativado
        </>
      ),
      time: 'há 28 min',
    },
    {
      icon: Pencil,
      iconColor: 'text-[#D0D7E2]',
      text: (
        <>
          Integração <span className="text-white font-medium">"E-commerce → Cliente"</span> alterada
        </>
      ),
      time: 'há 1 h',
    },
    {
      icon: UserPlus,
      iconColor: 'text-[#D0D7E2]',
      text: (
        <>
          Usuário <span className="text-white font-medium">"joao.silva"</span> adicionado ao projeto
        </>
      ),
      time: 'há 2 h',
    },
  ];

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
              Visão geral do seu ambiente de mocks, cenários e integrações.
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
        {/* Card 1: Cenários (Warm orange highlighted card) */}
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
                12
              </div>
            </div>
          </div>
          <div className="self-end text-[12px] font-semibold text-[#22C55E] flex items-center gap-1">
            <span>▲</span>
            <span>+20%</span>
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
                148
              </div>
            </div>
          </div>
          <div className="self-end text-[12px] font-semibold text-[#22C55E] flex items-center gap-1">
            <span>▲</span>
            <span>+8%</span>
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
                12.480
              </div>
            </div>
          </div>
          <div className="self-end text-[12px] font-semibold text-[#22C55E] flex items-center gap-1">
            <span>▲</span>
            <span>+32%</span>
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
                99,4%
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

          <div className="w-full overflow-hidden">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto overflow-visible">
              <defs>
                <linearGradient id="reqAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FF7A00" stopOpacity="0.48" />
                  <stop offset="65%" stopColor="#B84A00" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#FF7A00" stopOpacity="0.02" />
                </linearGradient>
                <filter id="orangeGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Horizontal Grid Lines & Y-Axis Labels */}
              {yTicks.map((tick) => {
                const y = padT + plotH - (tick.val / maxVal) * plotH;
                return (
                  <g key={tick.label}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={svgW - padR}
                      y2={y}
                      stroke="#1F2937"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-[#9BA6B5] text-[10px] font-sans"
                    >
                      {tick.label}
                    </text>
                  </g>
                );
              })}

              {/* Vertical Subtle Grid Lines & X-Axis Labels */}
              {coords.map((pt) => (
                <g key={pt.date}>
                  <line
                    x1={pt.x}
                    y1={padT}
                    x2={pt.x}
                    y2={padT + plotH}
                    stroke="#1B2330"
                    strokeWidth="1"
                  />
                  <text
                    x={pt.x}
                    y={svgH - 7}
                    textAnchor="middle"
                    className="fill-[#9BA6B5] text-[10px] font-sans"
                  >
                    {pt.date}
                  </text>
                </g>
              ))}

              {/* Area Fill */}
              <path d={areaPath} fill="url(#reqAreaGrad)" />

              {/* Glowing Orange Line */}
              <path
                d={linePath}
                fill="none"
                stroke="#FF7A00"
                strokeWidth="2.4"
                filter="url(#orangeGlow)"
              />

              {/* Glowing Nodes */}
              {coords.map((pt) => (
                <g key={pt.date}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="5"
                    fill="#FF7A00"
                    fillOpacity="0.3"
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="3.2"
                    fill="#FFFFFF"
                    stroke="#FF7A00"
                    strokeWidth="2"
                  />
                </g>
              ))}
            </svg>
          </div>
        </div>

        {/* Card 2: Requisições por status */}
        <div className="lg:col-span-4 p-4 rounded-[12px] bg-[#11161F] border border-[#202937] flex flex-col justify-between">
          <div className="flex items-center gap-2.5 mb-2">
            <PieChart className="w-5 h-5 text-[#FF7A00]" />
            <h2 className="text-[15px] font-semibold text-white">Requisições por status</h2>
          </div>

          <div className="flex items-center justify-between gap-4 my-auto py-2">
            {/* SVG Donut Ring */}
            <div className="relative w-[150px] h-[150px] shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                {/* Background track */}
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#1C2432"
                  strokeWidth="14"
                />
                {/* Green 99.4% main arc */}
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#12D964"
                  strokeWidth="14"
                  strokeDasharray="278 289"
                  strokeDashoffset="-11"
                  strokeLinecap="butt"
                />
                {/* Yellow 4xx small slice at top */}
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#FACC15"
                  strokeWidth="14"
                  strokeDasharray="6 289"
                  strokeDashoffset="0"
                />
                {/* Red 5xx small slice at top */}
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#EF4444"
                  strokeWidth="14"
                  strokeDasharray="5 289"
                  strokeDashoffset="-6"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[22px] font-bold text-white leading-tight tabular-nums">
                  12.480
                </span>
                <span className="text-[12px] text-[#9BA6B5]">requisições</span>
              </div>
            </div>

            {/* Right Status Legend */}
            <div className="flex-1 space-y-3.5 text-[12px]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#D0D7E2]">
                  <span className="w-3 h-3 rounded-[3px] bg-[#12D964] shrink-0" />
                  <span>200 (Sucesso)</span>
                </div>
                <span className="font-semibold text-white tabular-nums">99,4%</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#D0D7E2]">
                  <span className="w-3 h-3 rounded-[3px] bg-[#FACC15] shrink-0" />
                  <span>4xx (Cliente)</span>
                </div>
                <span className="font-semibold text-white tabular-nums">0,4%</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#D0D7E2]">
                  <span className="w-3 h-3 rounded-[3px] bg-[#EF4444] shrink-0" />
                  <span>5xx (Erro)</span>
                </div>
                <span className="font-semibold text-white tabular-nums">0,2%</span>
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

            <div className="divide-y divide-[#1D2532]">
              {recentActivities.map((act, idx) => {
                const Icon = act.icon;
                return (
                  <div
                    key={idx}
                    className="py-2.5 flex items-center justify-between gap-2 text-[12px]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${act.iconColor}`} />
                      <span className="text-[#C4CDD8] truncate">{act.text}</span>
                    </div>
                    <span className="text-[11px] text-[#8E9BAE] shrink-0">{act.time}</span>
                  </div>
                );
              })}
            </div>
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
                  const intCount = sc.integrationsCountOverride ?? sc.integrations.length;
                  const mckCount = sc.mocksCountOverride ?? 12;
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
                          <span className="font-medium text-[#E8EDF2] truncate">{sc.name}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center text-[#D0D7E2] tabular-nums">
                        {intCount}
                      </td>
                      <td className="py-2.5 px-3 text-center text-[#D0D7E2] tabular-nums">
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
                      {item.formattedTimestamp || '31/10/2026 16:24:31'}
                    </td>
                    <td className="py-2.5 px-3">
                      <HttpMethodBadge method={item.method} />
                    </td>
                    <td className="py-2.5 px-3 text-[#E8EDF2] font-normal truncate max-w-[200px]">
                      {item.endpoint}
                    </td>
                    <td className="py-2.5 px-3">
                      <HttpStatusBadge status={item.httpStatus} />
                    </td>
                    <td className="py-2.5 pl-3 text-[#E8EDF2] truncate max-w-[180px]">
                      {item.selectedMockName || 'identidade_aprovada'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
