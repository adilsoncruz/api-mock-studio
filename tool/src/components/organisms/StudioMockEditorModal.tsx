import React, { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  FolderGit2,
  Layers,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type {
  HttpMethod,
  MatchingCondition,
  MatchingConditionOperator,
  MatchingConditionSource,
  MatchingRuleGroup,
  StudioApi,
  StudioEntityStatus,
  StudioMock,
  StudioScenario,
} from '../../types';
import { HttpMethodBadge, HttpStatusBadge } from '../atoms/StudioBadges';

interface StudioMockEditorModalProps {
  initialMock?: StudioMock | null;
  scenarios: StudioScenario[];
  apis: StudioApi[];
  defaultScenarioId?: string;
  onClose: () => void;
  onSave: (mockPayload: Partial<StudioMock>, isEdit: boolean) => Promise<void>;
}

type EditorTab = 'general' | 'matching' | 'response';

const HTTP_METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

const CONDITION_SOURCES: Array<{ value: MatchingConditionSource; label: string }> = [
  { value: 'HEADER', label: 'Header' },
  { value: 'QUERY_PARAM', label: 'Query Param' },
  { value: 'PATH_PARAM', label: 'Path Param' },
  { value: 'BODY_JSONPATH', label: 'Body (JSONPath)' },
  { value: 'METHOD', label: 'Método HTTP' },
  { value: 'ENDPOINT', label: 'Endpoint' },
  { value: 'ORIGIN_API', label: 'API de Origem' },
];

const CONDITION_OPERATORS: Array<{ value: MatchingConditionOperator; label: string }> = [
  { value: 'EQUALS', label: 'Igual a (EQUALS)' },
  { value: 'NOT_EQUALS', label: 'Diferente de (NOT_EQUALS)' },
  { value: 'CONTAINS', label: 'Contém (CONTAINS)' },
  { value: 'REGEX', label: 'Expressão Regular (REGEX)' },
  { value: 'EXISTS', label: 'Existe / Presente (EXISTS)' },
  { value: 'GREATER_THAN', label: 'Maior que (>)' },
  { value: 'LESS_THAN', label: 'Menor que (<)' },
];

export const StudioMockEditorModal: React.FC<StudioMockEditorModalProps> = ({
  initialMock,
  scenarios,
  apis,
  defaultScenarioId,
  onClose,
  onSave,
}) => {
  const isEdit = Boolean(initialMock);
  const [activeTab, setActiveTab] = useState<EditorTab>('general');
  const [copiedId, setCopiedId] = useState(false);
  const [saving, setSaving] = useState(false);

  const [mockId] = useState<string>(
    initialMock?.id || `mck_${Math.random().toString(36).slice(2, 10)}`
  );
  const [name, setName] = useState<string>(initialMock?.name || 'mock_compra_sucesso');
  const [description, setDescription] = useState<string>(
    initialMock?.description ||
      'Retorna resposta determinística para chamadas interceptadas no cenário.'
  );
  const [scenarioId, setScenarioId] = useState<string>(
    initialMock?.scenarioId || defaultScenarioId || scenarios[0]?.id || ''
  );
  const [originApiId, setOriginApiId] = useState<string>(initialMock?.originApiId || '');
  const [targetApiId, setTargetApiId] = useState<string>(
    initialMock?.targetApiId || apis[1]?.id || apis[0]?.id || ''
  );
  const [method, setMethod] = useState<HttpMethod>(initialMock?.method || 'POST');
  const [endpoint, setEndpoint] = useState<string>(initialMock?.endpoint || '/payments');
  const [tagsInput, setTagsInput] = useState<string>(
    initialMock?.tags?.join(', ') || 'checkout, 200-ok'
  );
  const [status, setStatus] = useState<StudioEntityStatus>(initialMock?.status || 'Ativo');
  const [ttlSeconds, setTtlSeconds] = useState<number>(initialMock?.ttlSeconds ?? 0);
  const [priority, setPriority] = useState<number>(initialMock?.priority ?? 50);

  // Tab 2: Matching Groups (supports top-level groups + nested subgroups AND/OR)
  const [matchingGroups, setMatchingGroups] = useState<MatchingRuleGroup[]>(
    initialMock?.matchingGroups || [
      {
        id: 'grp_default_1',
        name: 'Grupo Principal de Elegibilidade',
        logicalOperator: 'AND',
        conditions: [
          {
            id: 'cnd_default_1',
            source: 'BODY_JSONPATH',
            field: '$.currency',
            operator: 'EQUALS',
            expectedValue: 'BRL',
            weight: 30,
            required: true,
          },
          {
            id: 'cnd_default_2',
            source: 'HEADER',
            field: 'X-Client-Type',
            operator: 'EQUALS',
            expectedValue: 'premium',
            weight: 20,
            required: false,
          },
        ],
        subGroups: [],
      },
    ]
  );

  // Tab 3: Response (Strictly NO preview panel per specification Section 9.4)
  const [httpStatus, setHttpStatus] = useState<number>(
    initialMock?.response?.status ?? 200
  );
  const [bodyType, setBodyType] = useState<'JSON' | 'TEXT' | 'BINARY' | 'EMPTY'>(
    initialMock?.response?.bodyType || 'JSON'
  );
  const [responseHeaders, setResponseHeaders] = useState<
    Array<{ key: string; value: string }>
  >(
    initialMock?.response?.headers || [
      { key: 'content-type', value: 'application/json' },
      { key: 'x-mock-engine', value: 'api-mock-studio' },
    ]
  );
  const [delayType, setDelayType] = useState<'NONE' | 'FIXED' | 'RANDOM'>(
    initialMock?.response?.delay?.type || 'FIXED'
  );
  const [fixedDelayMs, setFixedDelayMs] = useState<number>(
    initialMock?.response?.delay?.fixedMs ?? 45
  );
  const [minDelayMs, setMinDelayMs] = useState<number>(
    initialMock?.response?.delay?.minMs ?? 50
  );
  const [maxDelayMs, setMaxDelayMs] = useState<number>(
    initialMock?.response?.delay?.maxMs ?? 250
  );
  const [responseBody, setResponseBody] = useState<string>(
    initialMock?.response?.body ||
      JSON.stringify(
        {
          status: 'APPROVED',
          transactionId: '{{uuid}}',
          processedAt: '{{now}}',
          customerId: '{{$.customerId}}',
          currency: 'BRL',
        },
        null,
        2
      )
  );

  const selectedScenario = scenarios.find((s) => s.id === scenarioId);

  const handleCopyMockId = () => {
    navigator.clipboard.writeText(mockId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1500);
  };

  const addTopLevelGroup = () => {
    setMatchingGroups((prev) => [
      ...prev,
      {
        id: `grp_${Date.now()}`,
        name: `Grupo de Regras #${prev.length + 1}`,
        logicalOperator: 'AND',
        conditions: [
          {
            id: `cnd_${Date.now()}`,
            source: 'HEADER',
            field: 'X-Custom-Header',
            operator: 'EQUALS',
            expectedValue: 'valor',
            weight: 20,
            required: false,
          },
        ],
        subGroups: [],
      },
    ]);
  };

  const addSubGroup = (parentGroupId: string) => {
    setMatchingGroups((prev) =>
      prev.map((grp) =>
        grp.id === parentGroupId
          ? {
              ...grp,
              subGroups: [
                ...(grp.subGroups || []),
                {
                  id: `subgrp_${Date.now()}`,
                  name: `Subgrupo Aninhado (${(grp.subGroups?.length || 0) + 1})`,
                  logicalOperator: 'OR',
                  conditions: [
                    {
                      id: `cnd_${Date.now()}`,
                      source: 'QUERY_PARAM',
                      field: 'channel',
                      operator: 'EQUALS',
                      expectedValue: 'MOBILE',
                      weight: 15,
                      required: false,
                    },
                  ],
                },
              ],
            }
          : grp
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetApiId) return;
    setSaving(true);
    try {
      await onSave(
        {
          id: mockId,
          name: name.trim() || mockId,
          description: description.trim(),
          projectId: selectedScenario?.projectId || '',
          scenarioId,
          originApiId: originApiId || '',
          targetApiId,
          method,
          endpoint: endpoint.trim() || '/',
          tags: tagsInput
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          status,
          ttlSeconds,
          priority,
          matchingGroups,
          response: {
            status: Number(httpStatus) || 200,
            bodyType,
            headers: responseHeaders.filter((h) => h.key.trim()),
            delay: {
              type: delayType,
              fixedMs: delayType === 'FIXED' ? Number(fixedDelayMs) : undefined,
              minMs: delayType === 'RANDOM' ? Number(minDelayMs) : undefined,
              maxMs: delayType === 'RANDOM' ? Number(maxDelayMs) : undefined,
            },
            body: bodyType === 'EMPTY' ? '' : responseBody,
          },
        },
        isEdit
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 p-4 pt-[4vh] overflow-y-auto">
      <div className="w-full max-w-5xl h-[88vh] flex flex-col rounded-[8px] bg-[#151B23] border border-[#2A3440] shadow-2xl overflow-hidden shrink-0">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#0B0E13] border-b border-[#2A3440] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <HttpMethodBadge method={method} size="md" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[#E8EDF2] truncate">
                {isEdit ? `Editar Mock: ${name}` : 'Novo Mock'}
              </h2>
              <p className="text-xs text-[#94A0AE] font-mono truncate">
                {endpoint || '/'} · Status HTTP {httpStatus}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#151B23] border border-[#2A3440] text-xs font-mono">
              <span className="text-[#94A0AE]">X-Mock-Id:</span>
              <span className="text-[#E8EDF2]">{mockId}</span>
              <button
                type="button"
                onClick={handleCopyMockId}
                className="ml-1 text-[#94A0AE] hover:text-[#FF7A00] cursor-pointer"
                title="Copiar Mock ID"
              >
                {copiedId ? (
                  <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-[6px] text-[#94A0AE] hover:text-[#E8EDF2] hover:bg-[#1C2530] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Strictly 3 Tabs per Specification Section 9.1: General, Matching, Response */}
        <div className="px-6 bg-[#0B0E13] border-b border-[#2A3440] flex items-center gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`py-3 text-xs font-semibold inline-flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'general'
                ? 'border-[#FF7A00] text-[#E8EDF2]'
                : 'border-transparent text-[#94A0AE] hover:text-[#E8EDF2]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[#FF7A00]" />
            <span>General</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('matching')}
            className={`py-3 text-xs font-semibold inline-flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'matching'
                ? 'border-[#FF7A00] text-[#E8EDF2]'
                : 'border-transparent text-[#94A0AE] hover:text-[#E8EDF2]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF7A00]" />
            <span>Matching</span>
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-[#1C2530] text-[#94A0AE]">
              {matchingGroups.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('response')}
            className={`py-3 text-xs font-semibold inline-flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'response'
                ? 'border-[#FF7A00] text-[#E8EDF2]'
                : 'border-transparent text-[#94A0AE] hover:text-[#E8EDF2]'
            }`}
          >
            <Code2 className="w-3.5 h-3.5 text-[#FF7A00]" />
            <span>Response</span>
            <HttpStatusBadge status={httpStatus} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* TAB 1: GENERAL */}
          {activeTab === 'general' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                    Mock ID (Somente leitura · X-Mock-Id)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={mockId}
                      className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] text-xs font-mono text-[#94A0AE] outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCopyMockId}
                      className="px-3 py-2 rounded-[6px] bg-[#1C2530] hover:bg-[#2A3440] border border-[#2A3440] text-xs font-medium text-[#E8EDF2] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {copiedId ? (
                        <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Copiar</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                    Nome do Mock *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="mock_compra_sucesso"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] text-xs font-mono text-[#E8EDF2] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                    Cenário Associado *
                  </label>
                  <select
                    value={scenarioId}
                    onChange={(e) => setScenarioId(e.target.value)}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] text-xs text-[#E8EDF2] outline-none"
                  >
                    {scenarios.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.name} ({sc.id})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                  Descrição
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descreva o propósito técnico deste mock dentro do cenário..."
                  className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] text-xs text-[#E8EDF2] outline-none"
                />
              </div>

              {/* Origin API (Optional) & Target API (Mandatory) */}
              <div className="p-4 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94A0AE] mb-1">
                    API de Origem (Opcional)
                  </label>
                  <p className="text-[11px] text-[#94A0AE] mb-2">
                    Quando vazio, o mock responde a qualquer serviço que chame a API de Destino.
                  </p>
                  <select
                    value={originApiId}
                    onChange={(e) => setOriginApiId(e.target.value)}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#151B23] border border-[#2A3440] focus:border-[#FF7A00] text-xs text-[#E8EDF2] outline-none"
                  >
                    <option value="">Qualquer API de Origem (Global para a API de Destino)</option>
                    {apis.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} [ID: {a.id}] · {a.baseUrl}
                      </option>
                    ))}
                  </select>
                  {originApiId && (
                    <div className="mt-2 text-[11px] font-mono text-[#60A5FA] bg-[#121822] px-2 py-1 rounded border border-[#1E293B] flex items-center gap-2">
                      <span>originApiId:</span>
                      <strong className="text-white">{originApiId}</strong>
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-[#E8EDF2]">
                      API de Destino (targetApiId) *
                    </label>
                    {targetApiId && (
                      <span className="text-[11px] font-mono text-[#FFB366] bg-[#291804] px-1.5 py-0.5 rounded border border-[#F59E0B]/30">
                        targetApiId: {targetApiId}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#94A0AE] mb-2">
                    Serviço cuja chamada será interceptada e respondida pelo Mock Server.
                  </p>
                  <select
                    required
                    value={targetApiId}
                    onChange={(e) => setTargetApiId(e.target.value)}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#151B23] border border-[#2A3440] focus:border-[#FF7A00] text-xs text-[#E8EDF2] outline-none"
                  >
                    {apis.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} [ID: {a.id}] · {a.baseUrl}
                      </option>
                    ))}
                  </select>
                  {targetApiId && (
                    <div className="mt-2 text-[11px] font-mono text-[#FFB366] bg-[#121822] px-2 py-1 rounded border border-[#1E293B] flex items-center justify-between">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="text-[#94A0AE]">Host de Destino:</span>
                        <strong className="text-white">{apis.find((a) => a.id === targetApiId)?.baseUrl || '-'}</strong>
                      </div>
                      <span className="text-[10px] text-[#4ADE80]">INTERCEPTADO PELO PROXY</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Method, Endpoint, Status, TTL */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                    Método HTTP *
                  </label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as HttpMethod)}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] text-xs font-mono text-[#E8EDF2] outline-none"
                  >
                    {HTTP_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                    Endpoint *
                  </label>
                  <input
                    type="text"
                    required
                    value={endpoint}
                    onChange={(e) => setEndpoint(e.target.value)}
                    placeholder="/payments"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] text-xs font-mono text-[#E8EDF2] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                    Status do Mock
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as StudioEntityStatus)}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] text-xs text-[#E8EDF2] outline-none"
                  >
                    <option value="Ativo">Ativo</option>
                    <option value="Inativo">Inativo</option>
                    <option value="Expirando">Expirando</option>
                    <option value="Erro">Erro</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                    Expiração (TTL)
                  </label>
                  <select
                    value={ttlSeconds}
                    onChange={(e) => setTtlSeconds(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] text-xs font-mono text-[#E8EDF2] outline-none"
                  >
                    <option value={0}>Sem expiração (Permanente)</option>
                    <option value={3600}>1 hora (3.600s)</option>
                    <option value={14400}>4 horas (14.400s)</option>
                    <option value={86400}>24 horas (86.400s)</option>
                    <option value={604800}>7 dias (604.800s)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                    Prioridade de Desempate
                  </label>
                  <input
                    type="number"
                    value={priority}
                    onChange={(e) => setPriority(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] text-xs font-mono text-[#E8EDF2] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                    Tags (separadas por vírgula)
                  </label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="checkout, cartao, vip"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] text-xs text-[#E8EDF2] outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MATCHING */}
          {activeTab === 'matching' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-[6px] bg-[#0B0E13] border border-[#2A3440]">
                <div>
                  <h3 className="text-xs font-semibold text-[#E8EDF2]">
                    Construtor Hierárquico de Regras de Matching (AND / OR)
                  </h3>
                  <p className="text-[11px] text-[#94A0AE]">
                    Defina grupos lógicos, pesos de especificidade e marque condições obrigatórias para elegibilidade.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addTopLevelGroup}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[#1C2530] hover:bg-[#2A3440] border border-[#2A3440] text-xs font-medium text-[#E8EDF2] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#FF7A00]" />
                  <span>Adicionar Grupo</span>
                </button>
              </div>

              {matchingGroups.map((group, gIdx) => (
                <div
                  key={group.id}
                  className="p-4 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#2A3440]">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#FF7A00]/15 text-[#FF9F3D] border border-[#FF7A00]/30 font-mono text-[11px] font-semibold">
                        GRUPO #{gIdx + 1}
                      </span>
                      <input
                        type="text"
                        value={group.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setMatchingGroups((prev) =>
                            prev.map((g) => (g.id === group.id ? { ...g, name: val } : g))
                          );
                        }}
                        className="px-2.5 py-1 rounded-[4px] bg-[#151B23] border border-[#2A3440] text-xs font-medium text-[#E8EDF2] outline-none"
                      />
                      <select
                        value={group.logicalOperator}
                        onChange={(e) => {
                          const op = e.target.value as 'AND' | 'OR';
                          setMatchingGroups((prev) =>
                            prev.map((g) =>
                              g.id === group.id ? { ...g, logicalOperator: op } : g
                            )
                          );
                        }}
                        className="px-2.5 py-1 rounded-[4px] bg-[#1C2530] border border-[#2A3440] font-mono text-xs font-semibold text-[#FF9F3D] outline-none"
                      >
                        <option value="AND">Operador: AND (Todas)</option>
                        <option value="OR">Operador: OR (Qualquer)</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMatchingGroups((prev) =>
                            prev.map((g) =>
                              g.id === group.id
                                ? {
                                    ...g,
                                    conditions: [
                                      ...g.conditions,
                                      {
                                        id: `cnd_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                                        source: 'HEADER',
                                        field: 'X-Header',
                                        operator: 'EQUALS',
                                        expectedValue: '',
                                        weight: 15,
                                        required: false,
                                      },
                                    ],
                                  }
                                : g
                            )
                          );
                        }}
                        className="px-2.5 py-1 rounded-[4px] bg-[#151B23] hover:bg-[#1C2530] border border-[#2A3440] text-[11px] font-medium text-[#E8EDF2] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3 text-[#FF7A00]" />
                        <span>Condição</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => addSubGroup(group.id)}
                        className="px-2.5 py-1 rounded-[4px] bg-[#151B23] hover:bg-[#1C2530] border border-[#2A3440] text-[11px] font-medium text-[#E8EDF2] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FolderGit2 className="w-3 h-3 text-[#FF7A00]" />
                        <span>Subgrupo</span>
                      </button>

                      {matchingGroups.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setMatchingGroups((prev) => prev.filter((g) => g.id !== group.id))
                          }
                          className="p-1 rounded-[4px] text-[#94A0AE] hover:text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Conditions Table inside Group */}
                  <div className="space-y-2">
                    {group.conditions.map((cond: MatchingCondition) => (
                      <div
                        key={cond.id}
                        className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-2 rounded-[6px] bg-[#151B23] border border-[#2A3440]"
                      >
                        <div className="md:col-span-2">
                          <select
                            value={cond.source}
                            onChange={(e) => {
                              const src = e.target.value as MatchingConditionSource;
                              setMatchingGroups((prev) =>
                                prev.map((g) =>
                                  g.id === group.id
                                    ? {
                                        ...g,
                                        conditions: g.conditions.map((c) =>
                                          c.id === cond.id ? { ...c, source: src } : c
                                        ),
                                      }
                                    : g
                                )
                              );
                            }}
                            className="w-full px-2 py-1.5 rounded-[4px] bg-[#0B0E13] border border-[#2A3440] text-xs text-[#E8EDF2] outline-none"
                          >
                            {CONDITION_SOURCES.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="md:col-span-3">
                          <input
                            type="text"
                            value={cond.field}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMatchingGroups((prev) =>
                                prev.map((g) =>
                                  g.id === group.id
                                    ? {
                                        ...g,
                                        conditions: g.conditions.map((c) =>
                                          c.id === cond.id ? { ...c, field: val } : c
                                        ),
                                      }
                                    : g
                                )
                              );
                            }}
                            placeholder="Campo / JSONPath (ex: $.customerId)"
                            className="w-full px-2.5 py-1.5 rounded-[4px] bg-[#0B0E13] border border-[#2A3440] font-mono text-xs text-[#E8EDF2] outline-none"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <select
                            value={cond.operator}
                            onChange={(e) => {
                              const op = e.target.value as MatchingConditionOperator;
                              setMatchingGroups((prev) =>
                                prev.map((g) =>
                                  g.id === group.id
                                    ? {
                                        ...g,
                                        conditions: g.conditions.map((c) =>
                                          c.id === cond.id ? { ...c, operator: op } : c
                                        ),
                                      }
                                    : g
                                )
                              );
                            }}
                            className="w-full px-2 py-1.5 rounded-[4px] bg-[#0B0E13] border border-[#2A3440] text-xs text-[#E8EDF2] outline-none"
                          >
                            {CONDITION_OPERATORS.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="md:col-span-2">
                          <input
                            type="text"
                            value={cond.expectedValue}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMatchingGroups((prev) =>
                                prev.map((g) =>
                                  g.id === group.id
                                    ? {
                                        ...g,
                                        conditions: g.conditions.map((c) =>
                                          c.id === cond.id ? { ...c, expectedValue: val } : c
                                        ),
                                      }
                                    : g
                                )
                              );
                            }}
                            placeholder="Valor esperado"
                            className="w-full px-2.5 py-1.5 rounded-[4px] bg-[#0B0E13] border border-[#2A3440] font-mono text-xs text-[#E8EDF2] outline-none"
                          />
                        </div>

                        <div className="md:col-span-1">
                          <input
                            type="number"
                            value={cond.weight}
                            title="Peso (Score)"
                            onChange={(e) => {
                              const w = Number(e.target.value);
                              setMatchingGroups((prev) =>
                                prev.map((g) =>
                                  g.id === group.id
                                    ? {
                                        ...g,
                                        conditions: g.conditions.map((c) =>
                                          c.id === cond.id ? { ...c, weight: w } : c
                                        ),
                                      }
                                    : g
                                )
                              );
                            }}
                            className="w-full px-2 py-1.5 rounded-[4px] bg-[#0B0E13] border border-[#2A3440] font-mono text-xs text-[#FF9F3D] text-center outline-none"
                          />
                        </div>

                        <div className="md:col-span-2 flex items-center justify-between gap-2 pl-1">
                          <label className="inline-flex items-center gap-1.5 text-[11px] text-[#94A0AE] cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={cond.required}
                              onChange={(e) => {
                                const req = e.target.checked;
                                setMatchingGroups((prev) =>
                                  prev.map((g) =>
                                    g.id === group.id
                                      ? {
                                          ...g,
                                          conditions: g.conditions.map((c) =>
                                            c.id === cond.id ? { ...c, required: req } : c
                                          ),
                                        }
                                      : g
                                  )
                                );
                              }}
                              className="accent-[#FF7A00]"
                            />
                            <span className={cond.required ? 'text-[#FF9F3D] font-semibold' : ''}>
                              Obrigatória
                            </span>
                          </label>

                          <button
                            type="button"
                            onClick={() => {
                              setMatchingGroups((prev) =>
                                prev.map((g) =>
                                  g.id === group.id
                                    ? {
                                        ...g,
                                        conditions: g.conditions.filter((c) => c.id !== cond.id),
                                      }
                                    : g
                                )
                              );
                            }}
                            className="p-1 text-[#94A0AE] hover:text-[#EF4444] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Nested Subgroups */}
                  {group.subGroups && group.subGroups.length > 0 && (
                    <div className="pl-5 border-l-2 border-[#FF7A00]/40 space-y-2.5 mt-2">
                      {group.subGroups.map((sub) => (
                        <div
                          key={sub.id}
                          className="p-3 rounded-[6px] bg-[#151B23] border border-[#2A3440] space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-mono text-[#FF9F3D]">
                                SUBGRUPO ({sub.logicalOperator})
                              </span>
                              <span className="text-xs font-medium text-[#E8EDF2]">
                                {sub.name}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setMatchingGroups((prev) =>
                                  prev.map((g) =>
                                    g.id === group.id
                                      ? {
                                          ...g,
                                          subGroups: (g.subGroups || []).filter(
                                            (s) => s.id !== sub.id
                                          ),
                                        }
                                      : g
                                  )
                                )
                              }
                              className="text-xs text-[#94A0AE] hover:text-[#EF4444] cursor-pointer"
                            >
                              Remover Subgrupo
                            </button>
                          </div>
                          {sub.conditions.map((sc) => (
                            <div
                              key={sc.id}
                              className="flex items-center gap-2 text-xs font-mono text-[#E8EDF2] bg-[#0B0E13] px-3 py-1.5 rounded border border-[#2A3440]"
                            >
                              <span className="text-[#94A0AE]">{sc.source}</span>
                              <span>{sc.field}</span>
                              <span className="text-[#FF9F3D]">{sc.operator}</span>
                              <span>&quot;{sc.expectedValue}&quot;</span>
                              <span className="ml-auto text-[#22C55E]">+{sc.weight} pts</span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: RESPONSE (No preview panel per Specification Section 9.4) */}
          {activeTab === 'response' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                    Status HTTP *
                  </label>
                  <input
                    type="number"
                    required
                    value={httpStatus}
                    onChange={(e) => setHttpStatus(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] text-xs font-mono text-[#E8EDF2] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                    Tipo de Body
                  </label>
                  <select
                    value={bodyType}
                    onChange={(e) =>
                      setBodyType(e.target.value as 'JSON' | 'TEXT' | 'BINARY' | 'EMPTY')
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] text-xs font-mono text-[#E8EDF2] outline-none"
                  >
                    <option value="JSON">JSON (application/json)</option>
                    <option value="TEXT">Texto / XML (text/plain)</option>
                    <option value="BINARY">Binário / Base64</option>
                    <option value="EMPTY">Vazio (Sem Body)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                    Modo de Atraso (Delay)
                  </label>
                  <select
                    value={delayType}
                    onChange={(e) =>
                      setDelayType(e.target.value as 'NONE' | 'FIXED' | 'RANDOM')
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] text-xs text-[#E8EDF2] outline-none"
                  >
                    <option value="NONE">Sem atraso (Imediato)</option>
                    <option value="FIXED">Atraso Fixo (ms)</option>
                    <option value="RANDOM">Atraso Randômico (min/max ms)</option>
                  </select>
                </div>

                <div>
                  {delayType === 'FIXED' && (
                    <>
                      <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                        Duração Fixa (ms)
                      </label>
                      <input
                        type="number"
                        value={fixedDelayMs}
                        onChange={(e) => setFixedDelayMs(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] font-mono text-xs text-[#E8EDF2] outline-none"
                      />
                    </>
                  )}
                  {delayType === 'RANDOM' && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                          Mín (ms)
                        </label>
                        <input
                          type="number"
                          value={minDelayMs}
                          onChange={(e) => setMinDelayMs(Number(e.target.value))}
                          className="w-full px-2.5 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] font-mono text-xs text-[#E8EDF2] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#94A0AE] mb-1.5">
                          Máx (ms)
                        </label>
                        <input
                          type="number"
                          value={maxDelayMs}
                          onChange={(e) => setMaxDelayMs(Number(e.target.value))}
                          className="w-full px-2.5 py-2 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] font-mono text-xs text-[#E8EDF2] outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Response Headers */}
              <div className="p-4 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#E8EDF2]">
                    Headers de Resposta
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setResponseHeaders((prev) => [...prev, { key: '', value: '' }])
                    }
                    className="inline-flex items-center gap-1 text-xs text-[#FF7A00] hover:text-[#FF9F3D] font-medium cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar Header</span>
                  </button>
                </div>

                {responseHeaders.map((hdr, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={hdr.key}
                      onChange={(e) => {
                        const k = e.target.value;
                        setResponseHeaders((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, key: k } : item))
                        );
                      }}
                      placeholder="Header-Name"
                      className="col-span-5 px-2.5 py-1.5 rounded-[4px] bg-[#151B23] border border-[#2A3440] font-mono text-xs text-[#E8EDF2] outline-none"
                    />
                    <input
                      type="text"
                      value={hdr.value}
                      onChange={(e) => {
                        const v = e.target.value;
                        setResponseHeaders((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, value: v } : item))
                        );
                      }}
                      placeholder="Valor ou expressão {{scenarioId}}"
                      className="col-span-6 px-2.5 py-1.5 rounded-[4px] bg-[#151B23] border border-[#2A3440] font-mono text-xs text-[#E8EDF2] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setResponseHeaders((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 flex justify-center text-[#94A0AE] hover:text-[#EF4444] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Large Static & Dynamic Body Editor */}
              {bodyType !== 'EMPTY' && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label className="text-xs font-semibold text-[#E8EDF2]">
                      Body da Resposta (Suporta conteúdo estático e variáveis dinâmicas)
                    </label>
                    <div className="flex items-center gap-1.5">
                      {['{{uuid}}', '{{now}}', '{{$.customerId}}', '{{request.headers.X-Client-Type}}'].map(
                        (token) => (
                          <button
                            key={token}
                            type="button"
                            onClick={() => setResponseBody((prev) => `${prev}\n${token}`)}
                            className="px-2 py-0.5 rounded bg-[#1C2530] hover:bg-[#2A3440] border border-[#2A3440] font-mono text-[10px] text-[#FF9F3D] cursor-pointer"
                          >
                            +{token}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <textarea
                    rows={12}
                    value={responseBody}
                    onChange={(e) => setResponseBody(e.target.value)}
                    className="w-full p-3.5 rounded-[6px] bg-[#0B0E13] border border-[#2A3440] focus:border-[#FF7A00] font-mono text-xs text-[#E8EDF2] leading-relaxed outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {/* Discreet Audit Metadata & Actions Footer (Outside the 3 tabs per Section 9.5) */}
          <div className="pt-4 border-t border-[#2A3440] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#94A0AE] font-mono">
              <span>
                Criado por: <strong className="text-[#E8EDF2]">{initialMock?.createdBy || 'Adilson Cruz'}</strong>
              </span>
              <span>
                Criado em:{' '}
                {initialMock?.createdAt
                  ? new Date(initialMock.createdAt).toLocaleString('pt-BR')
                  : 'Agora'}
              </span>
              {initialMock?.updatedAt && (
                <span>
                  Atualizado em: {new Date(initialMock.updatedAt).toLocaleString('pt-BR')}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-[6px] bg-[#1C2530] hover:bg-[#2A3440] border border-[#2A3440] text-xs font-medium text-[#E8EDF2] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-[6px] bg-[#FF7A00] hover:bg-[#FF9F3D] text-[#0B0E13] font-semibold text-xs cursor-pointer"
              >
                {saving ? 'Salvando...' : isEdit ? 'Salvar Alterações' : 'Criar Mock'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
