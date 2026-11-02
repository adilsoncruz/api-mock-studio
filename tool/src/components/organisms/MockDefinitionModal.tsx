import React, { useMemo } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { MatcherType, MockFormMeta, RuleRow, Scenario } from '../../types';
import {
  calculatePreviewMockScore,
  evaluatePreviewTemplate,
  insertTokenIntoJsonTemplate,
} from '../../utils/mockScoring';
import { RuleMatcherListEditor } from '../molecules/RuleMatcherListEditor';
import { TemplateVariablePicker } from '../molecules/TemplateVariablePicker';

interface MockDefinitionModalProps {
  editingMockId: string | null;
  mockFormMeta: MockFormMeta;
  onChangeMeta: React.Dispatch<React.SetStateAction<MockFormMeta>>;
  mockQueryRules: RuleRow[];
  onChangeQueryRules: React.Dispatch<React.SetStateAction<RuleRow[]>>;
  mockHeaderRules: RuleRow[];
  onChangeHeaderRules: React.Dispatch<React.SetStateAction<RuleRow[]>>;
  mockBodyRules: RuleRow[];
  onChangeBodyRules: React.Dispatch<React.SetStateAction<RuleRow[]>>;
  mockXpathRules: RuleRow[];
  onChangeXpathRules: React.Dispatch<React.SetStateAction<RuleRow[]>>;
  scenarios: Scenario[];
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const MockDefinitionModal: React.FC<MockDefinitionModalProps> = ({
  editingMockId,
  mockFormMeta,
  onChangeMeta,
  mockQueryRules,
  onChangeQueryRules,
  mockHeaderRules,
  onChangeHeaderRules,
  mockBodyRules,
  onChangeBodyRules,
  mockXpathRules,
  onChangeXpathRules,
  scenarios,
  onClose,
  onSubmit,
}) => {
  const previewMockScore = useMemo(
    () =>
      calculatePreviewMockScore(
        mockFormMeta,
        mockQueryRules,
        mockHeaderRules,
        mockBodyRules,
        mockXpathRules
      ),
    [mockFormMeta, mockQueryRules, mockHeaderRules, mockBodyRules, mockXpathRules]
  );

  const previewTemplateEvaluation = useMemo(
    () =>
      evaluatePreviewTemplate(mockFormMeta, mockQueryRules, mockHeaderRules, mockBodyRules),
    [mockFormMeta, mockQueryRules, mockHeaderRules, mockBodyRules]
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-start justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-3xl w-full p-6 my-8">
        <div className="pb-4 border-b border-slate-800 space-y-3">
          <div className="flex items-start justify-between gap-4 w-full">
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-bold text-slate-100">
                {editingMockId
                  ? `Edit Mock Definition: ${editingMockId}`
                  : 'Register Mock Definition'}
              </h3>
              <div className="mt-1.5 pl-3.5 border-l-2 border-blue-500/50">
                <p className="text-xs text-slate-300 leading-relaxed">
                  Configure Query String parameters, Headers, Body / JSONPath fields, and XML XPath
                  rules.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-200 rounded-md transition-colors shrink-0 cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-md font-mono tabular-nums text-xs flex flex-col gap-1">
            <div className="text-blue-400 font-semibold">
              Calculated Specificity Score: {previewMockScore.total} pts
            </div>
            <div className="pl-3 border-l-2 border-slate-800 text-slate-400 text-[11px]">
              {previewMockScore.summary}
            </div>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-5 text-xs mt-5">
          {/* Row 1: Identity & Scenario */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-300 mb-1">Mock ID</label>
              <input
                type="text"
                required
                disabled={Boolean(editingMockId)}
                value={mockFormMeta.id}
                onChange={(e) => onChangeMeta({ ...mockFormMeta, id: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 font-mono text-slate-100 disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Display Name</label>
              <input
                type="text"
                required
                value={mockFormMeta.name}
                onChange={(e) => onChangeMeta({ ...mockFormMeta, name: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 text-slate-100"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Scenario ID</label>
              <select
                value={mockFormMeta.scenarioId}
                onChange={(e) => onChangeMeta({ ...mockFormMeta, scenarioId: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 font-mono text-slate-100"
              >
                <option value="">(GLOBAL)</option>
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Deterministic Host + Method + Path */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-800">
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                Method (Deterministic)
              </label>
              <select
                value={mockFormMeta.method}
                onChange={(e) => onChangeMeta({ ...mockFormMeta, method: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 font-mono text-slate-100"
              >
                <option value="POST">POST</option>
                <option value="GET">GET</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Host (Deterministic)</label>
              <input
                type="text"
                required
                value={mockFormMeta.host}
                onChange={(e) => onChangeMeta({ ...mockFormMeta, host: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 font-mono text-slate-100"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Path Matcher</label>
              <select
                value={mockFormMeta.pathMatcher}
                onChange={(e) =>
                  onChangeMeta({
                    ...mockFormMeta,
                    pathMatcher: e.target.value as MatcherType,
                  })
                }
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 font-mono text-slate-100"
              >
                <option value="EXACT">EXACT (+30)</option>
                <option value="TEMPLATE">TEMPLATE (+20)</option>
                <option value="REGEX">REGEX (+5)</option>
                <option value="WILDCARD">WILDCARD (+2)</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Path Value</label>
              <input
                type="text"
                required
                value={mockFormMeta.pathValue}
                onChange={(e) => onChangeMeta({ ...mockFormMeta, pathValue: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 font-mono text-slate-100"
              />
            </div>
          </div>

          <RuleMatcherListEditor
            title="1. Query String Matchers (+10 pts each)"
            titleColorClass="text-emerald-300"
            borderAccentClass="border-emerald-500/40"
            description="Match query parameters (e.g. ?channel=MOBILE&region=BR)"
            addButtonLabel="Add Query Rule"
            emptyMessage="No query parameter rules configured (any query string accepted)."
            keyPlaceholder="Query Param Name (e.g. channel)"
            valuePlaceholder="Expected Value (e.g. MOBILE)"
            defaultNewRule={{ key: '', matcher: 'EXACT', value: '' }}
            matcherOptions={[
              { value: 'EXACT', label: 'EXACT (+10)' },
              { value: 'REGEX', label: 'REGEX (+5)' },
              { value: 'WILDCARD', label: 'WILDCARD (+2)' },
            ]}
            rules={mockQueryRules}
            onChange={onChangeQueryRules}
          />

          <RuleMatcherListEditor
            title="2. Header Matchers (+10 pts each)"
            titleColorClass="text-slate-200"
            borderAccentClass="border-slate-600"
            description="Case-insensitive header matching"
            addButtonLabel="Add Header Rule"
            emptyMessage="No header rules configured."
            keyPlaceholder="Header Name (e.g. X-Client-Type)"
            valuePlaceholder="Expected Value"
            defaultNewRule={{ key: '', matcher: 'EXACT', value: '' }}
            matcherOptions={[
              { value: 'EXACT', label: 'EXACT (+10)' },
              { value: 'REGEX', label: 'REGEX (+5)' },
              { value: 'WILDCARD', label: 'WILDCARD (+2)' },
            ]}
            rules={mockHeaderRules}
            onChange={onChangeHeaderRules}
          />

          <RuleMatcherListEditor
            title="3. Body / JSONPath Matchers (+20 pts each)"
            titleColorClass="text-blue-300"
            borderAccentClass="border-blue-500/40"
            description="Match top-level or nested JSON fields (e.g. $.customerId, $.paymentMethod.type)"
            addButtonLabel="Add Body / JSONPath Rule"
            emptyMessage="No body field rules configured."
            keyPlaceholder="JSONPath / Field (e.g. $.paymentMethod.type)"
            valuePlaceholder="Expected Value (e.g. CREDIT_CARD)"
            defaultNewRule={{ key: '$.', matcher: 'JSONPATH', value: '' }}
            matcherOptions={[
              { value: 'JSONPATH', label: 'JSONPATH (+20)' },
              { value: 'EXACT', label: 'EXACT (+20)' },
              { value: 'REGEX', label: 'REGEX (+5)' },
              { value: 'WILDCARD', label: 'WILDCARD (+2)' },
            ]}
            rules={mockBodyRules}
            onChange={onChangeBodyRules}
          />

          {/* SOAP / XPATH RULES */}
          <div className="pt-3 border-t border-slate-800">
            <div className="flex flex-col items-start gap-2.5 mb-3">
              <div className="w-full">
                <div className="font-semibold text-purple-300 font-mono">
                  4. SOAPAction (+30) &amp; XML XPath Matchers (+20 pts each)
                </div>
                <div className="mt-1 pl-3.5 border-l-2 border-purple-500/40">
                  <p className="text-slate-400 text-[11px] leading-relaxed">
                    Match SOAP 1.1 / 1.2 action headers and XML payload nodes via XPath
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChangeXpathRules([
                    ...mockXpathRules,
                    { key: '//Envelope/Body/', matcher: 'XPATH', value: '' },
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded font-mono whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add XPath Rule
              </button>
            </div>
            <div className="mb-2">
              <input
                type="text"
                placeholder="Optional SOAPAction header (e.g. http://erp.example.com/Billing/IssueInvoice)"
                value={mockFormMeta.soapActionValue}
                onChange={(e) =>
                  onChangeMeta({ ...mockFormMeta, soapActionValue: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 font-mono text-slate-100"
              />
            </div>
            {mockXpathRules.map((rule, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center mt-2">
                <input
                  type="text"
                  placeholder="XPath Expression (e.g. //InvoiceRequest/TaxId)"
                  value={rule.key}
                  onChange={(e) => {
                    const next = [...mockXpathRules];
                    next[idx] = { ...rule, key: e.target.value };
                    onChangeXpathRules(next);
                  }}
                  className="col-span-6 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 font-mono text-slate-100"
                />
                <input
                  type="text"
                  placeholder="Expected XML Node Value"
                  value={rule.value}
                  onChange={(e) => {
                    const next = [...mockXpathRules];
                    next[idx] = { ...rule, value: e.target.value };
                    onChangeXpathRules(next);
                  }}
                  className="col-span-5 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 font-mono text-slate-100"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChangeXpathRules(mockXpathRules.filter((_, i) => i !== idx))
                  }
                  className="col-span-1 flex justify-center text-slate-500 hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Response & Lifecycle */}
          <div className="grid grid-cols-4 gap-3 pt-3 border-t border-slate-800">
            <div>
              <label className="block font-medium text-slate-300 mb-1">HTTP Status</label>
              <input
                type="number"
                value={mockFormMeta.status}
                onChange={(e) =>
                  onChangeMeta({ ...mockFormMeta, status: Number(e.target.value) })
                }
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 font-mono text-slate-100"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Fixed Delay (ms)</label>
              <input
                type="number"
                value={mockFormMeta.delayMs}
                onChange={(e) =>
                  onChangeMeta({ ...mockFormMeta, delayMs: Number(e.target.value) })
                }
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 font-mono text-slate-100"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Priority (Tie-Break)</label>
              <input
                type="number"
                value={mockFormMeta.priority}
                onChange={(e) =>
                  onChangeMeta({ ...mockFormMeta, priority: Number(e.target.value) })
                }
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 font-mono text-slate-100"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Retention</label>
              <select
                value={mockFormMeta.retention}
                onChange={(e) =>
                  onChangeMeta({
                    ...mockFormMeta,
                    retention: e.target.value as 'TTL' | 'PERMANENT',
                  })
                }
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 font-mono text-slate-100"
              >
                <option value="TTL">TTL (24h)</option>
                <option value="PERMANENT">PERMANENT</option>
              </select>
            </div>
          </div>

          <TemplateVariablePicker
            responseBodyJson={mockFormMeta.responseBodyJson}
            onChangeJson={(responseBodyJson) =>
              onChangeMeta({ ...mockFormMeta, responseBodyJson })
            }
            onInsertToken={(token) =>
              onChangeMeta((prev) => ({
                ...prev,
                responseBodyJson: insertTokenIntoJsonTemplate(prev.responseBodyJson, token),
              }))
            }
            previewTokensCount={previewTemplateEvaluation.tokens.length}
            previewRendered={previewTemplateEvaluation.rendered}
          />

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer"
            >
              {editingMockId ? 'Update Mock' : 'Register Mock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
