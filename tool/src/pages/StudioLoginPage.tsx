import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Code2,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Lock,
  LogIn,
  Mail,
  Play,
  Share2,
  ShieldAlert,
  SlidersHorizontal,
  UserPlus,
} from 'lucide-react';
import type { SsoProviderConfig, SsoProviderId, SsoUser } from '../types';
import { AmRibbonLogo } from '../components/atoms/AmRibbonLogo';
import { SsoProviderIcon } from '../components/atoms/SsoProviderIcon';

interface StudioLoginPageProps {
  providers: SsoProviderConfig[];
  callbackUrl: string;
  onLoginSuccess: (user: SsoUser) => void;
}

type AuthScreenMode = 'login' | 'recover' | 'reset-password' | 'request-access';

const DottedWaveMesh: React.FC = () => {
  const dots = useMemo(() => {
    const items: Array<{ cx: number; cy: number; r: number; opacity: number }> = [];
    const rows = 26;
    const cols = 64;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1);
        const v = r / (rows - 1);
        const x = u * 760;
        const wave1 = Math.sin(u * Math.PI * 2.8 - 0.6) * 38 * (1 - v * 0.45);
        const wave2 = Math.cos(u * Math.PI * 1.7 + v * 2.4) * 24;
        const y = 95 + v * 165 + wave1 + wave2;
        const fadeRight = Math.max(0, 1 - Math.pow(u, 1.65));
        const crestBoost = Math.max(0.15, Math.sin(u * Math.PI * 2.8) * 0.55 + 0.55);
        const opacity = Math.min(0.95, fadeRight * crestBoost * (0.28 + (1 - v) * 0.65));
        if (opacity > 0.06) {
          items.push({
            cx: Number(x.toFixed(1)),
            cy: Number(y.toFixed(1)),
            r: Number((0.9 + (1 - v) * 0.95).toFixed(2)),
            opacity: Number(opacity.toFixed(2)),
          });
        }
      }
    }
    return items;
  }, []);

  return (
    <div className="pointer-events-none absolute bottom-0 left-0 w-[760px] h-[270px] overflow-hidden select-none z-0">
      <div
        className="absolute -bottom-16 left-10 w-[520px] h-[190px] rounded-full blur-[85px] opacity-40"
        style={{
          background: 'radial-gradient(circle, #FF7A00 0%, #B84700 48%, transparent 75%)',
        }}
      />
      <svg
        viewBox="0 0 760 270"
        className="w-full h-full"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {dots.map((d, idx) => (
          <circle
            key={idx}
            cx={d.cx}
            cy={d.cy}
            r={d.r}
            fill={d.opacity > 0.55 ? '#FF9429' : '#FF6B00'}
            fillOpacity={d.opacity}
          />
        ))}
      </svg>
    </div>
  );
};

