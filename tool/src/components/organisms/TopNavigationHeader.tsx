import React from 'react';
import type { ActiveSection, SsoUser } from '../../types';
import { UserSessionMenu } from '../molecules/UserSessionMenu';

interface TopNavigationHeaderProps {
  activeSection: ActiveSection;
  onSelectSection: (section: ActiveSection) => void;
  onNewMockClick: () => void;
  currentUser: SsoUser | null;
  onOpenSsoModal: (initialTab?: 'login' | 'claims' | 'config') => void;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveSection; label: string; mobileLabel: string }> = [
  { id: 'scenarios', label: 'Scenarios', mobileLabel: 'Scenarios' },
  { id: 'mocks', label: 'Mock Registry', mobileLabel: 'Mock Registry' },
  { id: 'simulator', label: 'Resolution Simulator', mobileLabel: 'Simulator' },
  { id: 'monorepo', label: 'SDKs', mobileLabel: 'SDKs' },
  { id: 'observability', label: 'Observability', mobileLabel: 'Observability' },
];

export const TopNavigationHeader: React.FC<TopNavigationHeaderProps> = ({
  activeSection,
  onSelectSection,
  onNewMockClick,
  currentUser,
  onOpenSsoModal,
  onLogout,
}) => {
  return (
    <>
      <header className="flex items-center justify-between gap-8 px-6 py-4 border-b border-slate-800 bg-slate-950 sticky top-0 z-30">
        <a
          href="#scenarios"
          onClick={(e) => {
            e.preventDefault();
            onSelectSection('scenarios');
          }}
          className="text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
        >
          Scenario Mocking Platform
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                onSelectSection(item.id);
              }}
              className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                activeSection === item.id ? 'text-slate-100 border-b-2 border-blue-500' : ''
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onNewMockClick}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            New Mock Definition
          </button>

          <UserSessionMenu
            currentUser={currentUser}
            onOpenSsoModal={onOpenSsoModal}
            onLogout={onLogout}
          />
        </div>
      </header>

      <div className="flex md:hidden items-center gap-2 px-4 py-2 border-b border-slate-800 overflow-x-auto bg-slate-900/60">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectSection(item.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              activeSection === item.id
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {item.mobileLabel}
          </button>
        ))}
      </div>
    </>
  );
};

