import React, { useState, useMemo } from 'react';
import { Edit3, Trash2, RotateCcw } from 'lucide-react';
import type { Integration, MockDefinition } from '../types';
import { HttpStatusText } from '../components/atoms/HttpStatusText';
import { MethodLabel } from '../components/atoms/MethodLabel';
import { SearchFilterBar } from '../components/molecules/SearchFilterBar';

interface MockRegistryPageProps {
  mocks: MockDefinition[];
  integrations?: Integration[];
  onNewMockClick: () => void;
  onEditMockClick: (mock: MockDefinition) => void;
  onDeleteMockClick: (mockId: string) => void;
}

export const MockRegistryPage: React.FC<MockRegistryPageProps> = ({
  mocks,
  integrations = [],
  onNewMockClick,
  onEditMockClick,
  onDeleteMockClick,
}) => {
  const [mockFilterHost, setMockFilterHost] = useState<string>('ALL');
  const [mockFilterIntegration, setMockFilterIntegration] = useState<string>('ALL');
  const [mockFilterStatus, setMockFilterStatus] = useState<string>('ALL');
  const [mockSearch, setMockSearch] = useState<string>('');

  const uniqueHosts = useMemo(
    () => Array.from(new Set(mocks.map((m) => m.request.host))),
    [mocks]
  );

  const uniqueIntegrations = useMemo(() => {
    const ids = new Set<string>();
    integrations.forEach((i) => {
      if (i.id) ids.add(i.id);
    });
    mocks.forEach((m) => {
      if (m.integrationId) ids.add(m.integrationId);
    });
    return Array.from(ids).sort();
  }, [mocks, integrations]);

  const hasUnassignedIntegration = useMemo(
    () => mocks.some((m) => !m.integrationId),
    [mocks]
  );

  const uniqueStatuses = useMemo(() => {
    const codes = new Set<number>(mocks.map((m) => m.response.status));
    return Array.from(codes).sort((a, b) => a - b);
  }, [mocks]);

  const hasActiveFilters =
    mockSearch.trim() !== '' ||
    mockFilterHost !== 'ALL' ||
    mockFilterIntegration !== 'ALL' ||
    mockFilterStatus !== 'ALL';

  const resetFilters = () => {
    setMockSearch('');
    setMockFilterHost('ALL');
    setMockFilterIntegration('ALL');
    setMockFilterStatus('ALL');
  };

  const filteredMocks = useMemo(() => {
    return mocks.filter((m) => {
      if (mockFilterHost !== 'ALL' && m.request.host !== mockFilterHost) return false;

      if (mockFilterIntegration !== 'ALL') {
        if (mockFilterIntegration === 'UNASSIGNED') {
          if (m.integrationId) return false;
        } else if (m.integrationId !== mockFilterIntegration) {
          return false;
        }
      }

      if (mockFilterStatus !== 'ALL') {
        const status = m.response.status;
        if (mockFilterStatus === '2XX' && (status < 200 || status >= 300)) return false;
        if (mockFilterStatus === '4XX' && (status < 400 || status >= 500)) return false;
        if (mockFilterStatus === '5XX' && (status < 500 || status >= 600)) return false;
        if (
          mockFilterStatus !== '2XX' &&
          mockFilterStatus !== '4XX' &&
          mockFilterStatus !== '5XX' &&
          String(status) !== mockFilterStatus
        ) {
          return false;
        }
      }

      if (mockSearch.trim()) {
        const q = mockSearch.trim().toLowerCase();
        return (
          m.name.toLowerCase().includes(q) ||
          m.id.toLowerCase().includes(q) ||
          (m.integrationId ?? '').toLowerCase().includes(q) ||
          String(m.response.status).includes(q) ||
          m.request.host.toLowerCase().includes(q) ||
          (m.request.path?.value ?? '').toLowerCase().includes(q) ||
          (m.scenarioId ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [mocks, mockFilterHost, mockFilterIntegration, mockFilterStatus, mockSearch]);

  return (
    <div className="space-y-6">
      <SearchFilterBar
        value={mockSearch}
        onChange={setMockSearch}
        placeholder="Search by mock name, ID, integration ID, or HTTP status..."
        actionLabel="Create Mock"
        onAction={onNewMockClick}
        filters={
          <>
            <select
              value={mockFilterIntegration}
              onChange={(e) => setMockFilterIntegration(e.target.value)}
              aria-label="Filter by Integration ID"
              className="px-2.5 py-1.5 text-xs font-mono bg-slate-950 border border-slate-800 rounded-md text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="ALL">Integration: All</option>
              {uniqueIntegrations.map((integId) => (
                <option key={integId} value={integId}>
                  {integId}
                </option>
              ))}
              {hasUnassignedIntegration && (
                <option value="UNASSIGNED">Unassigned (Global)</option>
              )}
            </select>

            <select
              value={mockFilterStatus}
              onChange={(e) => setMockFilterStatus(e.target.value)}
              aria-label="Filter by HTTP Status"
              className="px-2.5 py-1.5 text-xs font-mono bg-slate-950 border border-slate-800 rounded-md text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="ALL">HTTP Status: All</option>
              <optgroup label="Status Class">
                <option value="2XX">2xx Success</option>
                <option value="4XX">4xx Client Error</option>
                <option value="5XX">5xx Server Error</option>
              </optgroup>
              {uniqueStatuses.length > 0 && (
                <optgroup label="Exact Status Code">
                  {uniqueStatuses.map((code) => (
                    <option key={code} value={String(code)}>
                      HTTP {code}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono text-slate-400 hover:text-slate-200 bg-slate-950 border border-slate-800 rounded-md transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMockFilterHost('ALL')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mockFilterHost === 'ALL'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              All Hosts ({mocks.length})
            </button>
            {uniqueHosts.map((host) => (
              <button
                key={host}
                type="button"
                onClick={() => setMockFilterHost(host)}
                className={`px-3 py-1.5 text-xs font-mono rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mockFilterHost === host
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                {host}
              </button>
            ))}
          </div>

          <span className="text-xs font-mono text-slate-400 tabular-nums">
            Showing <strong className="text-slate-200">{filteredMocks.length}</strong> of{' '}
            {mocks.length} mocks
          </span>
        </div>
      </SearchFilterBar>

      <div className="border border-slate-800 rounded-lg bg-slate-900/30 px-5 py-3.5 flex flex-col gap-1.5 text-xs font-mono tabular-nums text-slate-400">
        <div className="font-sans font-semibold text-slate-200">
          Additive Specificity Score Per Matched Field (Host + Method = Mandatory Filter, 0 pts):
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span>Path Exact +30</span>
          <span aria-hidden="true">·</span>
          <span>SOAPAction +30</span>
          <span aria-hidden="true">·</span>
          <span>Each Body / JSONPath Field +20</span>
          <span aria-hidden="true">·</span>
          <span>Each XML XPath +20</span>
          <span aria-hidden="true">·</span>
          <span>Each Query Param +10</span>
          <span aria-hidden="true">·</span>
          <span>Each Header +10</span>
          <span aria-hidden="true">·</span>
          <span>Regex +5</span>
        </div>
      </div>

      <div className="border border-slate-800 rounded-lg divide-y divide-slate-800 overflow-hidden bg-slate-900/40">
        {filteredMocks.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-xs font-mono text-slate-400">
              No mocks match the current search or filter criteria.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono text-blue-400 hover:text-blue-300 bg-slate-950 border border-slate-800 rounded transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear all filters
              </button>
            )}
          </div>
        ) : (
          filteredMocks.map((mock) => {
          const isExpired =
            mock.retention !== 'PERMANENT' &&
            mock.expiresAt &&
            new Date(mock.expiresAt).getTime() <= Date.now();

          const queryEntries = Object.entries(mock.request.query ?? {});
          const headerEntries = Object.entries(mock.request.headers ?? {});
          const bodyEntries = Object.entries(mock.request.bodyFields ?? {});
          const xpathEntries = Object.entries(mock.request.xpath ?? {});
          const totalRules =
            queryEntries.length +
            headerEntries.length +
            bodyEntries.length +
            xpathEntries.length +
            (mock.request.soapAction ? 1 : 0);

          const rawStr =
            typeof mock.response.body === 'string'
              ? mock.response.body
              : JSON.stringify(mock.response.body ?? {});
          const dynamicMatches = Array.from(
            new Set(rawStr.match(/\{\{\s*[^}]+?\s*\}\}|\$\{\s*[^}]+?\s*\}/g) || [])
          );

          return (
            <div
              key={mock.id}
              className="p-5 hover:bg-slate-900/70 transition-colors space-y-3 text-xs"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono font-bold text-sm text-slate-100">{mock.id}</span>
                    <span className="text-slate-400">— {mock.name}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums shrink-0">
                  <HttpStatusText status={mock.response.status} />
                  {mock.response.delay && (
                    <>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-300">Delay: {mock.response.delay.value}ms</span>
                    </>
                  )}
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-300">
                    Prioridade: <strong className="text-slate-100">{mock.priority}</strong>
                  </span>
                  <span className="text-slate-600">·</span>
                  {isExpired ? (
                    <span className="text-red-400 font-semibold">EXPIRADO</span>
                  ) : mock.retention === 'PERMANENT' ? (
                    <span className="text-emerald-400">PERMANENT</span>
                  ) : (
                    <span className="text-slate-300">
                      TTL ({Math.round(mock.ttlSeconds / 3600)}h)
                    </span>
                  )}

                  <div className="inline-flex items-center gap-1.5 ml-2">
                    <button
                      type="button"
                      onClick={() => onEditMockClick(mock)}
                      title="Editar Mock"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono text-slate-200 hover:text-blue-400 bg-slate-950 border border-slate-800 rounded transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMockClick(mock.id)}
                      title="Excluir Mock"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono text-slate-400 hover:text-red-400 bg-slate-950 border border-slate-800 rounded transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Excluir
                    </button>
                  </div>
                </div>
              </div>

              <div className="pl-3.5 border-l-2 border-slate-700 space-y-1.5 font-mono">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-200">
                  <MethodLabel method={mock.request.method} />
                  <span className="font-semibold text-slate-100">
                    {mock.request.host}
                    {mock.request.path?.value || '/*'}
                  </span>
                  <span className="text-slate-500">
                    (Path Matcher: {mock.request.path?.matcher || 'ANY'})
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
                  <div>
                    <span className="text-slate-500">Cenário: </span>
                    <span className="text-blue-400 font-semibold">
                      {mock.scenarioId || 'GLOBAL'}
                    </span>
                  </div>
                  {mock.integrationId && (
                    <div>
                      <span className="text-slate-500">Integração: </span>
                      <span className="text-slate-200">{mock.integrationId}</span>
                    </div>
                  )}
                  {dynamicMatches.length > 0 && (
                    <div>
                      <span className="text-slate-500">Response Template: </span>
                      <span className="text-emerald-400">
                        {dynamicMatches.length} variável(is) dinâmica(s) (
                        {dynamicMatches.slice(0, 3).join(', ')})
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {totalRules > 0 && (
                <div className="pt-2 border-t border-slate-800/70 flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span className="text-slate-400">Regras de Match:</span>
                  {queryEntries.map(([k, v]) => (
                    <span
                      key={`q-${k}`}
                      className="bg-slate-950 px-2.5 py-1 rounded border border-slate-800 text-emerald-300"
                    >
                      Query: {k} = &quot;{v.value}&quot;{' '}
                      <span className="text-slate-500">(+10)</span>
                    </span>
                  ))}
                  {headerEntries.map(([k, v]) => (
                    <span
                      key={`h-${k}`}
                      className="bg-slate-950 px-2.5 py-1 rounded border border-slate-800 text-slate-200"
                    >
                      Header: {k} = &quot;{v.value}&quot;{' '}
                      <span className="text-slate-500">(+10)</span>
                    </span>
                  ))}
                  {bodyEntries.map(([k, v]) => (
                    <span
                      key={`b-${k}`}
                      className="bg-slate-950 px-2.5 py-1 rounded border border-slate-800 text-blue-300"
                    >
                      Body: {k} = &quot;{v.value}&quot;{' '}
                      <span className="text-slate-500">(+20)</span>
                    </span>
                  ))}
                  {mock.request.soapAction && (
                    <span className="bg-slate-950 px-2.5 py-1 rounded border border-slate-800 text-amber-300">
                      SOAPAction: {mock.request.soapAction.value}{' '}
                      <span className="text-slate-500">(+30)</span>
                    </span>
                  )}
                  {xpathEntries.map(([k, v]) => (
                    <span
                      key={`x-${k}`}
                      className="bg-slate-950 px-2.5 py-1 rounded border border-slate-800 text-purple-300"
                    >
                      XPath: {k} = &quot;{v.value}&quot;{' '}
                      <span className="text-slate-500">(+20)</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        }))}
      </div>
    </div>
  );
};
