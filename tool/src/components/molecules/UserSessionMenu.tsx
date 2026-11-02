import React, { useState, useRef, useEffect } from 'react';
import { ShieldCheck, LogOut, KeyRound, ChevronDown, UserCheck, Settings2 } from 'lucide-react';
import type { SsoUser } from '../../types';
import { SsoProviderIcon } from '../atoms/SsoProviderIcon';

interface UserSessionMenuProps {
  currentUser: SsoUser | null;
  onOpenSsoModal: (initialTab?: 'login' | 'claims' | 'config') => void;
  onLogout: () => void;
}

export const UserSessionMenu: React.FC<UserSessionMenuProps> = ({
  currentUser,
  onOpenSsoModal,
  onLogout,
}) => {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!currentUser) {
    return (
      <button
        type="button"
        onClick={() => onOpenSsoModal('login')}
        className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-100 bg-slate-900 border border-slate-700 hover:border-blue-500/60 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
      >
        <KeyRound className="w-3.5 h-3.5 text-blue-400" />
        <span>Entrar com SSO</span>
      </button>
    );
  }

  const initials = currentUser.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2.5 pl-2.5 pr-3 py-1.5 bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 rounded-lg transition-colors cursor-pointer"
      >
        <div className="w-6 h-6 rounded-md bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-[11px] font-bold text-blue-300">
          {initials}
        </div>
        <div className="hidden sm:flex flex-col items-start text-left">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-100 leading-none">
              {currentUser.name}
            </span>
            <SsoProviderIcon provider={currentUser.provider} className="w-3 h-3" />
          </div>
          <span className="text-[10px] font-mono text-emerald-400 leading-none mt-1">
            {currentUser.role}
          </span>
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-4 z-50">
          <div className="flex items-start gap-3 pb-3 border-b border-slate-800">
            <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-xs font-bold text-blue-300 shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-100 truncate">{currentUser.name}</p>
              <p className="text-[11px] text-slate-400 font-mono truncate">{currentUser.email}</p>
              <div className="flex items-center gap-2 mt-1.5 text-[10px] font-mono">
                <span className="text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  {currentUser.protocol}
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-blue-400">{currentUser.providerName}</span>
              </div>
            </div>
          </div>

          <div className="py-2.5 border-b border-slate-800 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Role RBAC:</span>
              <span className="font-mono font-semibold text-slate-200">{currentUser.role}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Tenant ID:</span>
              <span className="font-mono text-slate-300">{currentUser.tenantId}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Grupos IdP:</span>
              <span className="font-mono text-slate-400 truncate max-w-[170px]">
                {currentUser.groups.join(', ')}
              </span>
            </div>
          </div>

          <div className="pt-2.5 space-y-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenSsoModal('claims');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-slate-300 hover:text-white hover:bg-slate-800/80 rounded-lg transition-colors cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 text-blue-400" />
              <span>Inspecionar Token OIDC / SAML Claims</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenSsoModal('config');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-slate-300 hover:text-white hover:bg-slate-800/80 rounded-lg transition-colors cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5 text-slate-400" />
              <span>Configurar Provedores SSO (IdP)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenSsoModal('login');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-slate-300 hover:text-white hover:bg-slate-800/80 rounded-lg transition-colors cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <span>Trocar Conta / Provedor SSO</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Encerrar Sessão SSO</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
