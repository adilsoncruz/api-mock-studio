import React from 'react';
import type { ActiveSection, SsoUser } from '../../types';
import { TopNavigationHeader } from '../organisms/TopNavigationHeader';
import { ContextHeroBanner } from '../organisms/ContextHeroBanner';

interface ControlPlaneTemplateProps {
  activeSection: ActiveSection;
  onSelectSection: (section: ActiveSection) => void;
  onNewMockClick: () => void;
  scenariosCount: number;
  mocksCount: number;
  integrationsCount: number;
  currentUser: SsoUser | null;
  onOpenSsoModal: (initialTab?: 'login' | 'claims' | 'config') => void;
  onLogout: () => void;
  children: React.ReactNode;
  modals?: React.ReactNode;
}

export const ControlPlaneTemplate: React.FC<ControlPlaneTemplateProps> = ({
  activeSection,
  onSelectSection,
  onNewMockClick,
  scenariosCount,
  mocksCount,
  integrationsCount,
  currentUser,
  onOpenSsoModal,
  onLogout,
  children,
  modals,
}) => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <TopNavigationHeader
        activeSection={activeSection}
        onSelectSection={onSelectSection}
        onNewMockClick={onNewMockClick}
        currentUser={currentUser}
        onOpenSsoModal={onOpenSsoModal}
        onLogout={onLogout}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-8">
        <ContextHeroBanner
          activeSection={activeSection}
          scenariosCount={scenariosCount}
          mocksCount={mocksCount}
          integrationsCount={integrationsCount}
        />

        {children}
      </main>

      {modals}
    </div>
  );
};

