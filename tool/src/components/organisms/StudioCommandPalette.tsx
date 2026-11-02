import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Command,
  Compass,
  CornerDownLeft,
  Folder,
  GitBranch,
  History,
  Home,
  Layers,
  Search,
  Settings,
  Share2,
  Users,
  X,
} from 'lucide-react';
import type {
  StudioApi,
  StudioMock,
  StudioNavSection,
  StudioProject,
  StudioScenario,
  StudioUserRole,
} from '../../types';
import {
  EntityStatusBadge,
  HttpMethodBadge,
} from '../atoms/StudioBadges';

type PaletteCategory = 'ALL' | 'PROJECTS' | 'APIS' | 'SCENARIOS' | 'MOCKS' | 'NAVIGATION';

interface PaletteItem {
  id: string;
  category: Exclude<PaletteCategory, 'ALL'>;
  title: string;
  subtitle: string;
  keywords: string;
  badgeText?: string;
  status?: string;
  method?: StudioMock['method'];
  httpStatus?: number;
  projectName?: string;
  onSelect: () => void;
}

interface StudioCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  projects: StudioProject[];
  apis: StudioApi[];
  scenarios: StudioScenario[];
  mocks: StudioMock[];
  currentUserRole?: StudioUserRole;
  onJumpToProject: (projectId: string) => void;
  onJumpToApi: (apiId: string, projectId: string) => void;
  onJumpToScenario: (scenarioId: string, projectId: string) => void;
  onJumpToMock: (mock: StudioMock) => void;
  onNavigateSection: (section: StudioNavSection) => void;
}

