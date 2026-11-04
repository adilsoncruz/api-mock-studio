import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Folder,
  GitBranch,
  Layers,
  LayoutGrid,
  List,
  MoreVertical,
  Pencil,
  PlayCircle,
  Plus,
  PlusCircle,
  Search,
  ShoppingCart,
  Truck,
  User,
  X,
} from 'lucide-react';
import type {
  StudioApi,
  StudioMock,
  StudioNavSection,
  StudioProject,
  StudioScenario,
} from '../types';
import { EntityStatusBadge } from '../components/atoms/StudioBadges';

interface StudioProjectsPageProps {
  projects: StudioProject[];
  apis: StudioApi[];
  scenarios: StudioScenario[];
  mocks: StudioMock[];
  onSaveProject: (project: Partial<StudioProject>, editingId?: string) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onSelectProjectContext: (projectId: string) => void;
  onNavigate: (section: StudioNavSection) => void;
  onSelectScenario: (scenarioId: string) => void;
  initialSelectedProjectId?: string | null;
}

export const StudioProjectsPage: React.FC<StudioProjectsPageProps> = ({
  projects,
  apis,
  scenarios,
  mocks,
  onSaveProject,
  onDeleteProject,
  onSelectProjectContext,
  onNavigate,
  onSelectScenario,
  initialSelectedProjectId,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'updated' | 'name' | 'scenarios'>('updated');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    initialSelectedProjectId || null
  );

  useEffect(() => {
    if (initialSelectedProjectId) {
      setSelectedProjectId(initialSelectedProjectId);
    }
  }, [initialSelectedProjectId]);
  const [detailTab, setDetailTab] = useState<'scenarios' | 'apis' | 'activity'>(
    'scenarios'
  );
  const [openMenuProjectId, setOpenMenuProjectId] = useState<string | null>(null);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingProject, setEditingProject] = useState<StudioProject | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'Ativo' | 'Pausado' | 'Inativo' | 'Arquivado'>('Ativo');
  const [tagsInput, setTagsInput] = useState('');

  const openCreateModal = () => {
    setEditingProject(null);
    setName('');
    setDescription('');
    setStatus('Ativo');
    setTagsInput('ecommerce, checkout');
    setShowModal(true);
  };

  const openEditModal = (project: StudioProject) => {
    setEditingProject(project);
    setName(project.name);
    setDescription(project.description);
    setStatus(project.status);
    setTagsInput(project.tags.join(', '));
    setShowModal(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveProject(
      {
        name,
        description,
        status,
        tags: tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      },
      editingProject?.id
    );
    setShowModal(false);
  };

  const enrichedProjects = useMemo(() => {
    return projects
      .map((prj) => {
        const prjScenarios = scenarios.filter((s) => s.projectId === prj.id);
        const prjApis = apis.filter((a) => a.projectId === prj.id);
        const prjMocks = mocks.filter((m) => m.projectId === prj.id);
        return {
          ...prj,
          scenariosCount: prj.scenariosCount ?? prjScenarios.length,
          apisCount: prj.apisCount ?? prjApis.length,
          mocksCount: prj.mocksCount ?? prjMocks.length,
          updatedLabel: prj.formattedUpdatedAt || '31/10/2026 16:20',
        };
      })
      .filter((p) => {
        const matchesSearch =
          !search.trim() ||
          p.name.toLowerCase().includes(search.toLowerCase()) ||
          p.description.toLowerCase().includes(search.toLowerCase());
        const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'scenarios') return (b.scenariosCount || 0) - (a.scenariosCount || 0);
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [projects, scenarios, apis, mocks, search, statusFilter, sortBy]);

  const activeProject = useMemo(
    () =>
      selectedProjectId
        ? enrichedProjects.find((p) => p.id === selectedProjectId) || null
        : null,
    [enrichedProjects, selectedProjectId]
  );

  const activeProjectScenarios = useMemo(() => {
    if (!activeProject) return [];
    const list = scenarios.filter((s) => s.projectId === activeProject.id);
    return list.length > 0 ? list : scenarios.slice(0, 5);
  }, [activeProject, scenarios]);

  const activeProjectApis = useMemo(() => {
    if (!activeProject) return [];
    const list = apis.filter((a) => a.projectId === activeProject.id);
    return list.length > 0 ? list : apis;
  }, [activeProject, apis]);

  const scenarioIconFor = (id: string) => {
    if (id.includes('compra')) return ShoppingCart;
    if (id.includes('cliente')) return User;
    if (id.includes('pagamento')) return CreditCard;
    if (id.includes('cancelamento')) return ArrowLeftRight;
    if (id.includes('entrega')) return Truck;
    return Layers;
  };

  const handleSelectProject = (projectId: string) => {
    if (selectedProjectId === projectId) {
      setSelectedProjectId(null);
      return;
    }
    setSelectedProjectId(projectId);
    onSelectProjectContext(projectId);
  };

  return (
    <div className="space-y-4 relative">
      {/* Page Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-[#FF7A00]">
            <Folder className="w-8 h-8 stroke-[2]" />
          </div>
          <div>
            <h1 className="text-[24px] font-bold text-white tracking-tight leading-tight">
              Projetos
            </h1>
            <p className="text-[13px] text-[#9BA6B5]">
              Organize seus cenários, APIs e mocks por projeto. Clique em um projeto para abrir o painel de detalhes.
            </p>
          </div>
        </div>
      </div>

      {/* Filter & Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          {/* Search Input */}
          <div className="relative w-full sm:w-[280px]">
            <Search className="w-4 h-4 text-[#8E9BAE] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar projetos..."
              className="w-full pl-9 pr-3.5 py-2 rounded-[8px] bg-[#11161F] border border-[#242E3D] focus:border-[#FF7A00] text-[13px] text-[#E8EDF2] placeholder-[#8E9BAE] outline-none"
            />
          </div>

          {/* Status Filter */}
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filtrar por status"
              className="appearance-none pl-3.5 pr-8 py-2 rounded-[8px] bg-[#11161F] border border-[#242E3D] text-[13px] text-[#C4CDD8] outline-none cursor-pointer"
            >
              <option value="ALL">Status: Todos</option>
              <option value="Ativo">Status: Ativo</option>
              <option value="Pausado">Status: Pausado</option>
              <option value="Inativo">Status: Inativo</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#8E9BAE] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Sort Filter */}
          <div className="relative">
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'updated' | 'name' | 'scenarios')
              }
              aria-label="Ordenar projetos"
              className="appearance-none pl-3.5 pr-8 py-2 rounded-[8px] bg-[#11161F] border border-[#242E3D] text-[13px] text-[#C4CDD8] outline-none cursor-pointer"
            >
              <option value="updated">Ordenar por: Atualização</option>
              <option value="name">Ordenar por: Nome</option>
              <option value="scenarios">Ordenar por: Cenários</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#8E9BAE] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* List / Grid Toggle */}
          <div className="inline-flex rounded-[8px] bg-[#11161F] p-0.5 border border-[#242E3D]">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-[6px] cursor-pointer transition-colors ${
                viewMode === 'table'
                  ? 'bg-[#202938] text-white'
                  : 'text-[#8E9BAE] hover:text-white'
              }`}
              title="Visualização em Lista"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-[6px] cursor-pointer transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#202938] text-white'
                  : 'text-[#8E9BAE] hover:text-white'
              }`}
              title="Visualização em Grade"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* + Novo Projeto Button */}
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-gradient-to-r from-[#FF850A] to-[#F26700] hover:from-[#FF9424] hover:to-[#FF7A00] text-white font-semibold text-[13px] shadow-[0_4px_14px_rgba(255,122,0,0.28)] transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Novo Projeto</span>
        </button>
      </div>

      {/* Full-Width Projects Table / Grid */}
      <div className="w-full rounded-[12px] bg-[#11161F] border border-[#202937] overflow-hidden flex flex-col justify-between min-h-[520px]">
        {viewMode === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E2734] text-[12px] font-medium text-[#8E9BAE]">
                  <th className="py-3.5 pl-5 pr-3 font-medium">Nome ↑</th>
                  <th className="py-3.5 px-3 font-medium">Descrição</th>
                  <th className="py-3.5 px-3 font-medium">Tags</th>
                  <th className="py-3.5 px-3 font-medium text-center">Cenários</th>
                  <th className="py-3.5 px-3 font-medium text-center">APIs</th>
                  <th className="py-3.5 px-3 font-medium text-center">Mocks</th>
                  <th className="py-3.5 px-3 font-medium text-center">Status</th>
                  <th className="py-3.5 px-3 font-medium">Atualizado em</th>
                  <th className="py-3.5 pl-1 pr-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A222E] text-[13px]">
                {enrichedProjects.map((prj) => {
                  const isSelected = activeProject?.id === prj.id;
                  return (
                    <tr
                      key={prj.id}
                      onClick={() => handleSelectProject(prj.id)}
                      className={`transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-gradient-to-r from-[#2D1A0E] via-[#211815] to-[#161B25]'
                          : 'hover:bg-[#161D29]'
                      }`}
                    >
                      <td className="py-4 pl-5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <Folder className="w-4 h-4 text-[#FF7A00] shrink-0" />
                          <span className="font-semibold text-white whitespace-nowrap">
                            {prj.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-3 text-[#C4CDD8] max-w-[360px]">
                        <div className="line-clamp-1">{prj.description}</div>
                      </td>
                      <td className="py-4 px-3">
                        <div className="flex flex-wrap items-center gap-1">
                          {(prj.tags || []).slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded-md bg-[#171F2C] border border-[#253144] text-[11px] font-mono text-[#9BA6B5]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-4 px-3 text-center font-semibold text-white tabular-nums">
                        {prj.scenariosCount}
                      </td>
                      <td className="py-4 px-3 text-center font-semibold text-white tabular-nums">
                        {prj.apisCount}
                      </td>
                      <td className="py-4 px-3 text-center font-semibold text-white tabular-nums">
                        {prj.mocksCount}
                      </td>
                      <td className="py-4 px-3 text-center">
                        <EntityStatusBadge status={prj.status} />
                      </td>
                      <td className="py-4 px-3 text-[#C4CDD8] tabular-nums whitespace-nowrap text-[12px]">
                        {prj.updatedLabel}
                      </td>
                      <td
                        className="py-4 pl-1 pr-4 text-right relative"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuProjectId(
                              openMenuProjectId === prj.id ? null : prj.id
                            )
                          }
                          className="p-1 rounded hover:bg-[#232D3D] text-[#8E9BAE] hover:text-white cursor-pointer"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {openMenuProjectId === prj.id && (
                          <div className="absolute right-4 top-10 w-40 rounded-[8px] bg-[#161D29] border border-[#2A3546] shadow-xl z-30 py-1 text-left text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuProjectId(null);
                                setSelectedProjectId(prj.id);
                                onSelectProjectContext(prj.id);
                              }}
                              className="w-full px-3 py-1.5 hover:bg-[#202938] text-[#FFB366] font-medium block cursor-pointer"
                            >
                              Abrir painel de detalhes
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuProjectId(null);
                                openEditModal(prj);
                              }}
                              className="w-full px-3 py-1.5 hover:bg-[#202938] text-[#E8EDF2] block cursor-pointer"
                            >
                              Editar projeto
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuProjectId(null);
                                onDeleteProject(prj.id);
                              }}
                              className="w-full px-3 py-1.5 hover:bg-[#202938] text-[#EF4444] block cursor-pointer"
                            >
                              Excluir projeto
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
        ) : (
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {enrichedProjects.map((prj) => {
              const isSelected = activeProject?.id === prj.id;
              return (
                <div
                  key={prj.id}
                  onClick={() => handleSelectProject(prj.id)}
                  className={`p-4 rounded-[12px] border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#FF7A00] bg-gradient-to-br from-[#2B190B] to-[#141A24] shadow-[0_0_20px_rgba(255,122,0,0.15)]'
                      : 'border-[#222C3C] bg-[#141A24] hover:border-[#313F54]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Folder className="w-4 h-4 text-[#FF7A00]" />
                      <span className="font-semibold text-white">{prj.name}</span>
                    </div>
                    <EntityStatusBadge status={prj.status} />
                  </div>
                  <p className="mt-2 text-xs text-[#9BA6B5] line-clamp-2">
                    {prj.description}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1">
                    {(prj.tags || []).map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded bg-[#0E131B] border border-[#1E2736] text-[10px] font-mono text-[#9BA6B5]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-[#222C3C] flex items-center justify-between text-xs text-[#C4CDD8]">
                    <span>{prj.scenariosCount} Cenários</span>
                    <span>{prj.apisCount} APIs</span>
                    <span>{prj.mocksCount} Mocks</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Table Pagination Footer */}
        <div className="px-5 py-3 border-t border-[#1E2734] flex items-center justify-between text-[12px] text-[#9BA6B5]">
          <span>
            Exibindo 1–{enrichedProjects.length} de {enrichedProjects.length} projetos
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="w-7 h-7 rounded-[6px] bg-[#161D29] border border-[#242E3D] flex items-center justify-center text-[#64748B] cursor-default"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              className="w-7 h-7 rounded-[6px] bg-[#1A2230] border border-[#FF7A00]/60 text-white font-semibold flex items-center justify-center"
            >
              1
            </button>
            <button
              type="button"
              className="w-7 h-7 rounded-[6px] bg-[#161D29] border border-[#242E3D] flex items-center justify-center text-[#64748B] cursor-default"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Slide-Over Project Details Panel (Opened on project click) */}
      {activeProject && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/55 backdrop-blur-[1px]"
          onClick={() => setSelectedProjectId(null)}
        >
          <aside
            className="w-full max-w-[480px] h-full bg-[#0F141D] border-l border-[#243042] shadow-2xl flex flex-col justify-between overflow-y-auto p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-5">
              {/* Drawer Header */}
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#1E2736]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <div className="w-8 h-8 rounded-lg bg-[#FF7A00]/15 border border-[#FF7A00]/35 flex items-center justify-center text-[#FF7A00] shrink-0">
                      <Folder className="w-4 h-4" />
                    </div>
                    <h2 className="text-[20px] font-bold text-white leading-tight">
                      {activeProject.name}
                    </h2>
                    <EntityStatusBadge status={activeProject.status} />
                  </div>
                  <p className="text-[11px] text-[#8E9BAE]">
                    Atualizado em {activeProject.updatedLabel} · Criado por{' '}
                    {activeProject.createdBy || 'Adilson Cruz'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditModal(activeProject)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#17202E] hover:bg-[#202B3D] border border-[#29364B] text-xs font-medium text-[#E8EDF2] cursor-pointer"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedProjectId(null)}
                    className="p-1.5 rounded-lg bg-[#151C28] hover:bg-[#1E2838] border border-[#242F40] text-[#9BA6B5] hover:text-white cursor-pointer"
                    title="Fechar painel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Project Description & Tags */}
              <div className="p-3.5 rounded-xl bg-[#141B26] border border-[#222D3F] space-y-2.5">
                <p className="text-[13px] text-[#D0D7E2] leading-relaxed">
                  {activeProject.description}
                </p>
                {activeProject.tags && activeProject.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {activeProject.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-md bg-[#0C1017] border border-[#222C3C] text-[11px] font-mono text-[#FFB366]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* 3 KPI Boxes */}
              <div className="grid grid-cols-3 gap-2.5">
                <div
                  onClick={() => {
                    onSelectProjectContext(activeProject.id);
                    onNavigate('scenarios');
                  }}
                  className="p-3 rounded-[10px] bg-[#151B26] border border-[#222C3B] flex items-center gap-2.5 cursor-pointer hover:border-[#FF7A00]/60 transition-colors"
                >
                  <Layers className="w-4 h-4 text-[#FF7A00] shrink-0" />
                  <div>
                    <div className="text-[18px] font-bold text-white leading-tight tabular-nums">
                      {activeProject.scenariosCount}
                    </div>
                    <div className="text-[11px] text-[#9BA6B5]">Cenários</div>
                  </div>
                </div>

                <div
                  onClick={() => {
                    onSelectProjectContext(activeProject.id);
                    onNavigate('apis');
                  }}
                  className="p-3 rounded-[10px] bg-[#151B26] border border-[#222C3B] flex items-center gap-2.5 cursor-pointer hover:border-[#FF7A00]/60 transition-colors"
                >
                  <GitBranch className="w-4 h-4 text-[#FF7A00] shrink-0" />
                  <div>
                    <div className="text-[18px] font-bold text-white leading-tight tabular-nums">
                      {activeProject.apisCount}
                    </div>
                    <div className="text-[11px] text-[#9BA6B5]">APIs</div>
                  </div>
                </div>

                <div
                  onClick={() => {
                    onSelectProjectContext(activeProject.id);
                    onNavigate('mocks');
                  }}
                  className="p-3 rounded-[10px] bg-[#151B26] border border-[#222C3B] flex items-center gap-2.5 cursor-pointer hover:border-[#FF7A00]/60 transition-colors"
                >
                  <Box className="w-4 h-4 text-[#FF7A00] shrink-0" />
                  <div>
                    <div className="text-[18px] font-bold text-white leading-tight tabular-nums">
                      {activeProject.mocksCount}
                    </div>
                    <div className="text-[11px] text-[#9BA6B5]">Mocks</div>
                  </div>
                </div>
              </div>

              {/* Drawer Sub-Tabs */}
              <div className="flex items-center gap-1 border-b border-[#1E2736]">
                <button
                  type="button"
                  onClick={() => setDetailTab('scenarios')}
                  className={`px-3.5 py-2 text-xs font-semibold relative cursor-pointer ${
                    detailTab === 'scenarios'
                      ? 'text-white bg-gradient-to-t from-[#FF7A00]/20 to-transparent rounded-t-md'
                      : 'text-[#9BA6B5] hover:text-white'
                  }`}
                >
                  <span>Cenários ({activeProject.scenariosCount})</span>
                  {detailTab === 'scenarios' && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FF7A00]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab('apis')}
                  className={`px-3.5 py-2 text-xs font-semibold relative cursor-pointer ${
                    detailTab === 'apis'
                      ? 'text-white bg-gradient-to-t from-[#FF7A00]/20 to-transparent rounded-t-md'
                      : 'text-[#9BA6B5] hover:text-white'
                  }`}
                >
                  <span>APIs ({activeProjectApis.length})</span>
                  {detailTab === 'apis' && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FF7A00]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab('activity')}
                  className={`px-3.5 py-2 text-xs font-semibold relative cursor-pointer ${
                    detailTab === 'activity'
                      ? 'text-white bg-gradient-to-t from-[#FF7A00]/20 to-transparent rounded-t-md'
                      : 'text-[#9BA6B5] hover:text-white'
                  }`}
                >
                  <span>Atividade recente</span>
                  {detailTab === 'activity' && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FF7A00]" />
                  )}
                </button>
              </div>

              {/* Tab 1: Cenários do projeto */}
              {detailTab === 'scenarios' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#D0D7E2]">
                      Cenários vinculados a {activeProject.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('scenarios')}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#FF7A00] hover:text-[#FF9F3D] cursor-pointer"
                    >
                      <span>Ver todos</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="divide-y divide-[#1C2432] rounded-xl bg-[#131924] border border-[#1F293A] overflow-hidden">
                    {activeProjectScenarios.map((sc) => {
                      const ScIcon = scenarioIconFor(sc.id);
                      return (
                        <div
                          key={sc.id}
                          onClick={() => {
                            onSelectScenario(sc.id);
                            onNavigate('scenarios');
                          }}
                          className="p-3 flex items-center justify-between gap-2 hover:bg-[#192231] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ScIcon className="w-4 h-4 text-[#FF7A00] shrink-0" />
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium text-[#E8EDF2] truncate">
                                {sc.name}
                              </div>
                              <div className="text-[11px] text-[#8E9BAE] truncate">
                                {sc.description}
                              </div>
                            </div>
                          </div>
                          <EntityStatusBadge status={sc.status} />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tab 2: APIs do projeto */}
              {detailTab === 'apis' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#D0D7E2]">
                      APIs integradas neste projeto
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('apis')}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#FF7A00] hover:text-[#FF9F3D] cursor-pointer"
                    >
                      <span>Gerenciar APIs</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="divide-y divide-[#1C2432] rounded-xl bg-[#131924] border border-[#1F293A] overflow-hidden">
                    {activeProjectApis.map((api) => (
                      <div
                        key={api.id}
                        onClick={() => onNavigate('apis')}
                        className="p-3 flex items-center justify-between gap-2 hover:bg-[#192231] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <GitBranch className="w-4 h-4 text-[#FF7A00] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-white truncate">
                              {api.name}
                            </div>
                            <div className="text-[11px] font-mono text-[#8E9BAE] truncate">
                              {api.baseUrl}
                            </div>
                          </div>
                        </div>
                        <EntityStatusBadge status={api.status} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 3: Atividade recente */}
              {detailTab === 'activity' && (
                <div className="divide-y divide-[#1C2432] rounded-xl bg-[#131924] border border-[#1F293A] p-3 text-[12px]">
                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
                      <span className="text-[#C4CDD8] truncate">
                        Mock{' '}
                        <span className="text-white font-medium">
                          &quot;identidade_aprovada&quot;
                        </span>{' '}
                        atualizado
                      </span>
                    </div>
                    <span className="text-[11px] text-[#8E9BAE] shrink-0">
                      há 5 min
                    </span>
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <PlusCircle className="w-4 h-4 text-[#22C55E] shrink-0" />
                      <span className="text-[#C4CDD8] truncate">
                        Novo Mock{' '}
                        <span className="text-white font-medium">
                          &quot;identidade_reprovada&quot;
                        </span>{' '}
                        criado
                      </span>
                    </div>
                    <span className="text-[11px] text-[#8E9BAE] shrink-0">
                      há 12 min
                    </span>
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <PlayCircle className="w-4 h-4 text-[#D0D7E2] shrink-0" />
                      <span className="text-[#C4CDD8] truncate">
                        Cenário{' '}
                        <span className="text-white font-medium">
                          &quot;cenario_compra_sucesso&quot;
                        </span>{' '}
                        ativado
                      </span>
                    </div>
                    <span className="text-[11px] text-[#8E9BAE] shrink-0">
                      há 28 min
                    </span>
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Pencil className="w-4 h-4 text-[#D0D7E2] shrink-0" />
                      <span className="text-[#C4CDD8] truncate">
                        Integração{' '}
                        <span className="text-white font-medium">
                          &quot;E-commerce → Cliente&quot;
                        </span>{' '}
                        alterada
                      </span>
                    </div>
                    <span className="text-[11px] text-[#8E9BAE] shrink-0">
                      há 1 h
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Drawer Footer Action */}
            <div className="pt-4 border-t border-[#1E2736] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelectedProjectId(null)}
                className="px-4 py-2 rounded-lg bg-[#161E2B] hover:bg-[#1E293B] border border-[#283548] text-xs font-medium text-white cursor-pointer"
              >
                Fechar painel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectProjectContext(activeProject.id);
                  onNavigate('scenarios');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-[#FF850A] to-[#F26700] text-white font-semibold text-xs cursor-pointer"
              >
                <span>Abrir Cenários do Projeto</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Create / Edit Project Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 p-4 pt-[5vh] overflow-y-auto">
          <div className="w-full max-w-lg rounded-[12px] bg-[#131822] border border-[#263142] shadow-2xl overflow-hidden mb-8">
            <div className="px-5 py-4 bg-[#0D1118] border-b border-[#222C3B] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                {editingProject ? 'Editar Projeto' : 'Novo Projeto'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-[#8E9BAE] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleFormSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                  Nome do Projeto *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: E-commerce"
                  className="w-full px-3 py-2 rounded-[8px] bg-[#0B0E14] border border-[#242E3D] focus:border-[#FF7A00] text-xs text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                  Descrição
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Cenários de compra, checkout, cliente e pagamento."
                  className="w-full px-3 py-2 rounded-[8px] bg-[#0B0E14] border border-[#242E3D] focus:border-[#FF7A00] text-xs text-white outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(
                        e.target.value as 'Ativo' | 'Pausado' | 'Inativo' | 'Arquivado'
                      )
                    }
                    className="w-full px-3 py-2 rounded-[8px] bg-[#0B0E14] border border-[#242E3D] text-xs text-white outline-none"
                  >
                    <option value="Ativo">Ativo</option>
                    <option value="Pausado">Pausado</option>
                    <option value="Inativo">Inativo</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                    Tags
                  </label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="ecommerce, checkout"
                    className="w-full px-3 py-2 rounded-[8px] bg-[#0B0E14] border border-[#242E3D] text-xs text-white outline-none"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#222C3B] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-[8px] bg-[#1A2230] border border-[#2A3546] text-xs text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-[8px] bg-gradient-to-r from-[#FF850A] to-[#F26700] text-white font-semibold text-xs cursor-pointer"
                >
                  Salvar Projeto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
