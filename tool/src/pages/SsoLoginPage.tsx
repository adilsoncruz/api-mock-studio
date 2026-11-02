import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  KeyRound,
  ExternalLink,
  ArrowRight,
  Lock,
  Sparkles,
  CheckCircle2,
  Unlock,
} from 'lucide-react';
import type { SsoProviderConfig, SsoProviderId, SsoUser, UserRole } from '../types';
import { SsoProviderIcon } from '../components/atoms/SsoProviderIcon';

interface SsoLoginPageProps {
  providers: SsoProviderConfig[];
  callbackUrl: string;
  onLoginSuccess: (user: SsoUser) => void;
  onBypassGuest: () => void;
}

export const SsoLoginPage: React.FC<SsoLoginPageProps> = ({
  providers,
  callbackUrl,
  onLoginSuccess,
  onBypassGuest,
}) => {
  const [emailInput, setEmailInput] = useState<string>('adilsoncruz.AC@gmail.com');
  const [selectedRole, setSelectedRole] = useState<UserRole>('PLATFORM_ADMIN');
  const [authenticatingProvider, setAuthenticatingProvider] = useState<SsoProviderId | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS' && event.data?.user) {
        setAuthenticatingProvider(null);
        onLoginSuccess(event.data.user as SsoUser);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onLoginSuccess]);

  const matchedDomainProvider = providers.find((p) => {
    const domain = emailInput.split('@')[1]?.toLowerCase();
    return domain && p.domainHint && domain.includes(p.domainHint.toLowerCase());
  });

  const handlePopupLogin = async (providerId: SsoProviderId) => {
    setErrorMessage(null);
    setAuthenticatingProvider(providerId);
    try {
      const qs = new URLSearchParams({
        provider: providerId,
        email: emailInput.trim() || 'adilsoncruz.AC@gmail.com',
        role: selectedRole,
      });
      const res = await fetch(`/api/auth/url?${qs.toString()}`);
      if (!res.ok) throw new Error('Falha ao iniciar fluxo OAuth/OIDC.');
      const { url } = (await res.json()) as { url: string };

      const popup = window.open(
        url,
        'oauth_popup',
        'width=520,height=680,menubar=no,toolbar=no,location=no,status=no'
      );
      if (!popup) {
        await handleDirectLogin(providerId);
      }
    } catch (err) {
      setErrorMessage((err as Error).message);
      setAuthenticatingProvider(null);
    }
  };

  const handleDirectLogin = async (providerId: SsoProviderId) => {
    setErrorMessage(null);
    setAuthenticatingProvider(providerId);
    try {
      const res = await fetch('/api/auth/sso/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: providerId,
          email: emailInput.trim() || 'adilsoncruz.AC@gmail.com',
          role: selectedRole,
        }),
      });
      if (!res.ok) throw new Error('Falha ao autenticar via SSO.');
      const data = (await res.json()) as { user: SsoUser };
      if (data.user) {
        onLoginSuccess(data.user);
      }
    } catch (err) {
      setErrorMessage((err as Error).message);
    } finally {
      setAuthenticatingProvider(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        {/* Left Column: Value Proposition & Enterprise Security */}
        <div className="lg:col-span-5 p-8 bg-slate-950 border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-blue-400 mb-4">
              <KeyRound className="w-4 h-4" />
              <span>Enterprise Control Plane</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-100">
              Scenario Mocking Platform
            </h1>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Autenticação corporativa unificada via Single Sign-On (OIDC, SAML 2.0 e OAuth 2.0)
              para governança de cenários distribuídos, Mock Registry e SDKs.
            </p>

            <div className="mt-8 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-slate-200">
                    Federação Multi-IdP (OIDC & SAML 2.0)
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Suporte nativo a Google Workspace, Microsoft Entra ID, Okta, GitHub Enterprise
                    e Keycloak.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-slate-200">
                    Mapeamento Automático de Claims RBAC
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Sincronização de grupos corporativos com permissões de publicação e simulação.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-slate-200">
                    Fluxo OAuth Popup Compatível com Iframe
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono mt-0.5 break-all">
                    Callback: {callbackUrl}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-slate-800/80 flex items-center justify-between">
            <span className="text-[11px] text-slate-500">Ambiente de Demonstração?</span>
            <button
              type="button"
              onClick={onBypassGuest}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5 text-slate-400" />
              <span>Acessar sem Login</span>
            </button>
          </div>
        </div>

        {/* Right Column: Corporate Domain Input & IdP Buttons */}
        <div className="lg:col-span-7 p-8 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-slate-100">Entrar com Single Sign-On (SSO)</h2>
            <p className="text-xs text-slate-400 mt-1">
              Informe seu e-mail corporativo ou escolha seu provedor de identidade abaixo.
            </p>
          </div>

          {errorMessage && (
            <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-300">
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-6">
            <div className="sm:col-span-7">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                E-mail Corporativo (UPN / NameID)
              </label>
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="nome@empresa.com"
                className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-blue-500 font-mono"
              />
              {matchedDomainProvider && (
                <p className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  IdP detectado: <strong>{matchedDomainProvider.name}</strong>
                </p>
              )}
            </div>

            <div className="sm:col-span-5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Role RBAC
              </label>
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-blue-500 font-mono"
              >
                <option value="PLATFORM_ADMIN">PLATFORM_ADMIN</option>
                <option value="SCENARIO_ARCHITECT">SCENARIO_ARCHITECT</option>
                <option value="QA_ENGINEER">QA_ENGINEER</option>
                <option value="VIEWER">VIEWER</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            {providers.map((provider) => {
              const isAuthenticating = authenticatingProvider === provider.id;
              const isMatched = matchedDomainProvider?.id === provider.id;

              return (
                <div
                  key={provider.id}
                  className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-all ${
                    isMatched
                      ? 'bg-blue-950/25 border-blue-500/50'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                      <SsoProviderIcon provider={provider.id} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-100 truncate">
                          {provider.name}
                        </span>
                        <span className="text-[10px] font-mono text-blue-400">
                          {provider.protocol}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-mono truncate">
                        {provider.issuerUrl}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isAuthenticating}
                      onClick={() => handlePopupLogin(provider.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <span>{isAuthenticating ? 'Abrindo...' : 'Entrar via Popup'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      disabled={isAuthenticating}
                      onClick={() => handleDirectLogin(provider.id)}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors cursor-pointer"
                      title="Login rápido em 1 clique"
                    >
                      <span>1-Click</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
