import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { MatcherType, RuleRow } from '../../types';

interface RuleMatcherListEditorProps {
  title: string;
  titleColorClass: string;
  borderAccentClass: string;
  description: string;
  addButtonLabel: string;
  emptyMessage: string;
  keyPlaceholder: string;
  valuePlaceholder: string;
  defaultNewRule: RuleRow;
  matcherOptions: Array<{ value: MatcherType; label: string }>;
  rules: RuleRow[];
  onChange: (rules: RuleRow[]) => void;
}

export const RuleMatcherListEditor: React.FC<RuleMatcherListEditorProps> = ({
  title,
  titleColorClass,
  borderAccentClass,
  description,
  addButtonLabel,
  emptyMessage,
  keyPlaceholder,
  valuePlaceholder,
  defaultNewRule,
  matcherOptions,
  rules,
  onChange,
}) => {
  return (
    <div className="pt-3 border-t border-slate-800">
      <div className="flex flex-col items-start gap-2.5 mb-3">
        <div className="w-full">
          <div className={`font-semibold font-mono ${titleColorClass}`}>{title}</div>
          <div className={`mt-1 pl-3.5 border-l-2 ${borderAccentClass}`}>
            <p className="text-slate-400 text-[11px] leading-relaxed">{description}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onChange([...rules, { ...defaultNewRule }])}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded font-mono whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {addButtonLabel}
        </button>
      </div>

      {rules.length === 0 ? (
        <div className="pl-3.5 text-slate-500 font-mono text-[11px]">{emptyMessage}</div>
      ) : (
        <div className="pl-3.5 border-l-2 border-slate-800 space-y-2">
          {rules.map((rule, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-center">
              <input
                type="text"
                placeholder={keyPlaceholder}
                value={rule.key}
                onChange={(e) => {
                  const next = [...rules];
                  next[idx] = { ...rule, key: e.target.value };
                  onChange(next);
                }}
                className="col-span-5 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 font-mono text-slate-100"
              />
              <select
                value={rule.matcher}
                onChange={(e) => {
                  const next = [...rules];
                  next[idx] = { ...rule, matcher: e.target.value as MatcherType };
                  onChange(next);
                }}
                className="col-span-3 bg-slate-950 border border-slate-800 rounded px-2 py-1.5 font-mono text-slate-100"
              >
                {matcherOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder={valuePlaceholder}
                value={rule.value}
                onChange={(e) => {
                  const next = [...rules];
                  next[idx] = { ...rule, value: e.target.value };
                  onChange(next);
                }}
                className="col-span-3 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 font-mono text-slate-100"
              />
              <button
                type="button"
                onClick={() => onChange(rules.filter((_, i) => i !== idx))}
                className="col-span-1 flex justify-center text-slate-500 hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
