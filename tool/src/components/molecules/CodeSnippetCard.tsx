import React from 'react';
import { FileCode, Play } from 'lucide-react';
import { CopyButton } from '../atoms/CopyButton';

interface CodeSnippetCardProps {
  title: React.ReactNode;
  code: string;
  icon?: 'file' | 'play';
  codeColorClass?: string;
  copyLabel?: string;
}

export const CodeSnippetCard: React.FC<CodeSnippetCardProps> = ({
  title,
  code,
  icon = 'file',
  codeColorClass = 'text-slate-200',
  copyLabel = 'Copiar',
}) => {
  return (
    <div className="border border-slate-800 rounded-lg bg-slate-900/40 overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-800 bg-slate-950">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-200">
          {icon === 'play' ? (
            <Play className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <FileCode className="w-4 h-4 text-blue-400 shrink-0" />
          )}
          <span>{title}</span>
        </div>
        <CopyButton text={code} label={copyLabel} />
      </div>
      <pre
        className={`p-5 bg-slate-950/90 ${codeColorClass} font-mono text-xs leading-relaxed overflow-x-auto`}
      >
        {code}
      </pre>
    </div>
  );
};
