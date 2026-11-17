import express from 'express';
import crypto from 'node:crypto';
import type {
  ApiHealthDiagnostic,
  ApiHealthMonitorResponse,
  EvaluatedConditionDetail,
  EvaluatedMockCandidate,
  HttpMethod,
  MatchInspectorEvaluationResult,
  MatchingCondition,
  MatchingRuleGroup,
  ResolutionStrategy,
  StudioApi,
  StudioMock,
  StudioProject,
  StudioRequestHistoryItem,
  StudioScenario,
  StudioUserRole,
  WorkspaceInvitation,
  WorkspaceMember,
  WorkspaceSettingsConfig,
} from './src/types';
import {
  getProjectsCol,
  getApisCol,
  getScenariosCol,
  getMocksCol,
  getRequestHistoryCol,
  getWorkspaceMembersCol,
  getWorkspaceInvitationsCol,
  getWorkspaceSettingsCol,
  defaultWorkspaceSettings,
} from './db';

const isoFuture = (hoursAhead: number) =>
  new Date(Date.now() + hoursAhead * 3600 * 1000).toISOString();

async function getSettings(): Promise<WorkspaceSettingsConfig> {
  const doc = await getWorkspaceSettingsCol().findOne({ _id: 'default' as any });
  return doc?.config || defaultWorkspaceSettings;
}

function extractJsonPathValue(bodyObj: Record<string, unknown> | undefined, expr: string): string {
  if (!bodyObj) return '';
  const clean = expr.replace(/^\$\./, '').trim();
  const parts = clean.split('.');
  let cur: unknown = bodyObj;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return '';
    }
  }
  if (cur === undefined || cur === null) return '';
  return typeof cur === 'object' ? JSON.stringify(cur) : String(cur);
}

function evaluateSingleCondition(
  cond: MatchingCondition,
  reqCtx: {
    originApiId?: string;
    method: string;
    endpoint: string;
    headers: Record<string, string>;
    query: Record<string, string>;
    bodyObj?: Record<string, unknown>;
    rawBody: string;
  }
): { actualValue: string; matched: boolean } {
  let actual = '';
  switch (cond.source) {
    case 'HEADER': {
      const entry = Object.entries(reqCtx.headers).find(
        ([k]) => k.toLowerCase() === cond.field.toLowerCase()
      );
      actual = entry ? entry[1] : '';
      break;
    }
    case 'QUERY_PARAM': {
      const entry = Object.entries(reqCtx.query).find(
        ([k]) => k.toLowerCase() === cond.field.toLowerCase()
      );
      actual = entry ? entry[1] : '';
      break;
    }
    case 'PATH_PARAM':
    case 'ENDPOINT': {
      actual = reqCtx.endpoint;
      break;
    }
    case 'METHOD': {
      actual = reqCtx.method.toUpperCase();
      break;
    }
    case 'ORIGIN_API': {
      actual = reqCtx.originApiId || '';
      break;
    }
    case 'BODY_JSONPATH': {
      actual = extractJsonPathValue(reqCtx.bodyObj, cond.field);
      break;
    }
  }

  const expected = cond.expectedValue.trim();
  let matched = false;

  switch (cond.operator) {
    case 'EQUALS':
      matched = actual === expected;
      break;
    case 'NOT_EQUALS':
      matched = actual !== '' && actual !== expected;
      break;
    case 'CONTAINS':
      matched = actual.toLowerCase().includes(expected.toLowerCase());
      break;
    case 'EXISTS':
      matched = actual !== '';
      break;
    case 'REGEX':
      try {
        matched = new RegExp(expected).test(actual);
      } catch {
        matched = false;
      }
      break;
    case 'GREATER_THAN':
      matched = Number(actual) > Number(expected);
      break;
    case 'LESS_THAN':
      matched = Number(actual) < Number(expected);
      break;
  }

  return { actualValue: actual, matched };
}

