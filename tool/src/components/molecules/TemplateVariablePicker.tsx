import React, { useState } from 'react';
import { Plus } from 'lucide-react';

interface TemplateVariablePickerProps {
  responseBodyJson: string;
  onChangeJson: (nextJson: string) => void;
  onInsertToken: (token: string) => void;
  previewTokensCount: number;
  previewRendered: string;
}

export const TemplateVariablePicker: React.FC<TemplateVariablePickerProps> = ({
  responseBodyJson,
  onChangeJson,
  onInsertToken,
  previewTokensCount,
  previewRendered,
}) => {
  const [selectedTemplateVar, setSelectedTemplateVar] = useState<string>('{{$.customerId}}');

  return (
    <div className="pt-4 border-t border-slate-800 space-y-3.5">
      <div>
        <label className="block font-semibold text-slate-200 font-mono text-xs">
          5. Dynamic Response Body Template
        </label>
        <div className="mt-1.5 pl-3.5 border-l-2 border-slate-700">
          <p className="text-slate-400 text-xs leading-relaxed">
            Defina o payload de resposta (JSON ou XML). Você pode usar um JSON fixo ou inserir
            variáveis dinâmicas extraídas da requisição (
            <code className="text-blue-300">JSONPath</code>,{' '}
            <code className="text-emerald-300">Query</code>,{' '}
            <code className="text-emerald-300">Headers</code>).
          </p>
        </div>
      </div>

      <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg space-y-2 overflow-hidden">
        <div className="text-[11px] font-mono text-slate-400">
          Inserir variável dinâmica no JSON:
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <select
            value={selectedTemplateVar}
            onChange={(e) => setSelectedTemplateVar(e.target.value)}
            className="w-full sm:flex-1 min-w-0 bg-slate-900 border border-slate-800 rounded px-3 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-blue-500"
          >
            <optgroup label="Request Body (JSONPath)">
              <option value="{{$.customerId}}">
                {'{{$.customerId}}'} — ID do Cliente no Body
              </option>
              <option value="{{$.amount}}">
                {'{{$.amount}}'} — Valor da Transação no Body
              </option>
              <option value="{{$.currency}}">
                {'{{$.currency}}'} — Moeda no Body
              </option>
              <option value="{{$.paymentMethod.type}}">
                {'{{$.paymentMethod.type}}'} — Tipo de Pagamento no Body
              </option>
              <option value='{{request.body.template || "RECEIPT_PDF"}}'>
                {'{{request.body.template || "RECEIPT_PDF"}}'} — Campo com Fallback
              </option>
            </optgroup>
            <optgroup label="Query Params & Headers (Handlebars)">
              <option value="{{request.query.channel}}">
                {'{{request.query.channel}}'} — Query Param: channel
              </option>
              <option value="{{request.query.region}}">
                {'{{request.query.region}}'} — Query Param: region
              </option>
              <option value="{{request.headers.X-Client-Type}}">
                {'{{request.headers.X-Client-Type}}'} — Header: X-Client-Type
              </option>
            </optgroup>
            <optgroup label="Contexto & Geradores">
              <option value="{{scenarioId}}">
                {'{{scenarioId}}'} — ID do Cenário Ativo (X-Scenario-Id)
              </option>
              <option value="{{uuid}}">{'{{uuid}}'} — UUID v4 Gerado</option>
              <option value="{{now}}">{'{{now}}'} — Data/Hora Atual (ISO-8601)</option>
            </optgroup>
          </select>
          <button
            type="button"
            onClick={() => onInsertToken(selectedTemplateVar)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-mono font-semibold text-xs rounded whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Inserir no JSON
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <div className="flex items-center justify-between text-xs font-mono text-slate-300 mb-1.5">
            <span>Template Source (JSON / XML)</span>
            <span className="text-[11px] text-slate-500">Editável</span>
          </div>
          <textarea
            rows={7}
            value={responseBodyJson}
            onChange={(e) => onChangeJson(e.target.value)}
            className="w-full h-[168px] bg-slate-950 border border-slate-800 rounded-lg p-3.5 font-mono text-xs leading-relaxed text-slate-100 focus:outline-none focus:border-blue-500"
          />
        </div>
        <div>
          <div className="flex items-center justify-between gap-2 text-xs font-mono text-slate-300 mb-1.5">
            <span className="truncate">Preview Renderizado</span>
            <span className="text-[11px] text-emerald-400 whitespace-nowrap shrink-0">
              {previewTokensCount} variável(is) dinâmica(s)
            </span>
          </div>
          <pre className="w-full h-[168px] overflow-auto bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 font-mono text-xs leading-relaxed text-emerald-300">
            {previewRendered}
          </pre>
        </div>
      </div>
    </div>
  );
};
