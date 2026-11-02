import React, { useState } from 'react';
import {
  Bell,
  Box,
  ChevronDown,
  Compass,
  Folder,
  GitBranch,
  History,
  Home,
  Layers,
  LogOut,
  Search,
  Settings,
  Share2,
  Shield,
  Users,
} from 'lucide-react';
import type {
  SsoUser,
  StudioNavSection,
  StudioProject,
  StudioUserRole,
} from '../../types';
import { AmRibbonLogo } from '../atoms/AmRibbonLogo';

interface StudioAppShellProps {
  activeSection: StudioNavSection;
  onSelectSection: (section: StudioNavSection) => void;
  currentUser: SsoUser | null;
  currentUserRole: StudioUserRole;
  onChangeUserRole: (role: StudioUserRole) => void;
  projects: StudioProject[];
  selectedProjectId: string;
  onSelectProjectId: (projectId: string) => void;
  counts: {
    projects: number;
    apis: number;
    scenarios: number;
    mocks: number;
    history: number;
    users: number;
  };
  onOpenNewMock: () => void;
  onOpenCommandPalette?: () => void;
  onOpenSsoModal: () => void;
  onLogout: () => void;
  children: React.ReactNode;
  modals?: React.ReactNode;
}

export const StudioAppShell: React.FC<StudioAppShellProps> = ({
  activeSection,
  onSelectSection,
  currentUser,
  currentUserRole,
  onChangeUserRole,
  projects,
  selectedProjectId,
  onSelectProjectId,
  counts,
  onOpenCommandPalette,
  onOpenSsoModal,
  onLogout,
  children,
  modals,
}) => {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const activeProject = projects.find((p) => p.id === selectedProjectId);

  const navItems: Array<{
    id: StudioNavSection;
    label: string;
    icon: React.FC<{ className?: string }>;
    adminOnly?: boolean;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'projects', label: 'Projetos', icon: Folder },
    { id: 'apis', label: 'APIs', icon: GitBranch },
    { id: 'scenarios', label: 'Cenários', icon: Share2 },
    { id: 'mocks', label: 'Mocks', icon: Layers },
    { id: 'match-inspector', label: 'Match Inspector', icon: Compass },
    { id: 'request-history', label: 'Histórico', icon: History },
    { id: 'users', label: 'Usuários', icon: Users, adminOnly: true },
    { id: 'settings', label: 'Configurações', icon: Settings, adminOnly: true },
  ];

  const visibleNavItems = navItems.filter((item) => {
    if (!item.adminOnly) return true;
    return currentUserRole === 'Owner' || currentUserRole === 'Admin';
  });

  return (
    <div className="min-h-screen bg-[#080B0F] text-[#E8EDF2] flex flex-col font-sans select-none">
      <div className="flex flex-1 min-h-screen overflow-hidden">
        {/* Left Sidebar matching screenshots (`dashboard.png`, `projects.png`, etc.) */}
        <aside className="w-[215px] shrink-0 bg-[#080A0E] border-r border-[#1B232E] flex flex-col justify-between relative overflow-hidden">
          {/* Fiery orange/amber ambient glow at bottom-left of sidebar */}
          <div
            className="pointer-events-none absolute -bottom-12 -left-10 w-[260px] h-[250px] opacity-85"
            style={{
              background:
                'radial-gradient(circle at 25% 85%, rgba(255, 138, 0, 0.72) 0%, rgba(230, 81, 0, 0.38) 38%, rgba(8, 10, 14, 0) 72%)',
              filter: 'blur(12px)',
            }}
          />
          <div
            className="pointer-events-none absolute bottom-16 -left-6 w-[240px] h-[90px] -rotate-12 opacity-75"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,165,50,0.65) 0%, rgba(255,102,0,0.28) 60%, transparent 100%)',
              filter: 'blur(10px)',
            }}
          />

          {/* Top Brand + Nav Links */}
          <div className="relative z-10">
            <div className="h-[72px] px-4 pt-2 pb-1 flex items-center">
              <AmRibbonLogo variant="dark" size="md" />
            </div>

            <nav className="px-2.5 py-2 space-y-1">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectSection(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[13px] transition-all cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-[#C85A08] via-[#9E4506] to-[#6E2F05] text-white font-semibold border border-[#FF9F3D]/50 shadow-[0_0_20px_rgba(255,122,0,0.25)]'
                        : 'text-[#C9D1D9] hover:text-white hover:bg-[#131922] font-medium border border-transparent'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#FFB366]' : 'text-[#94A0AE]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Project & Platform Summary Card over the warm orange flame glow */}
          <div className="p-3 relative z-10">
            <div className="p-3.5 rounded-xl bg-[#11151C]/90 backdrop-blur-md border border-[#2A3340] shadow-xl space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#E8EDF2] truncate">
                  <Box className="w-3.5 h-3.5 text-[#FF9F3D] shrink-0" />
                  <span className="truncate">
                    {activeProject ? activeProject.name : 'Todos os Projetos'}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-[#FF9F3D]">
                  {counts.projects} proj
                </span>
              </div>

              <div className="text-[11px] leading-tight text-[#C9D1D9]">
                <div className="font-semibold text-[#E8EDF2]">
                  {counts.apis} APIs · {counts.scenarios} Cenários
                </div>
                <div className="text-[#94A0AE] mt-0.5">
                  {counts.mocks} mocks · {counts.history} execuções
                </div>
              </div>

              <div className="w-full h-1.5 rounded-full bg-[#232B36] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FFB347]"
                  style={{ width: '100%' }}
                />
              </div>
            </div>
          </div>
        </aside>

        {/* Right Content Area (Topbar + Main View) */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#080B0F]">
          {/* Top Header Bar */}
          <header className="h-14 px-6 bg-[#0B0E14] border-b border-[#1B232E] flex items-center justify-between gap-4 shrink-0">
            {/* Left Global Project Context Selector */}
            <div className="flex items-center gap-3">
              <div className="relative flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#11161F] border border-[#242E3C] text-xs text-[#E8EDF2] min-w-[230px]">
                <Folder className="w-3.5 h-3.5 text-[#FF9F3D] shrink-0" />
                <select
                  value={selectedProjectId}
                  onChange={(e) => onSelectProjectId(e.target.value)}
                  className="bg-transparent text-xs font-medium text-[#E8EDF2] outline-none flex-1 appearance-none cursor-pointer pr-5"
                  title="Filtrar contexto global por Projeto"
                >
                  <option value="ALL" className="bg-[#11161F] text-[#E8EDF2]">
                    Projeto: Todos os Projetos
                  </option>
                  {projects.map((prj) => (
                    <option
                      key={prj.id}
                      value={prj.id}
                      className="bg-[#11161F] text-[#E8EDF2]"
                    >
                      Projeto: {prj.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#94A0AE] pointer-events-none absolute right-2.5" />
              </div>
            </div>

            {/* Right Search, Notification, User Avatar & Dropdown */}
            <div className="flex items-center gap-3 relative">
              <button
                type="button"
                onClick={() => {
                  if (onOpenCommandPalette) {
                    onOpenCommandPalette();
                  } else {
                    onSelectSection('request-history');
                  }
                }}
                className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#0D1219] border border-[#1E2736] hover:border-[#FF7A00]/50 text-[#94A0AE] hover:text-[#E8EDF2] transition-all cursor-pointer group"
                title="Busca Global (Ctrl+K)"
              >
                <Search className="w-3.5 h-3.5 text-[#667385] group-hover:text-[#FF7A00] transition-colors" />
                <span className="text-xs font-medium hidden sm:inline">
                  Buscar projetos, APIs, cenários...
                </span>
                <kbd className="hidden md:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#151C26] border border-[#263143] text-[10px] font-mono text-[#7C899B] group-hover:border-[#FF7A00]/40 group-hover:text-[#FF9E3D]">
                  Ctrl K
                </kbd>
              </button>

              <button
                type="button"
                onClick={onOpenSsoModal}
                className="relative p-1.5 rounded-lg text-[#94A0AE] hover:text-white hover:bg-[#151C26] transition-colors cursor-pointer"
                title="Notificações e Sessão SSO"
              >
                <Bell className="w-4 h-4" />
                <span className="w-2 h-2 rounded-full bg-[#FF7A00] absolute top-1 right-1" />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className="flex items-center gap-2.5 py-1 px-2 rounded-lg hover:bg-[#151C26] transition-colors cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-full bg-[#222B38] border border-[#344154] flex items-center justify-center text-[11px] font-bold text-[#E8EDF2]">
                    AC
                  </div>
                  <span className="text-xs font-medium text-[#E8EDF2]">
                    {currentUser?.name || 'Adilson Cruz'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#94A0AE]" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-xl bg-[#121822] border border-[#283344] shadow-2xl p-2 z-50 space-y-1.5">
                    <div className="px-3 py-2 border-b border-[#222C3A]">
                      <div className="text-xs font-semibold text-white">
                        {currentUser?.name || 'Adilson Cruz'}
                      </div>
                      <div className="text-[11px] font-mono text-[#94A0AE]">
                        {currentUser?.email || 'dev@empresa.com'}
                      </div>
                    </div>

                    <div className="px-3 py-1.5">
                      <span className="block text-[10px] uppercase tracking-wider text-[#94A0AE] mb-1">
                        Simular Perfil (RBAC)
                      </span>
                      <div className="grid grid-cols-3 gap-1">
                        {(['Owner', 'Admin', 'Member'] as StudioUserRole[]).map(
                          (role) => (
                            <button
                              key={role}
                              type="button"
                              onClick={() => {
                                onChangeUserRole(role);
                                if (
                                  role === 'Member' &&
                                  (activeSection === 'users' ||
                                    activeSection === 'settings')
                                ) {
                                  onSelectSection('dashboard');
                                }
                              }}
                              className={`py-1 rounded text-[11px] font-mono cursor-pointer ${
                                currentUserRole === role
                                  ? 'bg-[#FF7A00] text-[#0B0E13] font-bold'
                                  : 'bg-[#0B0E13] text-[#94A0AE] hover:text-white'
                              }`}
                            >
                              {role}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        onOpenSsoModal();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[#E8EDF2] hover:bg-[#1B2432] cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5 text-[#FF7A00]" />
                      <span>Inspecionar Token &amp; SSO</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        onLogout();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[#F87171] hover:bg-[#2A161B] cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Ver Tela de Login / Sair</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main View Canvas */}
          <main className="flex-1 overflow-y-auto px-6 py-5">{children}</main>
        </div>
      </div>

      {modals}
    </div>
  );
};
