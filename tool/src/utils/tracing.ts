import type { StudioRequestHistoryItem, StudioTraceSession } from '../types';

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
    // Sort steps chronologically
    const sorted = [...sessionItems].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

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
