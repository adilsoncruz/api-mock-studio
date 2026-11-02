import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';

export type FallbackMode = 'MOCK_ONLY' | 'MOCK_THEN_REAL' | 'REAL_ONLY';

export interface ScenarioContextData {
  scenarioId: string;
  executionId: string;
  stepCounter: number;
  version: number;
  bindings: Record<string, { mockId?: string; resolutionMode: 'EXPLICIT' | 'MATCH' }>;
}

export interface MockSDKOptions {
  platformUrl: string;
  apiKey?: string;
  serviceName?: string;
  alwaysTryMock: boolean;
  alwaysTryMockBy?: string[];
  fallbackMode: FallbackMode;
}

const scenarioStorage = new AsyncLocalStorage<ScenarioContextData>();
const localScenarioCache = new Map<string, { data: Omit<ScenarioContextData, 'executionId' | 'stepCounter'>; expiresAt: number }>();

export const SCENARIO_HEADER = 'x-scenario-id';
export const EXECUTION_HEADER = 'x-execution-id';

/**
 * Restify / Express Inbound Middleware:
 * 1. Captures X-Scenario-Id and X-Execution-Id (or generates one for the test run).
 * 2. Stores context in AsyncLocalStorage so all outbound calls share the same executionId & scenarioId.
 * 3. Records the INBOUND_ENTRY request + final response in the Mock API Execution History.
 */
export function createScenarioInboundMiddleware(options: MockSDKOptions) {
  return async function scenarioInboundMiddleware(req: any, res: any, next: () => void) {
    const rawHeader = req.headers?.[SCENARIO_HEADER] || req.headers?.['X-Scenario-Id'];
    const scenarioId = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

    if (!scenarioId || typeof scenarioId !== 'string') {
      return next();
    }

    const rawExecId = req.headers?.[EXECUTION_HEADER] || req.headers?.['X-Execution-Id'];
    const executionId =
      (Array.isArray(rawExecId) ? rawExecId[0] : rawExecId) ||
      `exec_${crypto.randomUUID().slice(0, 8)}`;

    const existing = scenarioStorage.getStore();
    if (existing) {
      return next();
    }

    const baseScenario = await loadScenarioWithCache(scenarioId.trim(), options);
    const contextData: ScenarioContextData = {
      ...baseScenario,
      executionId,
      stepCounter: 0,
    };

    const startTime = Date.now();
    if (res && typeof res.on === 'function') {
      res.on('finish', () => {
        const durationMs = Date.now() - startTime;
        void reportTelemetryStep(options, {
          executionId,
          scenarioId: contextData.scenarioId,
          stepOrder: 0,
          executionMode: 'INBOUND_ENTRY',
          method: (req.method || 'POST').toUpperCase(),
          endpoint: req.url || req.path || '/',
          httpStatus: res.statusCode || 200,
          durationMs,
          requestHeaders: req.headers || {},
          requestBody: req.body || {},
          diagnosticSummary: `Request de entrada capturada pelo SDK (${options.serviceName || 'API em Teste'})`,
        });
      });
    }

    scenarioStorage.run(contextData, () => {
      next();
    });
  };
}

/**
 * Outbound Fetch Wrapper:
 * 1. Propagates both X-Scenario-Id and X-Execution-Id to downstream APIs.
 * 2. Checks the Mock API (/resolve): if matched, returns the Mock (which is saved as MOCKED in history).
 * 3. If NOT mocked in the scenario, executes the real HTTP call AND reports the REAL_CALL result
 *    (status, latency, headers, responseBody) to the Mock API (/telemetry) so the full execution history is saved.
 */
