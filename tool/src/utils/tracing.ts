import type { StudioRequestHistoryItem, StudioTraceSession } from '../types';

export function getEffectiveHost(item: {
  host?: string;
  endpoint: string;
  requestHeaders?: Record<string, string>;
  originApiId?: string;
  targetApiId?: string;
}): string {
  if (item.host) return item.host;
  const headers = item.requestHeaders || {};
  if (headers['Host']) return headers['Host'];
  if (headers['host']) return headers['host'];
  // Fallbacks for microservices in multi-hop scenario
  if (item.endpoint.includes('/estoque') || item.endpoint.includes('/stock')) return 'localhost:8083';
  if (item.endpoint.includes('/pagamentos') || item.endpoint.includes('/payments')) return 'localhost:8082';
  if (item.endpoint.includes('/antifraude') || item.endpoint.includes('/fraud')) return 'localhost:8084';
  if (item.endpoint.includes('/adquirente') || item.endpoint.includes('/acquirer')) return 'localhost:8086';
  return 'localhost';
}

export function orderTraceSteps(items: StudioRequestHistoryItem[]): StudioRequestHistoryItem[] {
  // Separate top-level orchestrator calls and downstream sub-requests
  const subRequests: StudioRequestHistoryItem[] = [];
  const topLevel: StudioRequestHistoryItem[] = [];

  for (const item of items) {
    const isSub =
      Boolean(item.parentEndpoint) ||
      item.endpoint === '/v1/adquirente/autorizar' ||
      item.originApiId === 'api_pagamento' ||
      item.integrationId === 'int_adquirente';

    if (isSub) {
      subRequests.push(item);
    } else {
      topLevel.push(item);
    }
  }

  // Sort top-level requests chronologically
  topLevel.sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const ordered: StudioRequestHistoryItem[] = [];
  const placedSubs = new Set<string>();

  for (const parent of topLevel) {
    ordered.push(parent);

    const isMock =
      parent.executionMode === 'MOCKED' ||
      parent.matchingResult === 'MATCHED' ||
      Boolean(parent.selectedMockId);

    // CRITICAL INVARIANT: A MOCKED request CAN NEVER have a sub-request!
    // Mocks return immediately without running business logic.
    // Only REAL API calls (such as payment gateway) invoke downstream services.
    if (!isMock) {
      const children = subRequests.filter((sub) => {
        if (placedSubs.has(sub.id)) return false;
        if (sub.parentEndpoint) {
          return sub.parentEndpoint === parent.endpoint;
        }
        // Downstream mapping: Payment Service calls Acquirer
        if (
          parent.endpoint.includes('/pagamentos') ||
          parent.endpoint.includes('/payments')
        ) {
          return (
            sub.endpoint.includes('/adquirente') ||
            sub.originApiId === 'api_pagamento' ||
            sub.integrationId === 'int_adquirente'
          );
        }
        return false;
      });

      // Sort children chronologically
      children.sort(
        (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      );

      for (const child of children) {
        ordered.push(child);
        placedSubs.add(child.id);
      }
    }
  }

  // Any remaining orphan sub-requests (if parent wasn't found in topLevel)
  for (const sub of subRequests) {
    if (!placedSubs.has(sub.id)) {
      ordered.push(sub);
      placedSubs.add(sub.id);
    }
  }

  return ordered;
}

export function groupIntoTraceSessions(items: StudioRequestHistoryItem[]): StudioTraceSession[] {
  const map = new Map<string, StudioRequestHistoryItem[]>();

  for (const item of items) {
    // Group by traceId or executionId. If neither is present, treat item as a single-request session using item.id.
    const tid = item.traceId || item.executionId || item.id;
    if (!map.has(tid)) {
      map.set(tid, []);
    }
    map.get(tid)!.push(item);
  }

  const sessions: StudioTraceSession[] = [];

  for (const [tid, sessionItems] of map.entries()) {
    // Order steps into proper logical hierarchy: top-level calls followed strictly by their own sub-requests.
    // A mock request CAN NEVER HAVE A SUB-REQUEST.
    const sorted = orderTraceSteps(sessionItems);

    const earliest = sorted[0];
    const latest = sorted[sorted.length - 1];
    const startTime = new Date(earliest.timestamp).getTime();
    const endTime = new Date(latest.timestamp).getTime() + (latest.durationMs || 0);
    const totalDuration =
      Math.max(0, endTime - startTime) ||
      sorted.reduce((acc, s) => acc + (s.durationMs || 0), 0);

    const mockedCount = sorted.filter(
      (s) =>
        s.executionMode === 'MOCKED' ||
        s.matchingResult === 'MATCHED' ||
        Boolean(s.selectedMockId)
    ).length;

    const realCount = sorted.filter(
      (s) =>
        s.executionMode === 'REAL_CALL' ||
        s.matchingResult === 'REAL_CALL' ||
        (!s.selectedMockId && s.executionMode !== 'INBOUND_ENTRY')
    ).length;

    const hasError = sorted.some((s) => s.httpStatus >= 400);
    const hasSuccess = sorted.some((s) => s.httpStatus < 400);
    const status: 'SUCCESS' | 'ERROR' | 'PARTIAL' =
      hasError && hasSuccess ? 'PARTIAL' : hasError ? 'ERROR' : 'SUCCESS';

    sessions.push({
      traceId: tid,
      scenarioId: sorted.find((s) => s.scenarioId && s.scenarioId !== 'nenhum')?.scenarioId,
      projectId: sorted.find((s) => s.projectId)?.projectId,
      startedAt: earliest.timestamp,
      durationMs: totalDuration,
      totalSteps: sorted.length,
      mockedCount,
      realCount,
      status,
      steps: sorted,
    });
  }

  // Sort sessions descending by startedAt
  return sessions.sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  );
}