export const StudioCommandPalette: React.FC<StudioCommandPaletteProps> = ({
  isOpen,
  onClose,
  projects,
  apis,
  scenarios,
  mocks,
  currentUserRole = 'Owner',
  onJumpToProject,
  onJumpToApi,
  onJumpToScenario,
  onJumpToMock,
  onNavigateSection,
}) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<PaletteCategory>('ALL');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveCategory('ALL');
      setActiveIndex(0);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
    }
  }, [isOpen]);

  const projectMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) {
      map.set(p.id, p.name);
    }
    return map;
  }, [projects]);

  const scenarioMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of scenarios) {
      map.set(s.id, s.name);
    }
    return map;
  }, [scenarios]);

  const allItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [];

    // 1. Projects
    for (const prj of projects) {
      const prjApisCount = apis.filter((a) => a.projectId === prj.id).length;
      const prjScenariosCount = scenarios.filter(
        (s) => s.projectId === prj.id
      ).length;
      items.push({
        id: `prj:${prj.id}`,
        category: 'PROJECTS',
        title: prj.name,
        subtitle: prj.description || `Projeto ${prj.id}`,
        keywords: `${prj.name} ${prj.id} ${prj.description} ${(prj.tags || []).join(' ')}`,
        badgeText: `${prjApisCount} APIs · ${prjScenariosCount} cenários`,
        status: prj.status,
        onSelect: () => {
          onJumpToProject(prj.id);
          onClose();
        },
      });
    }

    // 2. APIs
    for (const api of apis) {
      const prjName = projectMap.get(api.projectId) || 'E-commerce';
      const ob = api.onboarding;
      const doneSteps = ob
        ? [
            ob.hostConfigured,
            ob.accessGroupStatus === 'CONCLUIDO',
            ob.sdkPrStatus === 'CONCLUIDO',
            ob.releaseStatus === 'CONCLUIDO',
          ].filter(Boolean).length
        : 4;
      items.push({
        id: `api:${api.id}`,
        category: 'APIS',
        title: api.name,
        subtitle: `${api.baseUrl} — ${api.description || ''}`,
        keywords: `${api.name} ${api.id} ${api.baseUrl} ${prjName} ${api.description} ${
          ob?.sdkLanguage || ''
        } ${ob?.accessGroupProvider || ''}`,
        badgeText: `${doneSteps}/4 etapas`,
        projectName: prjName,
        status: api.status,
        onSelect: () => {
          onJumpToApi(api.id, api.projectId);
          onClose();
        },
      });
    }

    // 3. Scenarios
    for (const sc of scenarios) {
      const prjName = projectMap.get(sc.projectId) || 'E-commerce';
      items.push({
        id: `scn:${sc.id}`,
        category: 'SCENARIOS',
        title: sc.name,
        subtitle: sc.description || `Cenário em ${prjName}`,
        keywords: `${sc.name} ${sc.id} ${sc.description} ${prjName} ${sc.environment} ${(
          sc.tags || []
        ).join(' ')}`,
        badgeText: `${sc.environment} · ${(sc.integrations || []).length} integrações`,
        projectName: prjName,
        status: sc.status,
        onSelect: () => {
          onJumpToScenario(sc.id, sc.projectId);
          onClose();
        },
      });
    }

    // 4. Mocks
    for (const mck of mocks) {
      const scName = scenarioMap.get(mck.scenarioId) || mck.scenarioId;
      const prjName = projectMap.get(mck.projectId) || 'E-commerce';
      items.push({
        id: `mck:${mck.id}`,
        category: 'MOCKS',
        title: mck.name,
        subtitle: `${mck.endpoint} · Cenário: ${scName}`,
        keywords: `${mck.name} ${mck.id} ${mck.endpoint} ${mck.method} ${scName} ${prjName} ${(
          mck.tags || []
        ).join(' ')}`,
        method: mck.method,
        httpStatus: mck.response.status,
        projectName: prjName,
        status: mck.status,
        onSelect: () => {
          onJumpToMock(mck);
          onClose();
        },
      });
    }

    // 5. Quick Navigation Sections
    const navSections: Array<{
      id: StudioNavSection;
      label: string;
      desc: string;
      adminOnly?: boolean;
    }> = [
      {
        id: 'dashboard',
        label: 'Dashboard Geral',
        desc: 'Visão executiva de projetos, APIs, cenários e execuções recentes',
      },
      {
        id: 'projects',
        label: 'Todos os Projetos',
        desc: 'Gerenciar projetos e visualizar detalhes no painel lateral',
      },
      {
        id: 'apis',
        label: 'APIs & Prontidão do SDK',
        desc: 'Monitorar status das APIs, Access Group, PR do SDK e Releases',
      },
      {
        id: 'scenarios',
        label: 'Cenários de Teste',
        desc: 'Configurar fluxos de integração, mocks e executar testes',
      },
      {
        id: 'mocks',
        label: 'Catálogo de Mocks',
        desc: 'Gerenciar regras de matching, payloads, headers, delay e TTL',
      },
      {
        id: 'match-inspector',
        label: 'Match Inspector',
        desc: 'Simular requisições e inspecionar pontuação das regras de matching',
      },
      {
        id: 'request-history',
        label: 'Histórico de Execuções',
        desc: 'Auditar chamadas de entrada, integrações mockadas e chamadas reais',
      },
      {
        id: 'users',
        label: 'Gestão de Usuários & Convites',
        desc: 'Controle de acesso RBAC (Owner, Admin, Member)',
        adminOnly: true,
      },
      {
        id: 'settings',
        label: 'Configurações (Host da API de Mock)',
        desc: 'Definir o Host da API de Mock utilizado pela plataforma',
        adminOnly: true,
      },
    ];

    for (const nav of navSections) {
      if (
        nav.adminOnly &&
        currentUserRole !== 'Owner' &&
        currentUserRole !== 'Admin'
      ) {
        continue;
      }
      items.push({
        id: `nav:${nav.id}`,
        category: 'NAVIGATION',
        title: nav.label,
        subtitle: nav.desc,
        keywords: `ir para navegar ${nav.label} ${nav.desc} ${nav.id}`,
        badgeText: 'Seção',
        onSelect: () => {
          onNavigateSection(nav.id);
          onClose();
        },
      });
    }

    return items;
  }, [
    projects,
    apis,
    scenarios,
    mocks,
    projectMap,
    scenarioMap,
    currentUserRole,
    onJumpToProject,
    onJumpToApi,
    onJumpToScenario,
    onJumpToMock,
    onNavigateSection,
    onClose,
  ]);

  const filteredItems = useMemo(() => {
    const cleanQuery = query.trim().toLowerCase();
    const tokens = cleanQuery ? cleanQuery.split(/\s+/) : [];

    return allItems.filter((item) => {
      if (activeCategory !== 'ALL' && item.category !== activeCategory) {
        return false;
      }
      if (tokens.length === 0) return true;
      const haystack = `${item.title} ${item.subtitle} ${item.keywords}`.toLowerCase();
      return tokens.every((tk) => haystack.includes(tk));
    });
  }, [allItems, activeCategory, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, activeCategory]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length > 0 ? (prev + 1) % filteredItems.length : 0
        );
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length > 0
            ? (prev - 1 + filteredItems.length) % filteredItems.length
            : 0
        );
        return;
      }
      if (e.key === 'Enter' && filteredItems[activeIndex]) {
        e.preventDefault();
        filteredItems[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredItems, activeIndex, onClose]);

  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-palette-index="${activeIndex}"]`
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  if (!isOpen) return null;

  const categoryTabs: Array<{
    id: PaletteCategory;
    label: string;
    count: number;
  }> = [
    { id: 'ALL', label: 'Todos', count: allItems.length },
    { id: 'PROJECTS', label: 'Projetos', count: projects.length },
    { id: 'APIS', label: 'APIs', count: apis.length },
    { id: 'SCENARIOS', label: 'Cenários', count: scenarios.length },
    { id: 'MOCKS', label: 'Mocks', count: mocks.length },
    {
      id: 'NAVIGATION',
      label: 'Telas',
      count: allItems.filter((i) => i.category === 'NAVIGATION').length,
    },
  ];

  const renderCategoryIcon = (category: PaletteItem['category']) => {
    switch (category) {
      case 'PROJECTS':
        return <Folder className="w-4 h-4 text-[#FF7A00] shrink-0" />;
      case 'APIS':
        return <GitBranch className="w-4 h-4 text-[#38BDF8] shrink-0" />;
      case 'SCENARIOS':
        return <Share2 className="w-4 h-4 text-[#4ADE80] shrink-0" />;
      case 'MOCKS':
        return <Layers className="w-4 h-4 text-[#FFB366] shrink-0" />;
      case 'NAVIGATION':
      default:
        return <Compass className="w-4 h-4 text-[#94A0AE] shrink-0" />;
    }
  };

  const renderCategoryLabel = (category: PaletteItem['category']) => {
    switch (category) {
      case 'PROJECTS':
        return 'Projeto';
      case 'APIS':
        return 'API';
      case 'SCENARIOS':
        return 'Cenário';
      case 'MOCKS':
        return 'Mock';
      case 'NAVIGATION':
      default:
        return 'Ir para';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[9vh] px-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-[3px] transition-opacity"
        onClick={onClose}
      />

      {/* Command Palette Dialog */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Busca Global do API Mock Studio"
        className="relative z-10 w-full max-w-[680px] rounded-[14px] bg-[#11161F] border border-[#283446] shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col"
      >
        {/* Top Search Input Bar */}
        <div className="px-4 py-3.5 bg-[#0D1118] border-b border-[#1E2736] flex items-center gap-3">
          <Search className="w-4 h-4 text-[#FF7A00] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar qualquer API, projeto, cenário, mock ou tela..."
            className="flex-1 bg-transparent text-[14px] text-white placeholder-[#7F8C9F] outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 rounded hover:bg-[#1A2230] text-[#8E9BAE] hover:text-white cursor-pointer"
              title="Limpar busca"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-0.5 rounded bg-[#161D29] border border-[#263244] text-[11px] font-mono text-[#94A0AE] hover:text-white cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="px-4 py-2 bg-[#0F141D] border-b border-[#1C2534] flex items-center gap-1.5 overflow-x-auto">
          {categoryTabs.map((tab) => {
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#FF7A00] text-[#0B0E14] font-bold'
                    : 'bg-[#151C28] text-[#9BA6B5] hover:text-white border border-[#222D3D]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    active
                      ? 'bg-black/25 text-white'
                      : 'bg-[#0D1118] text-[#8E9BAE]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Results List */}
        <div
          ref={listRef}
          className="max-h-[420px] overflow-y-auto divide-y divide-[#18202D] p-2"
        >
          {filteredItems.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2">
              <div className="text-sm font-semibold text-white">
                Nenhum resultado encontrado para &ldquo;{query}&rdquo;
              </div>
              <p className="text-xs text-[#8E9BAE]">
                Tente buscar pelo nome da API (ex: Pagamentos), projeto (ex: E-commerce), cenário ou endpoint.
              </p>
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <div
                  key={item.id}
                  data-palette-index={idx}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.onSelect}
                  className={`px-3.5 py-2.5 rounded-[10px] flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#2D1A0E] via-[#1F1816] to-[#151C28] border border-[#FF7A00]/50'
                      : 'hover:bg-[#151C28] border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#161E2B] border border-[#253144] flex items-center justify-center shrink-0">
                      {renderCategoryIcon(item.category)}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-mono uppercase tracking-wider bg-[#182130] text-[#9BA6B5] border border-[#263246]">
                          {renderCategoryLabel(item.category)}
                        </span>
                        {item.method && (
                          <HttpMethodBadge method={item.method} neutral />
                        )}
                        <span className="text-[13px] font-bold text-white truncate">
                          {item.title}
                        </span>
                        {item.projectName && (
                          <span className="text-[11px] text-[#FFB366] font-medium">
                            · {item.projectName}
                          </span>
                        )}
                      </div>
                      <div className="text-[12px] text-[#94A0AE] truncate mt-0.5 font-mono">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.badgeText && (
                      <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-[#151D29] border border-[#243044] text-[11px] font-mono text-[#C4CDD8]">
                        {item.badgeText}
                      </span>
                    )}
                    {item.status && (
                      <EntityStatusBadge status={item.status} showDot />
                    )}
                    <ArrowRight
                      className={`w-4 h-4 transition-transform ${
                        isSelected
                          ? 'text-[#FF7A00] translate-x-0.5'
                          : 'text-[#475569]'
                      }`}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Keyboard Hints */}
        <div className="px-4 py-2.5 bg-[#0B0E14] border-t border-[#1E2736] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8E9BAE]">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-[#161D29] border border-[#263244] font-mono text-[10px] text-[#C4CDD8]">
                ↑↓
              </kbd>
              <span>Navegar</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-[#161D29] border border-[#263244] font-mono text-[10px] text-[#C4CDD8] inline-flex items-center">
                <CornerDownLeft className="w-2.5 h-2.5 mr-0.5" /> Enter
              </kbd>
              <span>Abrir item selecionado</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-[#161D29] border border-[#263244] font-mono text-[10px] text-[#C4CDD8]">
                ESC
              </kbd>
              <span>Fechar</span>
            </span>
          </div>

          <div className="inline-flex items-center gap-1 text-[#9BA6B5]">
            <Command className="w-3 h-3 text-[#FF7A00]" />
            <span>Atalho global:</span>
            <strong className="text-white font-mono">Ctrl + K</strong>
          </div>
        </div>
      </div>
    </div>
  );
};