export async function evaluateMatchInspectorRequest(payload: {
  scenarioId: string;
  integrationId: string;
  method?: HttpMethod;
  endpoint?: string;
  headers?: Record<string, string>;
  query?: Record<string, string>;
  body?: string;
  recordInHistory?: boolean;
}): Promise<MatchInspectorEvaluationResult> {
  const startTime = performance.now();
  const scenariosCol = getScenariosCol();
  const apisCol = getApisCol();
  const mocksCol = getMocksCol();

  const scenario = payload.scenarioId
    ? await scenariosCol.findOne({ id: payload.scenarioId })
    : await scenariosCol.findOne();

  if (!scenario || !scenario.integrations || scenario.integrations.length === 0) {
    return {
      evaluatedAt: new Date().toISOString(),
      evaluationTimeMs: Math.max(1, Math.round(performance.now() - startTime)),
      scenarioId: payload.scenarioId || '',
      scenarioName: scenario?.name || 'Cenário não encontrado',
      integrationId: payload.integrationId || '',
      integrationName: 'Nenhuma integração configurada',
      originApiName: 'Origem',
      targetApiName: 'Destino',
      resolutionStrategy: 'AUTOMATIC_MATCHING',
      selectedMock: null,
      candidatesCount: 0,
      candidates: [],
      directLookupDiagnostic: {
        requestedMockId: '',
        found: false,
        belongsToScenario: false,
        status: 'Não encontrado',
        explanation: 'Cenário ou integrações não encontrados no MongoDB local.',
      },
    };
  }

  const integration =
    scenario.integrations.find((i) => i.id === payload.integrationId) ||
    scenario.integrations[0];

  const originApi = integration.originApiId
    ? await apisCol.findOne({ id: integration.originApiId })
    : null;
  const targetApi = integration.targetApiId
    ? await apisCol.findOne({ id: integration.targetApiId })
    : null;

  const method = (payload.method || integration.method).toUpperCase() as HttpMethod;
  const rawEndpoint = payload.endpoint || integration.endpoint;
  const [cleanEndpoint, inlineQs] = rawEndpoint.split('?', 2);

  const mergedQuery: Record<string, string> = { ...(payload.query || {}) };
  if (inlineQs) {
    const sp = new URLSearchParams(inlineQs);
    for (const [k, v] of sp.entries()) {
      if (!(k in mergedQuery)) mergedQuery[k] = v;
    }
  }

  const headers: Record<string, string> = { ...(payload.headers || {}) };
  const rawBody = payload.body ?? '{}';
  let bodyObj: Record<string, unknown> | undefined;
  try {
    bodyObj = rawBody.trim() ? (JSON.parse(rawBody) as Record<string, unknown>) : undefined;
  } catch {
    bodyObj = undefined;
  }

  const strategy: ResolutionStrategy = integration.resolutionStrategy;

  // 1. DIRECT MOCK ID STRATEGY
  if (strategy === 'DIRECT_MOCK_ID') {
    const headerMockId = Object.entries(headers).find(
      ([k]) => k.toLowerCase() === 'x-mock-id'
    )?.[1];
    const requestedMockId = (headerMockId || integration.directMockId || '').trim();
    const directMock = requestedMockId
      ? await mocksCol.findOne({ id: requestedMockId })
      : null;
    const belongsToScenario = Boolean(
      directMock &&
        directMock.scenarioId === scenario.id &&
        directMock.targetApiId === integration.targetApiId
    );

    const elapsedMs = Math.max(1, Math.round(performance.now() - startTime));

    const result: MatchInspectorEvaluationResult = {
      evaluatedAt: new Date().toISOString(),
      evaluationTimeMs: elapsedMs,
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      integrationId: integration.id,
      integrationName: integration.name,
      originApiName: originApi?.name || integration.originApiId,
      targetApiName: targetApi?.name || integration.targetApiId,
      resolutionStrategy: 'DIRECT_MOCK_ID',
      directMockIdInput: requestedMockId,
      selectedMock: directMock,
      candidatesCount: directMock ? 1 : 0,
      candidates: [],
      directLookupDiagnostic: {
        requestedMockId: requestedMockId || '(não informado)',
        found: Boolean(directMock),
        belongsToScenario,
        status: directMock ? directMock.status : 'Não encontrado',
        explanation: directMock
          ? `A integração "${integration.name}" está configurada com estratégia Direct Mock ID. O Mock Server localizou diretamente o mock "${directMock.name}" (${directMock.id}).`
          : `A integração "${integration.name}" utiliza Direct Mock ID, mas o identificador "${requestedMockId}" não foi encontrado.`,
      },
    };

    if (payload.recordInHistory && directMock) {
      const histItem: StudioRequestHistoryItem = {
        id: `req_${crypto.randomUUID().slice(0, 8)}`,
        timestamp: new Date().toISOString(),
        projectId: scenario.projectId,
        scenarioId: scenario.id,
        integrationId: integration.id,
        originApiId: integration.originApiId,
        targetApiId: integration.targetApiId,
        method,
        endpoint: rawEndpoint,
        httpStatus: directMock.response.status,
        durationMs: directMock.response.delay.fixedMs || 35,
        responseSizeBytes: Buffer.byteLength(directMock.response.body || '', 'utf-8'),
        matchingResult: 'DIRECT_ID',
        resolutionStrategy: 'DIRECT_MOCK_ID',
        selectedMockId: directMock.id,
        selectedMockName: directMock.name,
        requestHeaders: headers,
        requestQuery: mergedQuery,
        requestBody: rawBody,
        responseHeaders: Object.fromEntries(
          (directMock.response.headers || []).map((h) => [h.key, h.value])
        ),
        responseBody: directMock.response.body,
        diagnosticSummary: result.directLookupDiagnostic!.explanation,
        evaluatedRulesCount: 0,
      };
      await getRequestHistoryCol().insertOne(histItem);
    }

    return result;
  }

  // 2. AUTOMATIC MATCHING STRATEGY
  const candidateMocks = await mocksCol
    .find({
      scenarioId: scenario.id,
      targetApiId: integration.targetApiId,
    })
    .toArray();

  const filteredMocks = candidateMocks.filter(
    (m) =>
      m.method.toUpperCase() === method &&
      m.endpoint.split('?')[0] === cleanEndpoint &&
      (!m.originApiId || m.originApiId === integration.originApiId)
  );

  const evaluatedCandidates: EvaluatedMockCandidate[] = filteredMocks.map((mock) => {
    const evaluatedConditions: EvaluatedConditionDetail[] = [];
    const evaluatedGroupsSummary: EvaluatedMockCandidate['evaluatedGroupsSummary'] = [];

    let totalScore = 0;
    let maxPossibleScore = 0;
    let failedRequiredReason: string | undefined;

    const evalGroup = (grp: MatchingRuleGroup): boolean => {
      let matchedInGroup = 0;
      const totalItems = grp.conditions.length + (grp.subGroups?.length || 0);

      for (const cond of grp.conditions) {
        maxPossibleScore += cond.weight;
        const { actualValue, matched } = evaluateSingleCondition(cond, {
          originApiId: integration.originApiId,
          method,
          endpoint: cleanEndpoint,
          headers,
          query: mergedQuery,
          bodyObj,
          rawBody,
        });

        const earnedWeight = matched ? cond.weight : 0;
        totalScore += earnedWeight;
        if (matched) matchedInGroup++;

        if (cond.required && !matched && !failedRequiredReason) {
          failedRequiredReason = `Condição obrigatória não atendida: ${cond.source} [${cond.field}] ${cond.operator} "${cond.expectedValue}"`;
        }

        evaluatedConditions.push({
          conditionId: cond.id,
          groupName: grp.name,
          logicalOperator: grp.logicalOperator,
          source: cond.source,
          field: cond.field,
          operator: cond.operator,
          expectedValue: cond.expectedValue,
          actualValue: actualValue || '(ausente)',
          matched,
          required: cond.required,
          weight: cond.weight,
          earnedWeight,
        });
      }

      if (grp.subGroups) {
        for (const sub of grp.subGroups) {
          const subPassed = evalGroup(sub);
          if (subPassed) matchedInGroup++;
        }
      }

      const groupPassed =
        totalItems === 0
          ? true
          : grp.logicalOperator === 'AND'
          ? matchedInGroup === totalItems
          : matchedInGroup > 0;

      evaluatedGroupsSummary.push({
        groupId: grp.id,
        groupName: grp.name,
        logicalOperator: grp.logicalOperator,
        passed: groupPassed,
        matchedCount: matchedInGroup,
        totalCount: totalItems,
      });

      return groupPassed;
    };

    let allRootGroupsPassed = true;
    for (const rootGrp of mock.matchingGroups || []) {
      const grpResult = evalGroup(rootGrp);
      if (!grpResult) allRootGroupsPassed = false;
    }

    const matched = allRootGroupsPassed && !failedRequiredReason;

    return {
      mockId: mock.id,
      mockName: mock.name,
      httpStatus: mock.response.status,
      eligible: true,
      priority: mock.priority,
      totalScore,
      maxPossibleScore,
      matched,
      selectionReason: matched
        ? `Mock "${mock.name}" atendeu a todos os critérios e grupos de regras com score ${totalScore}.`
        : failedRequiredReason || 'Critérios de correspondência não foram atendidos.',
      rejectionReason: matched ? undefined : failedRequiredReason || 'Critérios não atendidos',
      evaluatedConditions,
      evaluatedGroupsSummary,
    };
  });

  // Sort candidates by score DESC, then priority DESC
  evaluatedCandidates.sort((a, b) => {
    if (a.matched !== b.matched) return a.matched ? -1 : 1;
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return b.priority - a.priority;
  });

  const winningCandidate = evaluatedCandidates.find((c) => c.matched);
  const selectedMock = winningCandidate
    ? filteredMocks.find((m) => m.id === winningCandidate.mockId) || null
    : null;

  const elapsedMs = Math.max(1, Math.round(performance.now() - startTime));

  const result: MatchInspectorEvaluationResult = {
    evaluatedAt: new Date().toISOString(),
    evaluationTimeMs: elapsedMs,
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    integrationId: integration.id,
    integrationName: integration.name,
    originApiName: originApi?.name || integration.originApiId,
    targetApiName: targetApi?.name || integration.targetApiId,
    resolutionStrategy: 'AUTOMATIC_MATCHING',
    selectedMock,
    candidatesCount: evaluatedCandidates.length,
    candidates: evaluatedCandidates,
  };

  if (payload.recordInHistory && selectedMock) {
    const histItem: StudioRequestHistoryItem = {
      id: `req_${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      projectId: scenario.projectId,
      scenarioId: scenario.id,
      integrationId: integration.id,
      originApiId: integration.originApiId,
      targetApiId: integration.targetApiId,
      method,
      endpoint: rawEndpoint,
      httpStatus: selectedMock.response.status,
      durationMs: selectedMock.response.delay.fixedMs || 35,
      responseSizeBytes: Buffer.byteLength(selectedMock.response.body || '', 'utf-8'),
      matchingResult: 'MATCHED',
      resolutionStrategy: 'AUTOMATIC_MATCHING',
      selectedMockId: selectedMock.id,
      selectedMockName: selectedMock.name,
      score: winningCandidate?.totalScore ?? 0,
      requestHeaders: headers,
      requestQuery: mergedQuery,
      requestBody: rawBody,
      responseHeaders: Object.fromEntries(
        (selectedMock.response.headers || []).map((h) => [h.key, h.value])
      ),
      responseBody: selectedMock.response.body,
      diagnosticSummary: `Mock "${selectedMock.name}" selecionado pelo motor com score ${winningCandidate?.totalScore ?? 0}.`,
      evaluatedRulesCount: winningCandidate?.evaluatedConditions.length ?? 0,
    };
    await getRequestHistoryCol().insertOne(histItem);
  }

  return result;
}

const verifyOnboardingByMockEngine = (
  baseUrl: string,
  onboarding?: StudioApi['onboarding'],
  settings?: WorkspaceSettingsConfig
): NonNullable<StudioApi['onboarding']> => {
  const cleanBaseUrl = (baseUrl || '').trim();
  const hostConfigured = /^https?:\/\/.+/i.test(cleanBaseUrl);

  const provider =
    onboarding?.accessGroupProvider ||
    settings?.accessGroupProvider ||
    'AWS_IAM';
  const agIdentity = (onboarding?.accessGroupServiceIdentity || '').trim();
  const agUrl = (onboarding?.accessGroupRequestUrl || '').trim();

  let accessGroupStatus: NonNullable<StudioApi['onboarding']>['accessGroupStatus'] = 'PENDENTE';
  if (agIdentity && agUrl) {
    const matchingReq = (settings?.accessGroupRequests || []).find(
      (r) =>
        r.serviceIdentifier.toLowerCase() === agIdentity.toLowerCase() ||
        r.apiName.toLowerCase() === agIdentity.toLowerCase()
    );
    if (matchingReq && matchingReq.status === 'Pendente') {
      accessGroupStatus = 'EM_ANDAMENTO';
    } else if (onboarding?.accessGroupStatus === 'EM_ANDAMENTO' && agUrl.includes('/pull/')) {
      accessGroupStatus = 'EM_ANDAMENTO';
    } else {
      accessGroupStatus = 'CONCLUIDO';
    }
  } else if (agIdentity || agUrl) {
    accessGroupStatus = 'EM_ANDAMENTO';
  }

  const sdkPrUrl = (onboarding?.sdkPrUrl || '').trim();
  let sdkPrStatus: NonNullable<StudioApi['onboarding']>['sdkPrStatus'] = 'PENDENTE';
  if (sdkPrUrl) {
    const isPrUrl =
      /^https?:\/\/.+/i.test(sdkPrUrl) &&
      (sdkPrUrl.includes('/pull/') || sdkPrUrl.includes('/merge_requests/') || sdkPrUrl.includes('/pr/'));
    sdkPrStatus = isPrUrl ? 'CONCLUIDO' : 'EM_ANDAMENTO';
  }

  const releaseVersion = (onboarding?.releaseVersion || '').trim();
  const releaseDeployUrl = (onboarding?.releaseDeployUrl || '').trim();
  let releaseStatus: NonNullable<StudioApi['onboarding']>['releaseStatus'] = 'PENDENTE';
  if (releaseVersion && releaseDeployUrl) {
    const isPreRelease = /-(rc|beta|alpha|snapshot)/i.test(releaseVersion);
    releaseStatus =
      !isPreRelease && hostConfigured && sdkPrStatus === 'CONCLUIDO'
        ? 'CONCLUIDO'
        : 'EM_ANDAMENTO';
  } else if (releaseVersion || releaseDeployUrl) {
    releaseStatus = 'EM_ANDAMENTO';
  }

  return {
    hostConfigured,
    accessGroupStatus,
    accessGroupProvider: provider,
    accessGroupRequestUrl: agUrl,
    accessGroupServiceIdentity: agIdentity,
    sdkPrStatus,
    sdkLanguage: onboarding?.sdkLanguage || 'Kotlin / Spring',
    sdkPrUrl,
    releaseStatus,
    releaseVersion,
    releaseDeployUrl,
  };
};

const resolveApiStatusFromOnboarding = (
  onboarding: StudioApi['onboarding']
): StudioApi['status'] => {
  if (!onboarding) return 'Em Onboarding';
  const allCompleted =
    onboarding.hostConfigured &&
    onboarding.accessGroupStatus === 'CONCLUIDO' &&
    onboarding.sdkPrStatus === 'CONCLUIDO' &&
    onboarding.releaseStatus === 'CONCLUIDO';
  return allCompleted ? 'Ativa' : 'Em Onboarding';
};

function extractHostFromUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl.startsWith('http') ? rawUrl : `http://${rawUrl}`);
    return url.host.toLowerCase();
  } catch {
    return rawUrl.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase();
  }
}

const buildApiHealthMonitorPayload = async (
  apis: StudioApi[],
  settings: WorkspaceSettingsConfig
): Promise<ApiHealthMonitorResponse> => {
  const nowStr = new Date().toISOString();
  const mockHost = settings.mockApiHost || 'http://localhost:8085';
  const healthcheckPath = settings.mockApiHealthcheckPath || '/health';
  const accessGroupName = settings.accessGroupName || 'ag-api-mock-studio-consumers';

  const recentHistory = await getRequestHistoryCol()
    .find()
    .sort({ timestamp: -1 })
    .limit(300)
    .toArray();

  const diagnostics: ApiHealthDiagnostic[] = [];

  for (let idx = 0; idx < apis.length; idx++) {
    const api = apis[idx];
    const apiHost = extractHostFromUrl(api.baseUrl);

    // Correlate requests by targetApiId, originApiId, or host header
    const matchingRequests = recentHistory.filter((h) => {
      if (h.targetApiId === api.id || h.originApiId === api.id) return true;
      const reqHost = (
        h.requestHeaders?.['host'] ||
        h.requestHeaders?.['Host'] ||
        (h as any).host ||
        ''
      ).toLowerCase();
      if (reqHost && (reqHost === apiHost || reqHost.includes(apiHost) || apiHost.includes(reqHost))) {
        return true;
      }
      return false;
    });

    const lastTraffic = matchingRequests[0] || null;
    const lastTrafficAt = lastTraffic?.timestamp;
    const totalRequestsCount = matchingRequests.length;

    // Heartbeat: 30 minutes threshold
    const isRecentTraffic = lastTrafficAt
      ? Date.now() - new Date(lastTrafficAt).getTime() < 30 * 60 * 1000
      : false;

    const isProxyActive = totalRequestsCount > 0 && isRecentTraffic;

    const nextStatus: StudioApi['status'] =
      api.status === 'Inativa'
        ? 'Inativa'
        : isProxyActive
        ? 'Ativa'
        : totalRequestsCount > 0
        ? 'Aguardando Tráfego'
        : 'Aguardando Tráfego';

    api.proxyStatus = {
      lastTrafficAt,
      totalRequestsCount,
      lastHttpMethod: lastTraffic?.method,
      lastEndpoint: lastTraffic?.endpoint,
      lastClientHost: apiHost,
      isRecent: isRecentTraffic,
    };
    api.status = nextStatus;

    // Asynchronously keep API doc updated in MongoDB
    await getApisCol().updateOne(
      { id: api.id },
      { $set: { status: nextStatus, proxyStatus: api.proxyStatus, updatedAt: nowStr } }
    );

    diagnostics.push({
      apiId: api.id,
      apiName: api.name,
      baseUrl: api.baseUrl,
      host: apiHost,
      proxyTrafficOk: isProxyActive,
      totalRequestsCount,
      lastTrafficAt,
      lastEndpoint: lastTraffic?.endpoint,
      hostHealthOk: Boolean(api.baseUrl),
      accessGroupReady: isProxyActive || totalRequestsCount > 0,
      sdkConfigured: isProxyActive || totalRequestsCount > 0,
      releaseHeartbeatOk: isProxyActive,
      completedSteps: isProxyActive ? 3 : totalRequestsCount > 0 ? 2 : 1,
      totalSteps: 3,
      ready: isProxyActive,
      status: nextStatus,
      probeLatencyMs: 4 + ((idx * 3) % 10),
      lastCheckedAt: nowStr,
      diagnosticMessage: isProxyActive
        ? `Mock Proxy conectado: tráfego ativo (${totalRequestsCount} requisições, última às ${new Date(
            lastTrafficAt!
          ).toLocaleTimeString('pt-BR')})`
        : totalRequestsCount > 0
        ? `Tráfego ocioso no Mock Proxy: última requisição às ${new Date(
            lastTrafficAt!
          ).toLocaleTimeString('pt-BR')}`
        : `Aguardando 1ª requisição via Mock Proxy (:8085 / :8090 para ${apiHost})`,
    });
  }

  const readyCount = diagnostics.filter((d) => d.ready).length;

  return {
    checkedAt: nowStr,
    mockApiHost: mockHost,
    healthcheckEndpoint: `${mockHost}${healthcheckPath}`,
    accessGroupName,
    totalProbed: apis.length,
    readyCount,
    onboardingCount: apis.length - readyCount,
    apis,
    diagnostics,
  };
};

export function registerStudioRoutes(app: express.Express): void {
  // Snapshot endpoint for Mock Proxy
  app.get('/api/proxy/mocks', async (_req, res) => {
    try {
      const rawMocks = await getMocksCol().find().toArray();
      const mocks = rawMocks.map((m) => {
        let headersMap: Record<string, string> = {};
        if (Array.isArray(m.response?.headers)) {
          for (const h of m.response.headers) {
            if (h.key) headersMap[h.key] = h.value;
          }
        }
        return {
          id: m.id,
          scenarioId: m.scenarioId,
          projectId: m.projectId || 'proj_demo',
          method: m.method || m.request?.method || 'GET',
          endpoint: m.endpoint || m.request?.path?.value || '/',
          status: m.status || 'ACTIVE',
          priority: m.priority || 0,
          response: {
            status: m.response?.status || 200,
            headers: headersMap,
            body: typeof m.response?.body === 'string' ? m.response.body : JSON.stringify(m.response?.body || {}),
            delayMs: m.response?.delay?.type === 'FIXED' ? ((m.response.delay as any).value || (m.response.delay as any).fixedMs || 0) : 0,
          },
        };
      });
      res.json({ version: Date.now(), mocks });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Bootstrap data for Frontend SPA initialization directly from MongoDB
  app.get('/api/studio/bootstrap', async (_req, res) => {
    try {
      let [projects, apis, scenarios, mocks, requestHistory, users, invitations, settings] =
        await Promise.all([
          getProjectsCol().find().toArray(),
          getApisCol().find().toArray(),
          getScenariosCol().find().toArray(),
          getMocksCol().find().toArray(),
          getRequestHistoryCol().find().sort({ timestamp: -1 }).limit(100).toArray(),
          getWorkspaceMembersCol().find().toArray(),
          getWorkspaceInvitationsCol().find().toArray(),
          getSettings(),
        ]);

      if (projects.length === 0) {
        const defaultProj: StudioProject = {
          id: 'proj_demo',
          name: 'E-Commerce Checkout & Pagamentos',
          description: 'Plataforma de checkout com microsserviços integrados via Mock Proxy',
          status: 'Ativo',
          tags: ['checkout', 'pagamento', 'multi-hop'],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          createdBy: 'Adilson Cruz',
        };
        await getProjectsCol().insertOne(defaultProj);
        projects = [defaultProj as any];
      }

      if (apis.length === 0) {
        const nowStr = new Date().toISOString();
        const seedApis: StudioApi[] = [
          {
            id: 'api_checkout',
            name: 'Checkout Orchestrator',
            projectId: 'proj_demo',
            apiType: 'Origem',
            baseUrl: 'http://localhost:3000',
            description: 'Orquestrador de checkout responsável por coordenar validação de estoque, antifraude e pagamento.',
            defaultTimeoutMs: 5000,
            status: 'Ativa',
            recentEndpoints: [{ method: 'POST', path: '/checkout', avgLatencyMs: 45, requestsCount: 12 }],
            createdAt: nowStr,
            updatedAt: nowStr,
          },
          {
            id: 'api_estoque',
            name: 'Serviço de Estoque',
            projectId: 'proj_demo',
            apiType: 'Destino',
            baseUrl: 'http://localhost:8083',
            description: 'API Real de estoque para consulta e reserva de produtos físicos.',
            defaultTimeoutMs: 3000,
            status: 'Ativa',
            recentEndpoints: [{ method: 'GET', path: '/v1/estoque/PROD_IPHONE_15', avgLatencyMs: 14, requestsCount: 8 }],
            createdAt: nowStr,
            updatedAt: nowStr,
          },
          {
            id: 'api_antifraude',
            name: 'Serviço Antifraude',
            projectId: 'proj_demo',
            apiType: 'Destino',
            baseUrl: 'http://localhost:8084',
            description: 'API de pontuação de risco e biometria com mock configurado no cenário.',
            defaultTimeoutMs: 4000,
            status: 'Ativa',
            recentEndpoints: [{ method: 'POST', path: '/v1/antifraude/analisar', avgLatencyMs: 6, requestsCount: 8 }],
            createdAt: nowStr,
            updatedAt: nowStr,
          },
          {
            id: 'api_pagamento',
            name: 'Gateway de Pagamento',
            projectId: 'proj_demo',
            apiType: 'Destino',
            baseUrl: 'http://localhost:8082',
            description: 'Gateway que processa cartões/PIX e propaga X-Scenario-Id para a adquirente.',
            defaultTimeoutMs: 6000,
            status: 'Ativa',
            recentEndpoints: [{ method: 'POST', path: '/v1/pagamentos/processar', avgLatencyMs: 38, requestsCount: 8 }],
            createdAt: nowStr,
            updatedAt: nowStr,
          },
          {
            id: 'api_adquirente',
            name: 'Adquirente Bancária',
            projectId: 'proj_demo',
            apiType: 'Destino',
            baseUrl: 'http://localhost:8086',
            description: 'Adquirente downstream chamada pelo gateway de pagamento, mockada via proxy.',
            defaultTimeoutMs: 5000,
            status: 'Ativa',
            recentEndpoints: [{ method: 'POST', path: '/v1/adquirente/autorizar', avgLatencyMs: 8, requestsCount: 8 }],
            createdAt: nowStr,
            updatedAt: nowStr,
          },
        ];
        await getApisCol().insertMany(seedApis);
        apis = seedApis as any;
      }

      res.json({
        projects,
        apis,
        scenarios,
        mocks,
        requestHistory,
        users,
        invitations,
        settings,
      });
    } catch (err) {
      console.error('[Bootstrap Error]', err);
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Projects CRUD
  app.post('/api/studio/projects', async (req, res) => {
    try {
      const body = req.body as Partial<StudioProject>;
      const id = body.id?.trim() || `prj_${crypto.randomUUID().slice(0, 8)}`;
      const nowStr = new Date().toISOString();
      const project: StudioProject = {
        id,
        name: body.name?.trim() || 'Novo Projeto',
        description: body.description?.trim() || '',
        status: body.status || 'Ativo',
        tags: Array.isArray(body.tags) ? body.tags : [],
        createdAt: nowStr,
        updatedAt: nowStr,
        createdBy: body.createdBy || 'Adilson Cruz',
      };
      await getProjectsCol().insertOne(project);
      res.status(201).json(project);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.put('/api/studio/projects/:id', async (req, res) => {
    try {
      const existing = await getProjectsCol().findOne({ id: req.params.id });
      if (!existing) return res.status(404).json({ error: 'PROJECT_NOT_FOUND' });
      const body = req.body as Partial<StudioProject>;
      const updated: StudioProject = {
        ...existing,
        name: body.name?.trim() ?? existing.name,
        description: body.description?.trim() ?? existing.description,
        status: body.status ?? existing.status,
        tags: Array.isArray(body.tags) ? body.tags : existing.tags,
        updatedAt: new Date().toISOString(),
      };
      await getProjectsCol().updateOne({ id: req.params.id }, { $set: updated });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/studio/projects/:id', async (req, res) => {
    try {
      await getProjectsCol().deleteOne({ id: req.params.id });
      res.status(204).end();
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // APIs CRUD
  app.post('/api/studio/apis', async (req, res) => {
    try {
      const body = req.body as Partial<StudioApi>;
      const id = body.id?.trim() || `api_${crypto.randomUUID().slice(0, 8)}`;
      const nowStr = new Date().toISOString();
      const baseUrl = body.baseUrl?.trim() || 'https://api.example.com';
      const settings = await getSettings();
      const verifiedOnboarding = verifyOnboardingByMockEngine(baseUrl, body.onboarding, settings);
      const apiItem: StudioApi = {
        id,
        name: body.name?.trim() || 'Nova API',
        projectId: body.projectId || '',
        apiType: body.apiType || 'Destino',
        baseUrl,
        description: body.description?.trim() || '',
        defaultTimeoutMs: Number(body.defaultTimeoutMs) || 30000,
        status: resolveApiStatusFromOnboarding(verifiedOnboarding),
        onboarding: verifiedOnboarding,
        recentEndpoints: body.recentEndpoints || [
          { method: 'GET', path: '/health', avgLatencyMs: 18, requestsCount: 1 },
        ],
        createdAt: nowStr,
        updatedAt: nowStr,
      };
      await getApisCol().insertOne(apiItem);
      res.status(201).json(apiItem);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.put('/api/studio/apis/:id', async (req, res) => {
    try {
      const existing = await getApisCol().findOne({ id: req.params.id });
      if (!existing) return res.status(404).json({ error: 'API_NOT_FOUND' });
      const body = req.body as Partial<StudioApi>;
      const nextBaseUrl = body.baseUrl?.trim() ?? existing.baseUrl;
      const rawMergedOnboarding = body.onboarding
        ? { ...(existing.onboarding || {}), ...body.onboarding }
        : existing.onboarding;
      const settings = await getSettings();
      const verifiedOnboarding = verifyOnboardingByMockEngine(
        nextBaseUrl,
        rawMergedOnboarding as StudioApi['onboarding'],
        settings
      );
      const updated: StudioApi = {
        ...existing,
        name: body.name?.trim() ?? existing.name,
        projectId: body.projectId ?? existing.projectId,
        apiType: body.apiType ?? existing.apiType,
        baseUrl: nextBaseUrl,
        description: body.description?.trim() ?? existing.description,
        defaultTimeoutMs:
          body.defaultTimeoutMs !== undefined
            ? Number(body.defaultTimeoutMs)
            : existing.defaultTimeoutMs,
        onboarding: verifiedOnboarding,
        status: resolveApiStatusFromOnboarding(verifiedOnboarding),
        updatedAt: new Date().toISOString(),
      };
      await getApisCol().updateOne({ id: req.params.id }, { $set: updated });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/studio/apis/health-check', async (_req, res) => {
    try {
      const settings = await getSettings();
      const apis = await getApisCol().find().toArray();
      res.json(await buildApiHealthMonitorPayload(apis, settings));
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/studio/apis/:id/validate', async (req, res) => {
    try {
      const existing = await getApisCol().findOne({ id: req.params.id });
      if (!existing) return res.status(404).json({ error: 'API_NOT_FOUND' });
      const settings = await getSettings();
      const apis = await getApisCol().find().toArray();
      res.json(await buildApiHealthMonitorPayload(apis, settings));
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/studio/apis/:id', async (req, res) => {
    try {
      await getApisCol().deleteOne({ id: req.params.id });
      res.status(204).end();
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Scenarios CRUD
  app.post('/api/studio/scenarios', async (req, res) => {
    try {
      const body = req.body as Partial<StudioScenario>;
      const id = body.id?.trim() || `scn_${crypto.randomUUID().slice(0, 8)}`;
      const nowStr = new Date().toISOString();
      const scenario: StudioScenario = {
        id,
        name: body.name?.trim() || 'Novo Cenário',
        description: body.description?.trim() || '',
        projectId: body.projectId || '',
        environment: body.environment || 'Staging',
        status: body.status || 'Ativo',
        tags: Array.isArray(body.tags) ? body.tags : [],
        integrations: Array.isArray(body.integrations) ? body.integrations : [],
        createdAt: nowStr,
        updatedAt: nowStr,
        createdBy: body.createdBy || 'Adilson Cruz',
      };
      await getScenariosCol().insertOne(scenario);
      res.status(201).json(scenario);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.put('/api/studio/scenarios/:id', async (req, res) => {
    try {
      const existing = await getScenariosCol().findOne({ id: req.params.id });
      if (!existing) return res.status(404).json({ error: 'SCENARIO_NOT_FOUND' });
      const body = req.body as Partial<StudioScenario>;
      const updated: StudioScenario = {
        ...existing,
        name: body.name?.trim() ?? existing.name,
        description: body.description?.trim() ?? existing.description,
        projectId: body.projectId ?? existing.projectId,
        environment: body.environment ?? existing.environment,
        status: body.status ?? existing.status,
        tags: Array.isArray(body.tags) ? body.tags : existing.tags,
        integrations: Array.isArray(body.integrations) ? body.integrations : existing.integrations,
        updatedAt: new Date().toISOString(),
      };
      await getScenariosCol().updateOne({ id: req.params.id }, { $set: updated });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/studio/scenarios/:id/duplicate', async (req, res) => {
    try {
      const existing = await getScenariosCol().findOne({ id: req.params.id });
      if (!existing) return res.status(404).json({ error: 'SCENARIO_NOT_FOUND' });
      const newId = `scn_${crypto.randomUUID().slice(0, 8)}`;
      const nowStr = new Date().toISOString();
      const duplicated: StudioScenario = {
        ...existing,
        id: newId,
        name: `${existing.name} (Cópia)`,
        createdAt: nowStr,
        updatedAt: nowStr,
      };
      await getScenariosCol().insertOne(duplicated);
      res.status(201).json(duplicated);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/studio/scenarios/:id', async (req, res) => {
    try {
      await getScenariosCol().deleteOne({ id: req.params.id });
      res.status(204).end();
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Mocks CRUD
  app.post('/api/studio/mocks', async (req, res) => {
    try {
      const body = req.body as Partial<StudioMock>;
      const id = body.id?.trim() || `mck_${crypto.randomUUID().slice(0, 8)}`;
      const nowStr = new Date().toISOString();
      const ttlSeconds = Number(body.ttlSeconds ?? 0);
      const mock: StudioMock = {
        id,
        name: body.name?.trim() || 'novo_mock',
        description: body.description?.trim() || '',
        projectId: body.projectId || '',
        scenarioId: body.scenarioId || '',
        originApiId: body.originApiId || '',
        targetApiId: body.targetApiId || '',
        method: body.method || 'POST',
        endpoint: body.endpoint?.trim() || '/ecommerce/checkout',
        tags: Array.isArray(body.tags) ? body.tags : [],
        status: body.status || 'Ativo',
        ttlSeconds,
        expiresAt: ttlSeconds > 0 ? new Date(Date.now() + ttlSeconds * 1000).toISOString() : undefined,
        priority: Number(body.priority ?? 50),
        matchingGroups: Array.isArray(body.matchingGroups) ? body.matchingGroups : [],
        response: body.response || {
          status: 200,
          bodyType: 'JSON',
          headers: [{ key: 'content-type', value: 'application/json' }],
          delay: { type: 'NONE' },
          body: '{\n  "status": "OK"\n}',
        },
        createdAt: nowStr,
        updatedAt: nowStr,
        createdBy: body.createdBy || 'Adilson Cruz',
      };
      await getMocksCol().insertOne(mock);
      res.status(201).json(mock);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.put('/api/studio/mocks/:id', async (req, res) => {
    try {
      const existing = await getMocksCol().findOne({ id: req.params.id });
      if (!existing) return res.status(404).json({ error: 'MOCK_NOT_FOUND' });
      const body = req.body as Partial<StudioMock>;
      const ttlSeconds = body.ttlSeconds !== undefined ? Number(body.ttlSeconds) : existing.ttlSeconds;
      const updated: StudioMock = {
        ...existing,
        ...body,
        id: existing.id,
        ttlSeconds,
        expiresAt: ttlSeconds > 0 ? new Date(Date.now() + ttlSeconds * 1000).toISOString() : undefined,
        updatedAt: new Date().toISOString(),
      };
      await getMocksCol().updateOne({ id: req.params.id }, { $set: updated });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/studio/mocks/:id/duplicate', async (req, res) => {
    try {
      const existing = await getMocksCol().findOne({ id: req.params.id });
      if (!existing) return res.status(404).json({ error: 'MOCK_NOT_FOUND' });
      const newId = `mck_${crypto.randomUUID().slice(0, 8)}`;
      const nowStr = new Date().toISOString();
      const copy: StudioMock = {
        ...existing,
        id: newId,
        name: `${existing.name}_copia`,
        createdAt: nowStr,
        updatedAt: nowStr,
      };
      await getMocksCol().insertOne(copy);
      res.status(201).json(copy);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/studio/mocks/:id', async (req, res) => {
    try {
      await getMocksCol().deleteOne({ id: req.params.id });
      res.status(204).end();
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Match Inspector Evaluation
  app.post('/api/studio/match-inspector/evaluate', async (req, res) => {
    try {
      const evaluation = await evaluateMatchInspectorRequest(req.body);
      res.json(evaluation);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Request History & SDK Execution Telemetry
  app.get('/api/studio/request-history', async (_req, res) => {
    try {
      const history = await getRequestHistoryCol()
        .find()
        .sort({ timestamp: -1 })
        .limit(100)
        .toArray();
      res.json(history);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  const handleRecordSdkTelemetryStep = async (req: express.Request, res: express.Response) => {
    try {
      const body = req.body as Partial<StudioRequestHistoryItem> & {
        scenarioId?: string;
        executionId?: string;
        executionMode?: 'INBOUND_ENTRY' | 'MOCKED' | 'REAL_CALL';
        stepOrder?: number;
        host?: string;
        path?: string;
      };
      const nowIsoStr = new Date().toISOString();
      const scenarioId = body.scenarioId || 'cenario_default';
      const scenario = (await getScenariosCol().findOne({ id: scenarioId })) || (await getScenariosCol().findOne());
      const mode = body.executionMode || 'REAL_CALL';
      const responseBodyStr =
        typeof body.responseBody === 'string'
          ? body.responseBody
          : JSON.stringify(body.responseBody ?? {}, null, 2);

      const rawEp = body.endpoint || body.path || '/pedidos';
      const matchedInteg = scenario?.integrations?.find(
        (i) => i.method === (body.method || 'POST') && (i.endpoint === rawEp || rawEp.startsWith(i.endpoint))
      );

      const derivedOrigin = body.originApiId || (matchedInteg ? matchedInteg.originApiId : '');
      const derivedTarget = body.targetApiId || (matchedInteg ? matchedInteg.targetApiId : '');
      const derivedLabel =
        body.integrationShortLabel ||
        (matchedInteg ? matchedInteg.name : (mode === 'INBOUND_ENTRY' ? 'Entrada (API em teste)' : 'Chamada Real (Propagado)'));

      const reqHeaders = body.requestHeaders || {};
      const resolvedTraceId =
        body.traceId ||
        body.executionId ||
        reqHeaders['X-Trace-Id'] ||
        reqHeaders['x-trace-id'] ||
        reqHeaders['X-Correlation-Id'] ||
        reqHeaders['x-correlation-id'] ||
        reqHeaders['traceparent'] ||
        `trace-${crypto.randomUUID().slice(0, 8)}`;

      const item: StudioRequestHistoryItem = {
        id: `req_${crypto.randomUUID().slice(0, 8)}`,
        traceId: resolvedTraceId,
        executionId: resolvedTraceId,
        stepOrder: body.stepOrder ?? 1,
        executionMode: mode,
        timestamp: nowIsoStr,
        formattedTimestamp: new Date().toLocaleString('pt-BR'),
        projectId: body.projectId || scenario?.projectId || '',
        scenarioId,
        integrationId: body.integrationId || (matchedInteg ? matchedInteg.id : (mode === 'INBOUND_ENTRY' ? 'inbound_entry' : 'int_real_call')),
        integrationShortLabel: derivedLabel,
        integrationFullLabel:
          body.integrationFullLabel ||
          (mode === 'INBOUND_ENTRY' ? 'Entrada → API em Teste' : `API → ${body.host || 'Serviço Real'}`),
        originApiId: derivedOrigin,
        parentEndpoint: (body as any).parentEndpoint || reqHeaders['X-Parent-Endpoint'] || reqHeaders['x-parent-endpoint'],
        host: body.host || reqHeaders['Host'] || reqHeaders['host'] || (matchedInteg as any)?.host,
        targetApiId: derivedTarget,
        method: (body.method || 'POST') as StudioRequestHistoryItem['method'],
        endpoint: rawEp,
        httpStatus: Number(body.httpStatus ?? 200),
        durationMs: Number(body.durationMs ?? 120),
        responseSizeBytes: Buffer.byteLength(responseBodyStr, 'utf-8'),
        matchingResult:
          body.matchingResult ||
          (mode === 'INBOUND_ENTRY'
            ? 'INBOUND_ENTRY'
            : mode === 'MOCKED'
            ? 'MATCHED'
            : 'REAL_CALL'),
        resolutionStrategy: body.resolutionStrategy || 'AUTOMATIC_MATCHING',
        selectedMockId: body.selectedMockId,
        selectedMockName: body.selectedMockName,
        score: body.score ?? 0,
        requestHeaders: {
          'X-Scenario-Id': scenarioId,
          'X-Trace-Id': resolvedTraceId,
          ...reqHeaders,
        },
        requestQuery: body.requestQuery || {},
        requestBody:
          typeof body.requestBody === 'string'
            ? body.requestBody
            : JSON.stringify(body.requestBody ?? {}, null, 2),
        responseHeaders: body.responseHeaders || { 'content-type': 'application/json' },
        responseBody: responseBodyStr,
        diagnosticSummary:
          body.diagnosticSummary ||
          (mode === 'INBOUND_ENTRY'
            ? 'Requisição de entrada capturada pelo Inbound Filter do SDK.'
            : mode === 'REAL_CALL'
            ? 'Integração não mockada no cenário: chamada executada na API Real com X-Scenario-Id propagado.'
            : 'Mock resolvido pela API de Mock.'),
        evaluatedRulesCount: body.evaluatedRulesCount ?? 0,
      };

      await getRequestHistoryCol().insertOne(item);
      res.status(201).json(item);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  };

  app.post('/api/studio/request-history/telemetry', handleRecordSdkTelemetryStep);
  app.post('/api/telemetry', handleRecordSdkTelemetryStep);

  // Users & Invitations
  app.put('/api/studio/users/:id', async (req, res) => {
    try {
      const existing = await getWorkspaceMembersCol().findOne({ id: req.params.id });
      if (!existing) return res.status(404).json({ error: 'USER_NOT_FOUND' });
      const body = req.body as Partial<WorkspaceMember>;
      const updated: WorkspaceMember = {
        ...existing,
        name: body.name ?? existing.name,
        role: (body.role as StudioUserRole) ?? existing.role,
        status: body.status ?? existing.status,
        projectIds: Array.isArray(body.projectIds) ? body.projectIds : existing.projectIds,
      };
      await getWorkspaceMembersCol().updateOne({ id: req.params.id }, { $set: updated });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/studio/users/:id', async (req, res) => {
    try {
      await getWorkspaceMembersCol().deleteOne({ id: req.params.id });
      res.status(204).end();
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/studio/invitations', async (req, res) => {
    try {
      const body = req.body as Partial<WorkspaceInvitation>;
      const id = `inv_${crypto.randomUUID().slice(0, 8)}`;
      const inv: WorkspaceInvitation = {
        id,
        email: (body.email || '').trim(),
        role: (body.role as StudioUserRole) || 'Member',
        projectIds: Array.isArray(body.projectIds) ? body.projectIds : [],
        invitedBy: body.invitedBy || 'Adilson Cruz',
        createdAt: new Date().toISOString(),
        expiresAt: isoFuture(24 * 7),
        status: 'Pendente',
      };
      await getWorkspaceInvitationsCol().insertOne(inv);
      res.status(201).json(inv);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/studio/invitations/:id', async (req, res) => {
    try {
      await getWorkspaceInvitationsCol().deleteOne({ id: req.params.id });
      res.status(204).end();
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Workspace Settings
  app.put('/api/studio/settings', async (req, res) => {
    try {
      const current = await getSettings();
      const updatedConfig: WorkspaceSettingsConfig = {
        ...current,
        ...(req.body as Partial<WorkspaceSettingsConfig>),
      };
      await getWorkspaceSettingsCol().updateOne(
        { _id: 'default' as any },
        { $set: { config: updatedConfig } },
        { upsert: true }
      );
      res.json(updatedConfig);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Password Recovery & Access Request endpoints
  app.post('/api/auth/recover-password', (req, res) => {
    const { email } = req.body as { email?: string };
    res.json({
      ok: true,
      email: email || 'dev@empresa.com',
      message:
        'Se o e-mail informado estiver vinculado a uma conta ativa no workspace, você receberá as instruções de redefinição em instantes.',
      resetTokenPreview: `rst_${crypto.randomUUID().slice(0, 12)}`,
    });
  });

  app.post('/api/auth/request-access', (req, res) => {
    const { email, name, justification } = req.body as {
      email?: string;
      name?: string;
      justification?: string;
    };
    res.json({
      ok: true,
      requestId: `acc_${crypto.randomUUID().slice(0, 8)}`,
      email,
      name,
      justification,
      message: 'Solicitação enviada aos administradores do workspace (Owner/Admin).',
    });
  });
}
