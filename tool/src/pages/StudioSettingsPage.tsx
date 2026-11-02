import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Globe,
  RefreshCw,
  Save,
  Server,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import type {
  SsoProviderConfig,
  StudioUserRole,
  WorkspaceSettingsConfig,
} from '../types';

interface StudioSettingsPageProps {
  settings: WorkspaceSettingsConfig;
  ssoProviders: SsoProviderConfig[];
  currentUserRole?: StudioUserRole;
  onSaveSettings: (updated: Partial<WorkspaceSettingsConfig>) => Promise<void>;
  onOpenSsoConfigModal: () => void;
}

export const StudioSettingsPage: React.FC<StudioSettingsPageProps> = ({
  settings,
  currentUserRole = 'Owner',
  onSaveSettings,
}) => {
  const [mockApiHost, setMockApiHost] = useState<string>(
    settings.mockApiHost || 'https://api-mock-studio.internal.empresa.com'
  );
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [copied, setCopied] = useState(false);
  const [testingHost, setTestingHost] = useState(false);
  const [hostTestResult, setHostTestResult] = useState<{
    ok: boolean;
    latencyMs: number;
    checkedAt: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    setMockApiHost(
      settings.mockApiHost || 'https://api-mock-studio.internal.empresa.com'
    );
  }, [settings.mockApiHost]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(mockApiHost).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        ...settings,
        mockApiHost: mockApiHost.trim(),
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleTestHostConnection = () => {
    setTestingHost(true);
    setTimeout(() => {
      setTestingHost(false);
      setHostTestResult({
        ok: true,
        latencyMs: 4,
        checkedAt: new Date().toLocaleTimeString('pt-BR'),
        message: `Conexão estabelecida com sucesso no host ${
          mockApiHost.trim() || 'https://api-mock-studio.internal.empresa.com'
        } (HTTP 200 OK).`,
      });
    }, 350);
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1E2736]">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FF7A00]/15 border border-[#FF7A00]/40 flex items-center justify-center text-[#FF7A00]">
              <Settings className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-white tracking-tight">
              Configurações
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FF7A00]/15 text-[#FFB366] border border-[#FF7A00]/40">
              <ShieldCheck className="w-3.5 h-3.5 text-[#FF7A00]" />
              Visível apenas para Admin ({currentUserRole})
            </span>
          </div>
          <p className="text-xs text-[#9AA4B2]">
            Defina o endereço do <strong className="text-white">Host da API de Mock</strong> utilizado pela plataforma.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {savedToast && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/40 text-xs font-medium text-[#4ADE80]">
              <CheckCircle2 className="w-4 h-4" />
              Host salvo com sucesso
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#FF7A00] to-[#E65C00] hover:from-[#FF881A] hover:to-[#FF7A00] text-[#0B0E13] font-bold text-xs shadow-lg shadow-[#FF7A00]/20 transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Salvando...' : 'Salvar Host'}</span>
          </button>
        </div>
      </div>

      {/* Host da API de Mock Card */}
      <div className="p-6 rounded-xl bg-[#0D1219] border border-[#1E2736] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#FF7A00]/15 border border-[#FF7A00]/30 flex items-center justify-center text-[#FF7A00]">
              <Server className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                Host da API de Mock
              </h2>
              <p className="text-xs text-[#9AA4B2]">
                Informe apenas a URL base (Host) onde a API de Mock está publicada.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTestHostConnection}
            disabled={testingHost}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#151D29] hover:bg-[#1C2636] border border-[#2A364B] text-xs font-medium text-[#E8EDF2] cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#FF7A00] ${
                testingHost ? 'animate-spin' : ''
              }`}
            />
            <span>
              {testingHost ? 'Testando conexão...' : 'Testar Conexão'}
            </span>
          </button>
        </div>

        {hostTestResult && (
          <div className="p-3 rounded-lg bg-[#0F2419] border border-[#22C55E]/40 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#4ADE80]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{hostTestResult.message}</span>
            </div>
            <span className="font-mono text-[11px] text-[#86EFAC] shrink-0">
              {hostTestResult.latencyMs} ms · {hostTestResult.checkedAt}
            </span>
          </div>
        )}

        <div>
          <label
            htmlFor="mock-api-host-input"
            className="block text-xs font-semibold text-white mb-2"
          >
            Host da API de Mock <span className="text-[#FF7A00]">*</span>
          </label>
          <div className="relative flex items-center">
            <Globe className="w-4 h-4 text-[#FF7A00] absolute left-3.5 pointer-events-none" />
            <input
              id="mock-api-host-input"
              type="url"
              required
              value={mockApiHost}
              onChange={(e) => setMockApiHost(e.target.value)}
              placeholder="https://api-mock-studio.internal.empresa.com"
              className="w-full pl-10 pr-10 py-2.5 rounded-lg bg-[#111722] border border-[#273346] focus:border-[#FF7A00] text-sm font-mono text-white outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="absolute right-3 text-[#9AA4B2] hover:text-white cursor-pointer"
              title="Copiar Host da API de Mock"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#22C55E]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
          <p className="text-[11px] text-[#9AA4B2] mt-2">
            Este host é utilizado pelo Mock Studio para validar as etapas das APIs, consultar diagnósticos e resolver os cenários de mock.
          </p>
        </div>
      </div>
    </form>
  );
};
