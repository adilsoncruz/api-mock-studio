import React, { useState, useEffect } from 'react';
import {
  X,
  KeyRound,
  ShieldCheck,
  ExternalLink,
  CheckCircle2,
  Settings2,
  FileCode2,
  Sparkles,
  Lock,
  ArrowRight,
} from 'lucide-react';
import type { SsoProviderConfig, SsoProviderId, SsoUser, UserRole } from '../../types';
import { SsoProviderIcon } from '../atoms/SsoProviderIcon';
import { CopyButton } from '../atoms/CopyButton';

interface SsoLoginModalProps {
  initialTab?: 'login' | 'claims' | 'config';
  currentUser: SsoUser | null;
  providers: SsoProviderConfig[];
  callbackUrl: string;
  onClose: () => void;
  onLoginSuccess: (user: SsoUser) => void;
  onUpdateProvider: (id: SsoProviderId, updated: Partial<SsoProviderConfig>) => Promise<void>;
}

const ROLE_DESCRIPTIONS: Record<UserRole, { label: string; desc: string }> = {
  PLATFORM_ADMIN: {
    label: 'PLATFORM_ADMIN',
    desc: 'Acesso administrativo completo: gerenciar IdPs, publicar cenários imutáveis e editar mocks.',
  },
  SCENARIO_ARCHITECT: {
    label: 'SCENARIO_ARCHITECT',
    desc: 'Criar e versionar cenários, configurar bindings e definir regras de matching.',
  },
  QA_ENGINEER: {
    label: 'QA_ENGINEER',
    desc: 'Executar Resolution Simulator, fluxos distribuídos e criar mocks de teste.',
  },
  VIEWER: {
    label: 'VIEWER',
    desc: 'Acesso somente leitura aos cenários publicados, SDKs e logs de observabilidade.',
  },
};