export function createMockAwareFetch(options: MockSDKOptions, baseFetch: typeof fetch = globalThis.fetch) {
  return async function mockAwareFetch(input: string | URL, init?: RequestInit): Promise<Response> {
    const url = new URL(input.toString());
    const method = (init?.method || 'GET').toUpperCase();
    const headers = new Headers(init?.headers || {});
    const activeContext = scenarioStorage.getStore();

    if (activeContext?.scenarioId) {
      headers.set('X-Scenario-Id', activeContext.scenarioId);
      headers.set('X-Execution-Id', activeContext.executionId);
      activeContext.stepCounter += 1;
    }

    const currentStepOrder = activeContext?.stepCounter ?? 1;

    const executeAndRecordRealCall = async (): Promise<Response> => {
      const startReal = Date.now();
      const realResponse = await baseFetch(url, { ...init, headers });
      const durationMs = Date.now() - startReal;

      if (activeContext?.scenarioId) {
        const clonedBody = await realResponse.clone().text().catch(() => '');
        void reportTelemetryStep(
          options,
          {
            executionId: activeContext.executionId,
            scenarioId: activeContext.scenarioId,
            stepOrder: currentStepOrder,
            executionMode: 'REAL_CALL',
            host: url.hostname,
            method,
            endpoint: url.pathname,
            httpStatus: realResponse.status,
            durationMs,
            requestHeaders: Object.fromEntries(headers.entries()),
            requestQuery: Object.fromEntries(url.searchParams.entries()),
            requestBody: init?.body ? safeJsonParse(init.body.toString()) : {},
            responseHeaders: Object.fromEntries(realResponse.headers.entries()),
            responseBody: clonedBody,
            diagnosticSummary: `Chamada Real executada (${url.hostname}${url.pathname}) com X-Scenario-Id propagado.`,
          },
          baseFetch
        );
      }

      return realResponse;
    };

    if (options.fallbackMode === 'REAL_ONLY') {
      return executeAndRecordRealCall();
    }

    const eligibleByHost =
      options.alwaysTryMock ||
      (options.alwaysTryMockBy ?? []).some((h) => h.toLowerCase() === url.hostname.toLowerCase());

    if (!activeContext && !eligibleByHost) {
      return baseFetch(url, { ...init, headers });
    }

    try {
      const resolveResponse = await baseFetch(`${options.platformUrl.replace(/\/$/, '')}/resolve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(options.apiKey ? { 'X-API-Key': options.apiKey } : {}),
        },
        body: JSON.stringify({
          scenarioId: activeContext?.scenarioId,
          executionId: activeContext?.executionId,
          stepOrder: currentStepOrder,
          scenarioVersion: activeContext?.version,
          request: {
            host: url.hostname,
            method,
            path: url.pathname,
            query: Object.fromEntries(url.searchParams.entries()),
            headers: Object.fromEntries(headers.entries()),
            body: init?.body ? safeJsonParse(init.body.toString()) : undefined,
          },
        }),
      });

      if (resolveResponse.ok) {
        const result = await resolveResponse.json();
        if (result.matched && result.response) {
          return new Response(JSON.stringify(result.response.body ?? {}), {
            status: result.response.status,
            headers: {
              ...result.response.headers,
              'X-Mock-Platform-Resolved': result.selectedMockId,
              'X-Execution-Id': activeContext?.executionId || '',
            },
          });
        }
      }
    } catch (err) {
      if (options.fallbackMode === 'MOCK_ONLY') {
        throw new Error(`Mock Platform unreachable in MOCK_ONLY mode: ${(err as Error).message}`);
      }
    }

    if (options.fallbackMode === 'MOCK_ONLY') {
      throw new Error(`No mock matched for ${method} ${url.toString()} in MOCK_ONLY mode`);
    }

    // Not mocked in scenario -> Call Real API and record REAL_CALL in Execution History
    return executeAndRecordRealCall();
  };
}

async function reportTelemetryStep(
  options: MockSDKOptions,
  payload: Record<string, unknown>,
  fetchImpl: typeof fetch = globalThis.fetch
): Promise<void> {
  try {
    await fetchImpl(`${options.platformUrl.replace(/\/$/, '')}/telemetry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(options.apiKey ? { 'X-API-Key': options.apiKey } : {}),
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-blocking telemetry
  }
}

async function loadScenarioWithCache(
  scenarioId: string,
  options: MockSDKOptions
): Promise<Omit<ScenarioContextData, 'executionId' | 'stepCounter'>> {
  const now = Date.now();
  const cached = localScenarioCache.get(scenarioId);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  try {
    const res = await fetch(`${options.platformUrl.replace(/\/$/, '')}/scenarios/${encodeURIComponent(scenarioId)}`);
    if (res.ok) {
      const sc = await res.json();
      const data = {
        scenarioId: sc.id,
        version: sc.version ?? 1,
        bindings: sc.bindings ?? {},
      };
      localScenarioCache.set(scenarioId, { data, expiresAt: now + 30_000 });
      return data;
    }
  } catch {
    // Safe fallback if control plane is temporarily unreachable
  }

  return { scenarioId, version: 1, bindings: {} };
}

function safeJsonParse(raw: string): Record<string, unknown> | undefined {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}
