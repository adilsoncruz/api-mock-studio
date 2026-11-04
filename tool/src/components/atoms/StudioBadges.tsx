import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { StudioEntityStatus, HttpMethod, ResolutionStrategy } from '../../types';

/**
 * HTTP Method Pill Badge matching the exact screenshots:
 * POST -> Purple pill (#2E1F5E / #C4B5FD)
 * GET -> Blue pill (#17325C / #93C5FD)
 * PUT / PATCH -> Amber pill
 * DELETE -> Red pill
 */
export const HttpMethodBadge: React.FC<{
  method: HttpMethod | string;
  neutral?: boolean;
  size?: 'sm' | 'md';
}> = ({ method, neutral = false }) => {
  const normalized = method.toUpperCase();

  if (neutral) {
    return (
      <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full font-mono text-[11px] font-semibold bg-[#1C2530] text-[#E8EDF2] border border-[#2A3440] tracking-tight">
        {normalized}
      </span>
    );
  }

  const methodStyles: Record<string, string> = {
    POST: 'bg-[#2B1D52] text-[#C4B5FD] border-[#5B3FD1]/60',
    GET: 'bg-[#152C52] text-[#93C5FD] border-[#2563EB]/60',
    PUT: 'bg-[#3B2610] text-[#FDBA74] border-[#EA580C]/50',
    PATCH: 'bg-[#3B2610] text-[#FDBA74] border-[#EA580C]/50',
    DELETE: 'bg-[#3B151B] text-[#FCA5A5] border-[#DC2626]/50',
  };

  return (
    <span
      className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full font-mono text-[11px] font-semibold border tracking-tight ${
        methodStyles[normalized] ||
        'bg-[#1C2530] text-[#E8EDF2] border-[#2A3440]'
      }`}
    >
      {normalized}
    </span>
  );
};

/**
 * HTTP Status Code Pill Badge matching the exact screenshots:
 * 2xx -> Green pill (#0E3422 / #4ADE80)
 * 4xx/5xx -> Red pill (#3B151B / #F87171) or Amber
 */
export const HttpStatusBadge: React.FC<{
  status: number;
  withLabel?: boolean;
}> = ({ status, withLabel = false }) => {
  let colorClass = 'bg-[#0E3422] text-[#4ADE80] border-[#22C55E]/50';
  let label = '';

  if (status >= 200 && status < 300) {
    colorClass = 'bg-[#0E3422] text-[#4ADE80] border-[#22C55E]/50';
    label = status === 200 ? 'OK' : status === 201 ? 'Created' : '';
  } else if (status >= 300 && status < 400) {
    colorClass = 'bg-[#152C52] text-[#93C5FD] border-[#3B82F6]/50';
  } else if (status >= 400) {
    colorClass = 'bg-[#3C161C] text-[#F87171] border-[#EF4444]/50';
  }

  return (
    <span
      className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full font-mono text-[11px] font-semibold border tabular-nums ${colorClass}`}
    >
      {status}
      {withLabel && label ? ` ${label}` : ''}
    </span>
  );
};

/**
 * Entity Status Badge (Ativo, Ativa, Pausado, Inativo, Expirando, Erro)
 */
export const EntityStatusBadge: React.FC<{
  status: StudioEntityStatus | 'Ativa' | 'Pausado' | string;
  showDot?: boolean;
}> = ({ status, showDot = false }) => {
  const styles: Record<string, { wrap: string; dot: string }> = {
    Ativo: {
      wrap: 'bg-[#0E3322] text-[#4ADE80] border-[#22C55E]/50',
      dot: 'bg-[#22C55E]',
    },
    Ativa: {
      wrap: 'bg-[#0E3322] text-[#4ADE80] border-[#22C55E]/50',
      dot: 'bg-[#22C55E]',
    },
    Pronta: {
      wrap: 'bg-[#0E3322] text-[#4ADE80] border-[#22C55E]/50',
      dot: 'bg-[#22C55E]',
    },
    'Em Onboarding': {
      wrap: 'bg-[#33220E] text-[#FFB366] border-[#FF7A00]/55',
      dot: 'bg-[#FF7A00]',
    },
    'Aguardando Tráfego': {
      wrap: 'bg-[#2A1B0E] text-[#FFB366] border-[#FF7A00]/40',
      dot: 'bg-[#FF7A00]',
    },
    Pausado: {
      wrap: 'bg-[#1E2530] text-[#94A0AE] border-[#333F4F]',
      dot: 'bg-[#94A0AE]',
    },
    Inativo: {
      wrap: 'bg-[#1E2530] text-[#94A0AE] border-[#333F4F]',
      dot: 'bg-[#94A0AE]',
    },
    Inativa: {
      wrap: 'bg-[#1E2530] text-[#94A0AE] border-[#333F4F]',
      dot: 'bg-[#94A0AE]',
    },
    Expirando: {
      wrap: 'bg-[#33220E] text-[#FF9F3D] border-[#FF7A00]/50',
      dot: 'bg-[#FF7A00]',
    },
    Pendente: {
      wrap: 'bg-[#33220E] text-[#FF9F3D] border-[#FF7A00]/50',
      dot: 'bg-[#FF7A00]',
    },
    Erro: {
      wrap: 'bg-[#3C161C] text-[#F87171] border-[#EF4444]/50',
      dot: 'bg-[#EF4444]',
    },
  };

  const current = styles[status] || styles.Inativo;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-medium border ${current.wrap}`}
    >
      {showDot && <span className={`w-1.5 h-1.5 rounded-full ${current.dot}`} />}
      {status}
    </span>
  );
};

/**
 * API Role Badge (`Origem` in purple, `Destino` in blue) as seen in `apis.png`
 */
export const ApiTypeBadge: React.FC<{
  type: 'Origem' | 'Destino' | string;
}> = ({ type }) => {
  const isOrigin = type === 'Origem';
  return (
    <span
      className={`inline-flex items-center justify-center px-3 py-0.5 rounded-full text-xs font-medium border ${
        isOrigin
          ? 'bg-[#2E1A47] text-[#C084FC] border-[#7E22CE]/60'
          : 'bg-[#152C52] text-[#60A5FA] border-[#2563EB]/60'
      }`}
    >
      {type}
    </span>
  );
};

/**
 * Resolution Strategy Badge
 */
export const StrategyBadge: React.FC<{ strategy: ResolutionStrategy }> = ({
  strategy,
}) => {
  const isAuto = strategy === 'AUTOMATIC_MATCHING';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        isAuto
          ? 'bg-[#FF7A00]/15 text-[#FF9F3D] border-[#FF7A00]/40'
          : 'bg-[#3B82F6]/15 text-[#93C5FD] border-[#3B82F6]/40'
      }`}
    >
      {isAuto ? 'Automatic Matching' : 'Direct Mock ID'}
    </span>
  );
};

/**
 * Copyable Technical Identifier Chip (X-Scenario-Id, X-Mock-Id)
 */
export const CopyableIdChip: React.FC<{
  prefix?: string;
  value: string;
  className?: string;
}> = ({ prefix, value, className = '' }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Copiar ${value}`}
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#0B0E13] hover:bg-[#1C2530] border border-[#2A3440] font-mono text-[11px] text-[#E8EDF2] transition-colors cursor-pointer ${className}`}
    >
      {prefix && <span className="text-[#94A0AE]">{prefix}:</span>}
      <span className="text-[#FF9F3D]">{value}</span>
      {copied ? (
        <Check className="w-3 h-3 text-[#22C55E]" />
      ) : (
        <Copy className="w-3 h-3 text-[#94A0AE]" />
      )}
    </button>
  );
};