export const SsoLoginModal: React.FC<SsoLoginModalProps> = ({
  initialTab = 'login',
  currentUser,
  providers,
  callbackUrl,
  onClose,
  onLoginSuccess,
  onUpdateProvider,
}) => {
  const [activeTab, setActiveTab] = useState<'login' | 'claims' | 'config'>(initialTab);
  const [emailInput, setEmailInput] = useState<string>(
    currentUser?.email || 'adilsoncruz.AC@gmail.com'
  );
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    currentUser?.role || 'PLATFORM_ADMIN'
  );
  const [authenticatingProvider, setAuthenticatingProvider] = useState<SsoProviderId | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Provider configuration editor state
  const [selectedConfigProviderId, setSelectedConfigProviderId] =
    useState<SsoProviderId>('google');
  const selectedProviderConfig =
    providers.find((p) => p.id === selectedConfigProviderId) || providers[0];

  const [configDraft, setConfigDraft] = useState<{
    issuerUrl: string;
    clientId: string;
    protocol: 'OIDC' | 'SAML_2_0' | 'OAUTH2';
    scopes: string;
    domainHint: string;
  }>({
    issuerUrl: selectedProviderConfig?.issuerUrl || '',
    clientId: selectedProviderConfig?.clientId || '',
    protocol: selectedProviderConfig?.protocol || 'OIDC',
    scopes: (selectedProviderConfig?.scopes || []).join(' '),
    domainHint: selectedProviderConfig?.domainHint || '',
  });
  const [savingConfig, setSavingConfig] = useState(false);

  useEffect(() => {
    if (selectedProviderConfig) {
      setConfigDraft({
        issuerUrl: selectedProviderConfig.issuerUrl,
        clientId: selectedProviderConfig.clientId,
        protocol: selectedProviderConfig.protocol,
        scopes: selectedProviderConfig.scopes.join(' '),
        domainHint: selectedProviderConfig.domainHint || '',
      });
    }
  }, [selectedConfigProviderId, selectedProviderConfig]);

  // Listen for OAuth Popup postMessage callback
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS' && event.data?.user) {
        setAuthenticatingProvider(null);
        setStatusMessage('Autenticação SSO concluída via Popup OAuth/OIDC!');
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

  const handleTriggerPopupSso = async (providerId: SsoProviderId) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setAuthenticatingProvider(providerId);

    try {
      const qs = new URLSearchParams({
        provider: providerId,
        email: emailInput.trim() || 'adilsoncruz.AC@gmail.com',
        role: selectedRole,
      });
      const res = await fetch(`/api/auth/url?${qs.toString()}`);
      if (!res.ok) {
        throw new Error('Falha ao obter URL de autorização SSO.');
      }
      const { url } = (await res.json()) as { url: string };

      const authWindow = window.open(
        url,
        'oauth_popup',
        'width=520,height=680,menubar=no,toolbar=no,location=no,status=no'
      );

      if (!authWindow) {
        // Fallback to direct SSO handshake if popup was blocked by browser settings
        await handleDirectSsoLogin(providerId);
      }
    } catch (err) {
      setErrorMessage((err as Error).message);
      setAuthenticatingProvider(null);
    }
  };

  const handleDirectSsoLogin = async (providerId: SsoProviderId) => {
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
      if (!res.ok) {
        throw new Error('Falha na autenticação direta SSO.');
      }
      const data = (await res.json()) as { authenticated: boolean; user: SsoUser };
      if (data.user) {
        setStatusMessage(`Sessão iniciada com ${data.user.providerName}!`);
        onLoginSuccess(data.user);
      }
    } catch (err) {
      setErrorMessage((err as Error).message);
    } finally {
      setAuthenticatingProvider(null);
    }
  };

  const handleSaveProviderConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setStatusMessage(null);
    try {
      await onUpdateProvider(selectedConfigProviderId, {
        issuerUrl: configDraft.issuerUrl,
        clientId: configDraft.clientId,
        protocol: configDraft.protocol,
        scopes: configDraft.scopes
          .split(/[\s,]+/)
          .map((s) => s.trim())
          .filter(Boolean),
        domainHint: configDraft.domainHint,
      });
      setStatusMessage('Configuração do provedor SSO atualizada com sucesso.');
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/80 backdrop-blur-sm p-4 pt-[5vh] overflow-y-auto">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden mb-8">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center">
              <KeyRound className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Enterprise Single Sign-On (SSO)
              </h2>
              <p className="text-xs text-slate-400">
                Autenticação Federada OIDC, SAML 2.0 & OAuth 2.0 com Controle de Acesso RBAC
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-6 px-6 border-b border-slate-800 bg-slate-950/30 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('login')}
            className={`py-3 border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'login'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Provedores de Login SSO</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('claims')}
            className={`py-3 border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'claims'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>Token OIDC & Claims SAML</span>
            {currentUser && (
              <span className="w-2 h-2 rounded-full bg-emerald-400" title="Sessão Ativa" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('config')}
            className={`py-3 border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'config'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Configurar IdP & Callback</span>
          </button>
        </div>

        {/* Status / Error Feedback */}
        {(statusMessage || errorMessage) && (
          <div className="px-6 pt-4">
            {statusMessage && (
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-emerald-950/50 border border-emerald-500/30 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}
            {errorMessage && (
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-rose-950/50 border border-rose-500/30 text-xs text-rose-300">
                <span>{errorMessage}</span>
              </div>
            )}
          </div>
        )}

        {/* TAB 1: SSO LOGIN */}
        {activeTab === 'login' && (
          <div className="p-6 space-y-6">
            {/* Corporate Email Discovery + Role Selection */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-950/60 border border-slate-800/80 rounded-xl p-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  E-mail Corporativo (Home Realm Discovery)
                </label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="usuario@empresa.com"
                  className="w-full px-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-blue-500 font-mono"
                />
                {matchedDomainProvider && (
                  <p className="text-[11px] text-emerald-400 mt-1.5 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    Domínio vinculado automaticamente a{' '}
                    <strong>{matchedDomainProvider.name}</strong>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Perfil RBAC Solicitado (Group Claim Mapping)
                </label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-blue-500 font-mono"
                >
                  {Object.entries(ROLE_DESCRIPTIONS).map(([roleKey, info]) => (
                    <option key={roleKey} value={roleKey}>
                      {info.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">
                  {ROLE_DESCRIPTIONS[selectedRole].desc}
                </p>
              </div>
            </div>

            {/* Identity Provider List */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Selecione o Provedor de Identidade (IdP)
                </h3>
                <span className="text-[11px] text-slate-500 font-mono">
                  PKCE S256 · Popup Handshake + Instant SSO
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {providers.map((provider) => {
                  const isAuthenticating = authenticatingProvider === provider.id;
                  const isDomainRecommended = matchedDomainProvider?.id === provider.id;
                  const isCurrentProvider = currentUser?.provider === provider.id;

                  return (
                    <div
                      key={provider.id}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border transition-all ${
                        isDomainRecommended
                          ? 'bg-blue-950/20 border-blue-500/50'
                          : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                          <SsoProviderIcon provider={provider.id} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-slate-100">
                              {provider.name}
                            </span>
                            <span className="text-[10px] font-mono font-semibold text-blue-400 bg-blue-950/60 border border-blue-800/50 px-1.5 py-0.5 rounded">
                              {provider.protocol}
                            </span>
                            {isDomainRecommended && (
                              <span className="text-[10px] font-mono text-emerald-400">
                                ● Recomendado pelo domínio
                              </span>
                            )}
                            {isCurrentProvider && (
                              <span className="text-[10px] font-mono text-emerald-400">
                                ✓ Conectado
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 font-mono truncate mt-0.5">
                            Issuer: {provider.issuerUrl}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isAuthenticating}
                          onClick={() => handleTriggerPopupSso(provider.id)}
                          className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <span>{isAuthenticating ? 'Autenticando...' : 'Popup SSO'}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={isAuthenticating}
                          onClick={() => handleDirectSsoLogin(provider.id)}
                          title="Autenticação rápida 1-click sem abrir popup"
                          className="flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors cursor-pointer"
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
        )}

        {/* TAB 2: OIDC TOKEN & SAML CLAIMS INSPECTOR */}
        {activeTab === 'claims' && (
          <div className="p-6 space-y-5">
            {!currentUser ? (
              <div className="text-center py-10 bg-slate-950/50 border border-slate-800 rounded-xl">
                <ShieldCheck className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-300">
                  Nenhuma sessão SSO ativa no momento
                </p>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Autentique-se em um provedor OIDC ou SAML 2.0 para inspecionar os claims do token.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('login')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg cursor-pointer"
                >
                  Ir para Login SSO
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-xl">
                    <span className="text-[10px] font-mono uppercase text-slate-500">
                      Identidade Federada
                    </span>
                    <p className="text-xs font-bold text-slate-100 mt-1 truncate">
                      {currentUser.email}
                    </p>
                    <p className="text-[11px] text-blue-400 font-mono mt-0.5">
                      {currentUser.providerName} ({currentUser.protocol})
                    </p>
                  </div>

                  <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-xl">
                    <span className="text-[10px] font-mono uppercase text-slate-500">
                      Role RBAC & Tenant
                    </span>
                    <p className="text-xs font-bold text-emerald-400 font-mono mt-1">
                      {currentUser.role}
                    </p>
                    <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                      Tenant: {currentUser.tenantId}
                    </p>
                  </div>

                  <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-xl">
                    <span className="text-[10px] font-mono uppercase text-slate-500">
                      Sessão & Expiração
                    </span>
                    <p className="text-xs font-mono text-slate-200 mt-1 truncate">
                      {currentUser.sessionId}
                    </p>
                    <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                      Exp: {new Date(currentUser.expiresAt).toLocaleTimeString()}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-slate-300">
                      Bearer Access Token (JWT RS256)
                    </span>
                    <CopyButton text={currentUser.accessToken} label="Copiar JWT" />
                  </div>
                  <pre className="p-3 bg-slate-950 border border-slate-800 rounded-lg text-[11px] font-mono text-blue-300 overflow-x-auto break-all whitespace-pre-wrap">
                    {currentUser.accessToken}
                  </pre>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-slate-300">
                      Decoded ID Token / SAML Assertion Claims
                    </span>
                    <CopyButton
                      text={JSON.stringify(currentUser.idTokenClaims, null, 2)}
                      label="Copiar Claims"
                    />
                  </div>
                  <pre className="p-3.5 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-emerald-300 overflow-x-auto max-h-60">
                    {JSON.stringify(currentUser.idTokenClaims, null, 2)}
                  </pre>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: CONFIGURE IDP & CALLBACK URL */}
        {activeTab === 'config' && (
          <form onSubmit={handleSaveProviderConfig} className="p-6 space-y-5">
            <div className="p-4 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">
                  OAuth 2.0 / OIDC / SAML Redirect Callback URI
                </span>
                <CopyButton text={callbackUrl} label="Copiar Callback URL" />
              </div>
              <p className="text-[11px] text-slate-400">
                Registre este endpoint no console do seu Provedor de Identidade (Google Cloud
                Console, Azure Portal, Okta Admin, GitHub OAuth App):
              </p>
              <div className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg font-mono text-xs text-blue-300 select-all break-all">
                {callbackUrl}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Provedor SSO
                </label>
                <select
                  value={selectedConfigProviderId}
                  onChange={(e) => setSelectedConfigProviderId(e.target.value as SsoProviderId)}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
                >
                  {providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.protocol})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Protocolo de Federação
                </label>
                <select
                  value={configDraft.protocol}
                  onChange={(e) =>
                    setConfigDraft((prev) => ({
                      ...prev,
                      protocol: e.target.value as 'OIDC' | 'SAML_2_0' | 'OAUTH2',
                    }))
                  }
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                >
                  <option value="OIDC">OpenID Connect (OIDC 1.0)</option>
                  <option value="SAML_2_0">SAML 2.0 Enterprise</option>
                  <option value="OAUTH2">OAuth 2.0 Authorization Code</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Issuer URL / Entity ID
                </label>
                <input
                  type="text"
                  value={configDraft.issuerUrl}
                  onChange={(e) =>
                    setConfigDraft((prev) => ({ ...prev, issuerUrl: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Client ID / Relying Party ID
                </label>
                <input
                  type="text"
                  value={configDraft.clientId}
                  onChange={(e) =>
                    setConfigDraft((prev) => ({ ...prev, clientId: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Domínio Corporativo (Home Realm)
                </label>
                <input
                  type="text"
                  value={configDraft.domainHint}
                  onChange={(e) =>
                    setConfigDraft((prev) => ({ ...prev, domainHint: e.target.value }))
                  }
                  placeholder="empresa.com.br"
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Scopes OAuth / OIDC
                </label>
                <input
                  type="text"
                  value={configDraft.scopes}
                  onChange={(e) => setConfigDraft((prev) => ({ ...prev, scopes: e.target.value }))}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={savingConfig}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors cursor-pointer"
              >
                {savingConfig ? 'Salvando...' : 'Salvar Configuração IdP'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
