import React, { useState } from 'react';
import {
  Mail,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  StudioProject,
  StudioUserRole,
  WorkspaceInvitation,
  WorkspaceMember,
} from '../types';
import { EntityStatusBadge } from '../components/atoms/StudioBadges';

interface StudioUsersPageProps {
  users: WorkspaceMember[];
  invitations: WorkspaceInvitation[];
  projects: StudioProject[];
  currentUserRole: StudioUserRole;
  onUpdateUser: (userId: string, patch: Partial<WorkspaceMember>) => Promise<void>;
  onDeleteUser: (userId: string) => Promise<void>;
  onCreateInvitation: (inv: Partial<WorkspaceInvitation>) => Promise<void>;
  onDeleteInvitation: (invId: string) => Promise<void>;
}

export const StudioUsersPage: React.FC<StudioUsersPageProps> = ({
  users,
  invitations,
  projects,
  currentUserRole,
  onUpdateUser,
  onDeleteUser,
  onCreateInvitation,
  onDeleteInvitation,
}) => {
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<StudioUserRole>('Member');
  const [inviteProjects, setInviteProjects] = useState<string[]>([
    projects[0]?.id || 'prj_checkout_core',
  ]);

  const toggleProjectInInvite = (projectId: string) => {
    setInviteProjects((prev) =>
      prev.includes(projectId)
        ? prev.filter((id) => id !== projectId)
        : [...prev, projectId]
    );
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    await onCreateInvitation({
      email: inviteEmail.trim(),
      role: inviteRole,
      projectIds: inviteProjects,
    });
    setInviteEmail('');
    setShowInviteModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-[#E8EDF2] tracking-tight">
              Users &amp; Permissões
            </h1>
            <span className="px-2.5 py-0.5 rounded bg-[#FF7A00]/15 border border-[#FF7A00]/35 font-mono text-xs text-[#FF9F3D]">
              Visível apenas para Owner e Admin (Atual: {currentUserRole})
            </span>
          </div>
          <p className="text-sm text-[#94A0AE] mt-1">
            Gerencie usuários da plataforma, perfis de acesso (Owner, Admin, Member), convites pendentes e permissões por projeto.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowInviteModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[6px] bg-[#FF7A00] hover:bg-[#FF9F3D] text-[#0B0E13] font-semibold text-xs transition-colors cursor-pointer"
        >
          <UserPlus className="w-4 h-4 stroke-[2.2]" />
          <span>Convidar Usuário</span>
        </button>
      </div>

      {/* Profiles Explanation Bar (Section 12.2) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-[6px] bg-[#151B23] border border-[#2A3440]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold text-[#FF9F3D]">Owner</span>
            <ShieldCheck className="w-4 h-4 text-[#FF7A00]" />
          </div>
          <p className="text-xs text-[#94A0AE] mt-1.5">
            Controle total da plataforma, configurações do Host da API de Mock, usuários, projetos, cenários e mocks.
          </p>
        </div>

        <div className="p-4 rounded-[6px] bg-[#151B23] border border-[#2A3440]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold text-[#E8EDF2]">Admin</span>
            <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
          </div>
          <p className="text-xs text-[#94A0AE] mt-1.5">
            Gerencia usuários, convites, projetos, APIs, cenários e mocks, além das configurações da API de Mock.
          </p>
        </div>

        <div className="p-4 rounded-[6px] bg-[#151B23] border border-[#2A3440]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold text-[#94A0AE]">Member</span>
            <ShieldCheck className="w-4 h-4 text-[#94A0AE]" />
          </div>
          <p className="text-xs text-[#94A0AE] mt-1.5">
            Opera cenários, mocks, testes e inspeções nos projetos autorizados. Não visualiza o módulo Users.
          </p>
        </div>
      </div>

      {/* Users Table (Section 12.1) */}
      <div className="rounded-[6px] bg-[#151B23] border border-[#2A3440] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#2A3440] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#E8EDF2]">
            Usuários do Workspace ({users.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#2A3440] bg-[#0B0E13]/60 text-[11px] font-semibold uppercase tracking-wider text-[#94A0AE]">
                <th className="py-3 px-4">Nome</th>
                <th className="py-3 px-4">E-mail</th>
                <th className="py-3 px-4">Perfil</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Projetos com Acesso</th>
                <th className="py-3 px-4">Último Acesso</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A3440] text-xs">
              {users.map((usr) => (
                <tr key={usr.id} className="hover:bg-[#1C2530]/60">
                  <td className="py-3.5 px-4 font-semibold text-[#E8EDF2]">
                    {usr.name}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[#94A0AE]">
                    {usr.email}
                  </td>
                  <td className="py-3.5 px-4">
                    <select
                      value={usr.role}
                      onChange={(e) =>
                        onUpdateUser(usr.id, {
                          role: e.target.value as StudioUserRole,
                        })
                      }
                      className="px-2.5 py-1 rounded-[4px] bg-[#0B0E13] border border-[#2A3440] font-mono text-xs text-[#E8EDF2] outline-none"
                    >
                      <option value="Owner">Owner</option>
                      <option value="Admin">Admin</option>
                      <option value="Member">Member</option>
                    </select>
                  </td>
                  <td className="py-3.5 px-4">
                    <EntityStatusBadge status={usr.status} />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex flex-wrap gap-1">
                      {usr.projectIds.map((pid) => {
                        const prj = projects.find((p) => p.id === pid);
                        return (
                          <span
                            key={pid}
                            className="px-2 py-0.5 rounded bg-[#0B0E13] border border-[#2A3440] text-[11px] text-[#E8EDF2]"
                          >
                            {prj?.name || pid}
                          </span>
                        );
                      })}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-[#94A0AE]">
                    {new Date(usr.lastAccessAt).toLocaleString('pt-BR')}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateUser(usr.id, {
                            status: usr.status === 'Ativo' ? 'Inativo' : 'Ativo',
                          })
                        }
                        className="px-2.5 py-1 rounded bg-[#1C2530] hover:bg-[#2A3440] border border-[#2A3440] text-[11px] text-[#E8EDF2] cursor-pointer"
                      >
                        {usr.status === 'Ativo' ? 'Desativar' : 'Ativar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteUser(usr.id)}
                        className="p-1.5 rounded text-[#94A0AE] hover:text-[#EF4444] cursor-pointer"
                        title="Remover acesso"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pending Invitations (Section 12.3) */}
      <div className="rounded-[6px] bg-[#151B23] border border-[#2A3440] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#2A3440] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#E8EDF2]">
            Convites Pendentes ({invitations.length})
          </h2>
        </div>
        <div className="divide-y divide-[#2A3440]">
          {invitations.map((inv) => (
            <div
              key={inv.id}
              className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#FF7A00]" />
                <div>
                  <div className="font-mono font-semibold text-[#E8EDF2]">
                    {inv.email}
                  </div>
                  <div className="text-[11px] text-[#94A0AE]">
                    Convidado por {inv.invitedBy} · Perfil: {inv.role}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <EntityStatusBadge status={inv.status} />
                <button
                  type="button"
                  onClick={() => onDeleteInvitation(inv.id)}
                  className="px-2.5 py-1 rounded bg-[#0B0E13] hover:bg-[#EF4444]/15 border border-[#2A3440] text-xs text-[#94A0AE] hover:text-[#EF4444] cursor-pointer"
                >
                  Cancelar Convite
                </button>
              </div>
            </div>
          ))}
          {invitations.length === 0 && (
            <div className="p-6 text-center text-xs text-[#94A0AE]">
              Nenhum convite pendente no momento.
            </div>
          )}
        </div>
      </div>

      {/* Invite User Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 p-4 pt-[5vh] overflow-y-auto">
          <div className="w-full max-w-md rounded-[8px] bg-[#151B23] border border-[#2A3440] shadow-2xl overflow-hidden mb-8">
            <div className="px-5 py-4 bg-[#0B0E13] border-b border-[#2A3440] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#E8EDF2]">
                Convidar Usuário para o Workspace
              </h2>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="text-[#94A0AE] hover:text-[#E8EDF2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleInviteSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#94A0AE] mb-1">
                  E-mail Corporativo *
                </label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="engenheiro@empresa.com"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] text-xs text-[#E8EDF2] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A0AE] mb-1">
                  Perfil de Acesso (Role)
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) =>
                    setInviteRole(e.target.value as StudioUserRole)
                  }
                  className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] text-xs text-[#E8EDF2] outline-none"
                >
                  <option value="Member">Member</option>
                  <option value="Admin">Admin</option>
                  <option value="Owner">Owner</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                  Projetos com Acesso Autorizado
                </label>
                <div className="space-y-1.5 p-3 rounded-[6px] bg-[#0B0E13] border border-[#2A3440]">
                  {projects.map((p) => (
                    <label
                      key={p.id}
                      className="flex items-center gap-2 text-xs text-[#E8EDF2] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={inviteProjects.includes(p.id)}
                        onChange={() => toggleProjectInInvite(p.id)}
                        className="accent-[#FF7A00]"
                      />
                      <span>{p.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#2A3440] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-2 rounded-[6px] bg-[#1C2530] border border-[#2A3440] text-xs text-[#E8EDF2] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-[6px] bg-[#FF7A00] hover:bg-[#FF9F3D] text-[#0B0E13] font-semibold text-xs cursor-pointer"
                >
                  Enviar Convite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