export const StudioLoginPage: React.FC<StudioLoginPageProps> = ({
  onLoginSuccess,
}) => {
  const [mode, setMode] = useState<AuthScreenMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Recovery & Reset state
  const [recoverySent, setRecoverySent] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetDone, setResetDone] = useState(false);

  // Access request state
  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqJustification, setReqJustification] = useState('');
  const [accessRequestSent, setAccessRequestSent] = useState(false);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS' && event.data?.user) {
        onLoginSuccess(event.data.user as SsoUser);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onLoginSuccess]);

  const handleAutoCorporateLogin = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/session');
      const data = await res.json();
      if (data.authenticated && data.user) {
        onLoginSuccess(data.user as SsoUser);
      } else {
        await handleSocialSso('google');
      }
    } catch {
      setErrorMsg('Falha de comunicação com o servidor de autenticação.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const loginEmail = email.trim() || 'adilson.cruz@empresa.com';
    setLoading(true);
    try {
      const res = await fetch('/api/auth/sso/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'google',
          email: loginEmail,
          role: 'PLATFORM_ADMIN',
        }),
      });
      const data = await res.json();
      if (data.authenticated && data.user) {
        onLoginSuccess(data.user as SsoUser);
      } else {
        setErrorMsg('Credenciais inválidas. Verifique seu e-mail e senha.');
      }
    } catch {
      setErrorMsg('Falha de comunicação com o servidor de autenticação.');
    } finally {
      setLoading(false);
    }
  };

  const handleSocialSso = async (providerId: SsoProviderId) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/sso/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: providerId,
          email: email.trim() || 'adilson.cruz@empresa.com',
          role: 'PLATFORM_ADMIN',
        }),
      });
      const data = await res.json();
      if (data.authenticated && data.user) {
        onLoginSuccess(data.user as SsoUser);
      }
    } catch {
      setErrorMsg('Não foi possível iniciar a autenticação com o provedor SSO.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await fetch('/api/auth/recover-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email || 'seu.email@empresa.com' }),
      });
      setRecoverySent(true);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6 || newPassword !== confirmNewPassword) {
      setErrorMsg('As senhas devem coincidir e possuir ao menos 6 caracteres.');
      return;
    }
    setErrorMsg(null);
    setResetDone(true);
  };

  const handleRequestAccessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await fetch('/api/auth/request-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: reqName,
          email: reqEmail,
          justification: reqJustification,
        }),
      });
      setAccessRequestSent(true);
    } finally {
      setLoading(false);
    }
  };

  const featureItems = [
    { icon: Code2, label: 'Mocks por cenários' },
    { icon: SlidersHorizontal, label: 'Regras de matching' },
    { icon: Clock, label: 'TTL e delay de resposta' },
    { icon: Share2, label: 'Visão de integrações' },
    { icon: Play, label: 'Inspector e simulação' },
  ];

  return (
    <div className="min-h-screen bg-[#0B0E14] text-[#F1F5F9] flex items-center justify-center px-6 py-10 relative overflow-hidden">
      {/* Subtle diagonal dark background split like login.png */}
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            'linear-gradient(112deg, #10151F 0%, #0D1119 46%, #090C12 46.2%, #0B0E14 100%)',
        }}
      />

      {/* Top-right warm orange glow */}
      <div
        className="pointer-events-none absolute -top-24 -right-20 w-[420px] h-[300px] rounded-full blur-[110px] opacity-30 z-0"
        style={{
          background: 'radial-gradient(circle, #FF7A00 0%, transparent 70%)',
        }}
      />

      {/* Bottom-left glowing orange dotted particle wave mesh */}
      <DottedWaveMesh />

      <div className="w-full max-w-[1160px] grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
        {/* Left Hero Pitch Column */}
        <div className="lg:col-span-6 space-y-8 pl-2 lg:pl-6">
          {/* Brand Logo Header (Design System AM Ribbon Logo) */}
          <div>
            <AmRibbonLogo
              variant="dark"
              size="xl"
              showDivider
              showTagline
            />
          </div>

          {/* Main Headline */}
          <div className="space-y-4">
            <h1 className="text-[38px] sm:text-[42px] font-bold tracking-tight leading-[1.15] text-white">
              Simule, teste e evolua
              <br />
              suas <span className="text-[#FF7A00]">integrações de APIs</span>
            </h1>
            <p className="text-[15px] text-[#C4CDD8] leading-relaxed max-w-[490px]">
              Crie cenários, configure mocks com regras de matching, latência e TTL e teste fluxos
              completos de forma rápida e segura.
            </p>
          </div>

          {/* 5 Feature Items */}
          <div className="space-y-3 pt-1">
            {featureItems.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex items-center gap-3.5">
                  <div className="w-8 h-8 rounded-[8px] border border-[#FF7A00] bg-[#FF7A00]/10 flex items-center justify-center text-[#FF7A00] shadow-[0_0_12px_rgba(255,122,0,0.18)]">
                    <Icon className="w-4 h-4 stroke-[2.2]" />
                  </div>
                  <span className="text-[15px] font-medium text-[#E8EDF2]">{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6 flex justify-center lg:justify-end">
          <div className="w-full max-w-[460px] rounded-[16px] bg-[#121721]/95 border border-[#242E3D] p-8 sm:p-10 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
            {errorMsg && (
              <div className="mb-5 p-3 rounded-[8px] bg-[#EF4444]/10 border border-[#EF4444]/35 flex items-center gap-2 text-xs text-[#EF4444]">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* SCREEN 01: LOGIN */}
            {mode === 'login' && (
              <div>
                <h2 className="text-[26px] font-bold text-white tracking-tight">
                  Acesse sua conta
                </h2>
                <p className="mt-2 text-[14px] text-[#9BA6B5] leading-relaxed">
                  Entre no API Mock Studio para gerenciar seus projetos, cenários e mocks.
                </p>

                <div className="mt-5">
                  <button
                    type="button"
                    onClick={handleAutoCorporateLogin}
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-[8px] bg-[#1E293B] hover:bg-[#27354A] border border-[#3B82F6]/40 text-[#60A5FA] font-semibold text-[14px] inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_2px_10px_rgba(59,130,246,0.15)]"
                  >
                    <KeyRound className="w-4 h-4 text-[#60A5FA]" />
                    <span>Acesso Corporativo Transparente (IAM / SSO)</span>
                  </button>
                </div>

                <form onSubmit={handlePasswordSignIn} className="mt-5 space-y-4">
                  <div>
                    <label className="block text-[13px] font-medium text-[#E8EDF2] mb-2">
                      E-mail
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#8E9BAE] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="seu.email@empresa.com"
                        className="w-full pl-10 pr-4 py-3 rounded-[8px] bg-[#161C27] border border-[#2A3546] focus:border-[#FF7A00] text-[14px] text-[#F1F5F9] placeholder-[#7F8C9F] outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-[13px] font-medium text-[#E8EDF2]">
                        Senha
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setRecoverySent(false);
                          setMode('recover');
                        }}
                        className="text-[13px] font-medium text-[#FF7A00] hover:text-[#FF9F3D] transition-colors cursor-pointer"
                      >
                        Esqueceu sua senha?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#8E9BAE] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Sua senha"
                        className="w-full pl-10 pr-10 py-3 rounded-[8px] bg-[#161C27] border border-[#2A3546] focus:border-[#FF7A00] text-[14px] text-[#F1F5F9] placeholder-[#7F8C9F] outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8E9BAE] hover:text-white cursor-pointer"
                        aria-label="Alternar visualização da senha"
                      >
                        {showPassword ? (
                          <Eye className="w-4 h-4" />
                        ) : (
                          <EyeOff className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-[8px] bg-gradient-to-r from-[#FF850A] to-[#F26700] hover:from-[#FF9424] hover:to-[#FF7A00] text-white font-semibold text-[15px] inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_6px_20px_rgba(255,122,0,0.3)]"
                  >
                    <LogIn className="w-4 h-4 stroke-[2.3]" />
                    <span>{loading ? 'Autenticando...' : 'Entrar'}</span>
                  </button>

                  {/* Divider */}
                  <div className="relative py-1.5 flex items-center justify-center">
                    <div className="w-full border-t border-[#263142]" />
                    <span className="px-3.5 bg-[#121721] text-[13px] text-[#8E9BAE] whitespace-nowrap">
                      ou continue com
                    </span>
                    <div className="w-full border-t border-[#263142]" />
                  </div>

                  {/* GitHub & Google SSO Buttons */}
                  <div className="grid grid-cols-2 gap-3.5">
                    <button
                      type="button"
                      onClick={() => handleSocialSso('github')}
                      className="py-2.5 px-4 rounded-[8px] bg-[#121721] hover:bg-[#1A2230] border border-[#2A3546] text-[14px] font-semibold text-white inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <SsoProviderIcon provider="github" className="w-4 h-4" />
                      <span>GitHub</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSocialSso('google')}
                      className="py-2.5 px-4 rounded-[8px] bg-[#121721] hover:bg-[#1A2230] border border-[#2A3546] text-[14px] font-semibold text-white inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <SsoProviderIcon provider="google" className="w-4 h-4" />
                      <span>Google</span>
                    </button>
                  </div>

                  {/* Footer: Solicitar acesso */}
                  <div className="pt-2 text-center text-[13px] text-[#9BA6B5]">
                    Não tem uma conta?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setAccessRequestSent(false);
                        setMode('request-access');
                      }}
                      className="text-[#FF7A00] hover:text-[#FF9F3D] font-semibold cursor-pointer"
                    >
                      Solicitar acesso
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* SCREEN 02: PASSWORD RECOVERY */}
            {mode === 'recover' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-[24px] font-bold text-white tracking-tight">
                    Recuperar senha
                  </h2>
                  <p className="mt-1.5 text-[14px] text-[#9BA6B5]">
                    Informe seu e-mail corporativo para receber o link seguro de redefinição.
                  </p>
                </div>

                {!recoverySent ? (
                  <form onSubmit={handleSendRecovery} className="space-y-4">
                    <div>
                      <label className="block text-[13px] font-medium text-[#E8EDF2] mb-2">
                        E-mail da conta
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#8E9BAE] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="seu.email@empresa.com"
                          className="w-full pl-10 pr-4 py-3 rounded-[8px] bg-[#161C27] border border-[#2A3546] focus:border-[#FF7A00] text-[14px] text-white outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 px-4 rounded-[8px] bg-gradient-to-r from-[#FF850A] to-[#F26700] text-white font-semibold text-[15px] transition-colors cursor-pointer"
                    >
                      {loading ? 'Enviando...' : 'Enviar instruções'}
                    </button>
                  </form>
                ) : (
                  <div className="p-4 rounded-[8px] bg-[#161C27] border border-[#2A3546] space-y-3">
                    <div className="flex items-center gap-2 text-[#22C55E] text-xs font-semibold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Solicitação de recuperação processada</span>
                    </div>
                    <p className="text-xs text-[#9BA6B5] leading-relaxed">
                      Se o endereço{' '}
                      <span className="font-mono text-white">
                        {email || 'seu.email@empresa.com'}
                      </span>{' '}
                      estiver associado a uma conta ativa, você receberá um link temporário para
                      redefinição de senha.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setResetDone(false);
                        setMode('reset-password');
                      }}
                      className="w-full py-2 px-3 rounded-[6px] bg-[#1F2735] hover:bg-[#2A3546] border border-[#2A3546] text-xs font-medium text-[#FF9F3D] cursor-pointer"
                    >
                      Simular abertura do link de redefinição de senha
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs text-[#9BA6B5] hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Voltar para o login</span>
                </button>
              </div>
            )}

            {/* SCREEN 02B: PASSWORD RESET */}
            {mode === 'reset-password' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-[24px] font-bold text-white tracking-tight">
                    Redefinir senha
                  </h2>
                  <p className="mt-1.5 text-[14px] text-[#9BA6B5]">
                    Defina uma nova credencial de acesso para sua conta no workspace.
                  </p>
                </div>

                {!resetDone ? (
                  <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                    <div>
                      <label className="block text-[13px] font-medium text-[#E8EDF2] mb-2">
                        Nova senha
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-[#8E9BAE] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="password"
                          required
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Mínimo de 6 caracteres"
                          className="w-full pl-10 pr-4 py-3 rounded-[8px] bg-[#161C27] border border-[#2A3546] focus:border-[#FF7A00] text-[14px] text-white outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[13px] font-medium text-[#E8EDF2] mb-2">
                        Confirmar nova senha
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#8E9BAE] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="password"
                          required
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          placeholder="Repita a nova senha"
                          className="w-full pl-10 pr-4 py-3 rounded-[8px] bg-[#161C27] border border-[#2A3546] focus:border-[#FF7A00] text-[14px] text-white outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 px-4 rounded-[8px] bg-gradient-to-r from-[#FF850A] to-[#F26700] text-white font-semibold text-[15px] transition-colors cursor-pointer"
                    >
                      Confirmar nova senha
                    </button>
                  </form>
                ) : (
                  <div className="p-4 rounded-[8px] bg-[#161C27] border border-[#2A3546] space-y-2">
                    <div className="flex items-center gap-2 text-[#22C55E] text-xs font-semibold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Senha atualizada com sucesso</span>
                    </div>
                    <p className="text-xs text-[#9BA6B5]">
                      Sua credencial foi redefinida. Você já pode autenticar-se no API Mock Studio.
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs text-[#9BA6B5] hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Voltar para o login</span>
                </button>
              </div>
            )}

            {/* ACCESS REQUEST FLOW */}
            {mode === 'request-access' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-[24px] font-bold text-white tracking-tight">
                    Solicitar acesso
                  </h2>
                  <p className="mt-1.5 text-[14px] text-[#9BA6B5]">
                    O cadastro público é restrito. Solicite convite aos administradores do
                    workspace.
                  </p>
                </div>

                {!accessRequestSent ? (
                  <form onSubmit={handleRequestAccessSubmit} className="space-y-4">
                    <div>
                      <label className="block text-[13px] font-medium text-[#E8EDF2] mb-1.5">
                        Nome completo
                      </label>
                      <input
                        type="text"
                        required
                        value={reqName}
                        onChange={(e) => setReqName(e.target.value)}
                        placeholder="Seu nome"
                        className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#161C27] border border-[#2A3546] focus:border-[#FF7A00] text-[14px] text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-medium text-[#E8EDF2] mb-1.5">
                        E-mail corporativo
                      </label>
                      <input
                        type="email"
                        required
                        value={reqEmail}
                        onChange={(e) => setReqEmail(e.target.value)}
                        placeholder="seu.email@empresa.com"
                        className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#161C27] border border-[#2A3546] focus:border-[#FF7A00] text-[14px] text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-medium text-[#E8EDF2] mb-1.5">
                        Projeto ou equipe
                      </label>
                      <input
                        type="text"
                        required
                        value={reqJustification}
                        onChange={(e) => setReqJustification(e.target.value)}
                        placeholder="Ex: Engenharia / E-commerce"
                        className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#161C27] border border-[#2A3546] focus:border-[#FF7A00] text-[14px] text-white outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 px-4 rounded-[8px] bg-gradient-to-r from-[#FF850A] to-[#F26700] text-white font-semibold text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Enviar solicitação de acesso</span>
                    </button>
                  </form>
                ) : (
                  <div className="p-4 rounded-[8px] bg-[#161C27] border border-[#2A3546] space-y-2">
                    <div className="flex items-center gap-2 text-[#22C55E] text-xs font-semibold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Solicitação encaminhada ao Owner/Admin</span>
                    </div>
                    <p className="text-xs text-[#9BA6B5]">
                      Assim que seu convite for aprovado, você receberá um e-mail de ativação.
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs text-[#9BA6B5] hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Voltar para o login</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
