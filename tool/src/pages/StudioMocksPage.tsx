import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Edit3,
  MoreVertical,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type {
  StudioApi,
  StudioMock,
  StudioProject,
  StudioScenario,
} from '../types';
import {
  CopyableIdChip,
  EntityStatusBadge,
  HttpMethodBadge,
  HttpStatusBadge,
} from '../components/atoms/StudioBadges';

interface StudioMocksPageProps {
  mocks: StudioMock[];
  projects: StudioProject[];
  scenarios: StudioScenario[];
  apis: StudioApi[];
  selectedProjectId: string;
  onOpenCreateMock: () => void;
  onEditMock: (mock: StudioMock) => void;
  onDuplicateMock: (mockId: string) => Promise<void>;
  onDeleteMock: (mockId: string) => Promise<void>;
  onTestMockInInspector: (mock: StudioMock) => void;
}

export const StudioMocksPage: React.FC<StudioMocksPageProps> = ({
  mocks,
  projects,
  scenarios,
  apis,
  selectedProjectId,
  onOpenCreateMock,
  onEditMock,
  onDuplicateMock,
  onDeleteMock,
  onTestMockInInspector,
}) => {
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState<string>(selectedProjectId || 'ALL');
  const [scenarioFilter, setScenarioFilter] = useState<string>('ALL');
  const [targetApiFilter, setTargetApiFilter] = useState<string>('ALL');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [ttlFilter, setTtlFilter] = useState<'ALL' | 'PERMANENT' | 'TTL'>('ALL');
  const [openMenuMockId, setOpenMenuMockId] = useState<string | null>(null);

  useEffect(() => {
    const handleOutsideClick = () => setOpenMenuMockId(null);
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  const filteredMocks = useMemo(() => {
    return mocks.filter((m) => {
      const matchesProject = projectFilter === 'ALL' || m.projectId === projectFilter;
      const matchesScenario = scenarioFilter === 'ALL' || m.scenarioId === scenarioFilter;
      const matchesTargetApi = targetApiFilter === 'ALL' || m.targetApiId === targetApiFilter;
      const matchesMethod = methodFilter === 'ALL' || m.method === methodFilter;
      const matchesStatus = statusFilter === 'ALL' || m.status === statusFilter;
      const matchesTtl =
        ttlFilter === 'ALL' ||
        (ttlFilter === 'PERMANENT' && m.ttlSeconds === 0) ||
        (ttlFilter === 'TTL' && m.ttlSeconds > 0);
      const matchesSearch =
        !search.trim() ||
        m.name.toLowerCase().includes(search.toLowerCase()) ||
        m.id.toLowerCase().includes(search.toLowerCase()) ||
        m.endpoint.toLowerCase().includes(search.toLowerCase()) ||
        m.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()));

      return (
        matchesProject &&
        matchesScenario &&
        matchesTargetApi &&
        matchesMethod &&
        matchesStatus &&
        matchesTtl &&
        matchesSearch
      );
    });
  }, [
    mocks,
    projectFilter,
    scenarioFilter,
    targetApiFilter,
    methodFilter,
    statusFilter,
    ttlFilter,
    search,
  ]);

  const formatTtl = (seconds: number) => {
    if (!seconds || seconds <= 0) return 'N/A';
    if (seconds >= 86400) return `${Math.round(seconds / 86400)}d`;
    if (seconds >= 3600) return `${Math.round(seconds / 3600)}h`;
    return `${seconds}s`;
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#E8EDF2] tracking-tight">
            Mocks
          </h1>
          <p className="text-sm text-[#94A0AE]">
            Registro global de simulações de resposta HTTP organizadas por cenário, API de origem e API de destino.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCreateMock}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[6px] bg-[#FF7A00] hover:bg-[#FF9F3D] text-[#0B0E13] font-semibold text-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Novo Mock</span>
        </button>
      </div>

      {/* Filters Bar (Specification Section 8.1) */}
      <div className="p-3.5 rounded-[6px] bg-[#151B23] border border-[#2A3440] space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-[#94A0AE] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome (ex: mock_compra_sucesso), X-Mock-Id, endpoint ou tag..."
              className="w-full pl-9 pr-3 py-1.5 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] text-xs text-[#E8EDF2] outline-none"
            />
          </div>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-3 py-1.5 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] text-xs text-[#E8EDF2] outline-none"
          >
            <option value="ALL">Projeto: Todos</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={scenarioFilter}
            onChange={(e) => setScenarioFilter(e.target.value)}
            className="px-3 py-1.5 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] text-xs text-[#E8EDF2] outline-none"
          >
            <option value="ALL">Cenário: Todos</option>
            {scenarios.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.name}
              </option>
            ))}
          </select>

          <select
            value={targetApiFilter}
            onChange={(e) => setTargetApiFilter(e.target.value)}
            className="px-3 py-1.5 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] text-xs text-[#E8EDF2] outline-none"
          >
            <option value="ALL">API de Destino: Todas</option>
            {apis.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#2A3440]">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="px-2.5 py-1 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] font-mono text-xs text-[#E8EDF2] outline-none"
            >
              <option value="ALL">Método: Todos</option>
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="PATCH">PATCH</option>
              <option value="DELETE">DELETE</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] text-xs text-[#E8EDF2] outline-none"
            >
              <option value="ALL">Status do Mock: Todos</option>
              <option value="Ativo">Ativo</option>
              <option value="Inativo">Inativo</option>
              <option value="Expirando">Expirando</option>
              <option value="Erro">Erro</option>
            </select>

            <select
              value={ttlFilter}
              onChange={(e) =>
                setTtlFilter(e.target.value as 'ALL' | 'PERMANENT' | 'TTL')
              }
              className="px-2.5 py-1 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] text-xs text-[#E8EDF2] outline-none"
            >
              <option value="ALL">Expiração/TTL: Todos</option>
              <option value="PERMANENT">Sem expiração (Permanente)</option>
              <option value="TTL">Com TTL configurado</option>
            </select>
          </div>

          <span className="font-mono text-xs text-[#94A0AE]">
            Exibindo <strong className="text-[#E8EDF2]">{filteredMocks.length}</strong> de{' '}
            {mocks.length} mocks
          </span>
        </div>
      </div>

      {/* Mocks Table (Specification Section 8.1) */}
      <div className="rounded-[6px] bg-[#151B23] border border-[#2A3440] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#2A3440] bg-[#0B0E13]/60 text-[11px] font-semibold uppercase tracking-wider text-[#94A0AE]">
                <th className="py-3 px-4">Nome &amp; Mock ID</th>
                <th className="py-3 px-4">API Origem → Destino</th>
                <th className="py-3 px-4">Método</th>
                <th className="py-3 px-4">Endpoint</th>
                <th className="py-3 px-4">HTTP</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Expiração</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A3440] text-xs">
              {filteredMocks.map((mock) => {
                const originApi = apis.find((a) => a.id === mock.originApiId);
                const targetApi = apis.find((a) => a.id === mock.targetApiId);

                return (
                  <tr
                    key={mock.id}
                    onClick={() => onEditMock(mock)}
                    className="hover:bg-[#1C2530]/60 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-semibold text-[#E8EDF2]">
                        {mock.name}
                      </div>
                      <div
                        className="mt-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <CopyableIdChip value={mock.id} />
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="text-[11px] text-[#94A0AE]">
                        Origem:{' '}
                        <span className="text-[#E8EDF2] font-mono">
                          {originApi ? `${originApi.name} (${originApi.id})` : 'Qualquer origem'}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-[#FF9F3D] mt-1 flex flex-wrap items-center gap-1.5">
                        <span>Destino: {targetApi?.name || mock.targetApiId}</span>
                        <span className="font-mono text-[10px] text-[#FFB366] bg-[#1F170B] px-1.5 py-0.5 rounded border border-[#FF7A00]/30 font-semibold">
                          targetApiId: {mock.targetApiId}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <HttpMethodBadge method={mock.method} />
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[#E8EDF2]">
                      {mock.endpoint}
                    </td>

                    <td className="py-3.5 px-4">
                      <HttpStatusBadge status={mock.response.status} />
                    </td>

                    <td className="py-3.5 px-4">
                      <EntityStatusBadge status={mock.status} />
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[11px] text-[#94A0AE]">
                      {formatTtl(mock.ttlSeconds)}
                    </td>

                    <td
                      className="py-3.5 px-4 text-right relative"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuMockId(
                            openMenuMockId === mock.id ? null : mock.id
                          )
                        }
                        title="Mais opções"
                        className="p-1.5 rounded-[4px] text-[#94A0AE] hover:text-[#E8EDF2] hover:bg-[#1C2530] transition-colors cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {openMenuMockId === mock.id && (
                        <div
                          className="absolute right-4 top-10 w-48 rounded-[8px] bg-[#161D29] border border-[#2A3546] shadow-2xl z-30 py-1.5 text-left text-xs"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuMockId(null);
                              onEditMock(mock);
                            }}
                            className="w-full px-3 py-2 hover:bg-[#202938] text-[#E8EDF2] flex items-center gap-2 cursor-pointer font-medium"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#38BDF8]" />
                            <span>Editar Mock</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuMockId(null);
                              onTestMockInInspector(mock);
                            }}
                            className="w-full px-3 py-2 hover:bg-[#202938] text-[#E8EDF2] flex items-center gap-2 cursor-pointer font-medium"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF7A00]" />
                            <span>Match Inspector</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuMockId(null);
                              onDuplicateMock(mock.id);
                            }}
                            className="w-full px-3 py-2 hover:bg-[#202938] text-[#E8EDF2] flex items-center gap-2 cursor-pointer font-medium"
                          >
                            <Copy className="w-3.5 h-3.5 text-[#94A0AE]" />
                            <span>Duplicar Mock</span>
                          </button>
                          <div className="border-t border-[#2A3546] my-1" />
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuMockId(null);
                              onDeleteMock(mock.id);
                            }}
                            className="w-full px-3 py-2 hover:bg-[#202938] text-[#EF4444] flex items-center gap-2 cursor-pointer font-medium"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-[#EF4444]" />
                            <span>Excluir Mock</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
