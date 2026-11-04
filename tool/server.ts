import express from 'express';
import { createServer as createViteServer } from 'vite';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerStudioRoutes } from './studioApi';
import { initMongo, getMocksCol } from './db';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const workspaceRoot = path.resolve(__dirname, '..');

export type MatcherType = 'EXACT' | 'TEMPLATE' | 'REGEX' | 'JSONPATH' | 'XPATH' | 'WILDCARD';

export interface FieldMatcher {
  matcher: MatcherType;
  value: string;
}

export interface RequestMatcher {
  host: string;
  method: string;
  path?: FieldMatcher;
  query?: Record<string, FieldMatcher>;
  headers?: Record<string, FieldMatcher>;
  bodyFields?: Record<string, FieldMatcher>;
  soapAction?: FieldMatcher;
  xpath?: Record<string, FieldMatcher>;
}

export interface DelayDefinition {
  type: 'FIXED' | 'RANDOM';
  value?: number;
  min?: number;
  max?: number;
  unit: 'MILLISECONDS';
}

export interface FaultDefinition {
  type: 'NONE' | 'TIMEOUT' | 'CONNECTION_RESET' | 'SOAP_FAULT' | 'HTTP_503';
  message?: string;
}

export interface ResponseDefinition {
  status: number;
  headers: Record<string, string>;
  body?: unknown;
  delay?: DelayDefinition;
  fault?: FaultDefinition;
}

export interface MockDefinition {
  id: string;
  name: string;
  scenarioId?: string;
  integrationId?: string;
  request: RequestMatcher;
  response: ResponseDefinition;
  priority: number;
  retention: 'TTL' | 'PERMANENT';
  ttlSeconds: number;
  fingerprint: string;
  createdAt: string;
  expiresAt?: string;
}

export interface ScenarioMockBinding {
  scenarioId: string;
  integrationId: string;
  resolutionMode: 'EXPLICIT' | 'MATCH';
  mockId?: string;
}

export interface Scenario {
  id: string;
  name: string;
  description: string;
  status: 'DRAFT' | 'ACTIVE' | 'PUBLISHED' | 'ARCHIVED';
  version: number;
  immutable: boolean;
  defaultTtl: number;
  bindings: Record<string, ScenarioMockBinding>;
  mocks: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Integration {
  id: string;
  name: string;
  protocol: 'HTTP' | 'HTTPS' | 'SOAP_1_1' | 'SOAP_1_2';
  host: string;
  method: string;
  path: string;
}

export interface CandidateEvaluation {
  mockId: string;
  mockName: string;
  matched: boolean;
  expired: boolean;
  score: number;
  priority: number;
  matchedCriteria: Record<string, string>;
  failedCriteria?: Record<string, string>;
}

export interface InterpolatedVariable {
  expression: string;
  source:
    | 'JSONPATH'
    | 'HANDLEBARS_BODY'
    | 'HANDLEBARS_QUERY'
    | 'HANDLEBARS_HEADER'
    | 'HANDLEBARS_REQUEST'
    | 'SYSTEM';
  resolvedValue: string;
}

export interface ResolutionLog {
  id: string;
  timestamp: string;
  scenarioId?: string;
  scenarioVersion?: number;
  integrationId?: string;
  request: {
    host: string;
    method: string;
    path: string;
    headers?: Record<string, string>;
    query?: Record<string, string>;
    body?: Record<string, unknown>;
    soapAction?: string;
  };
  matched: boolean;
  mockExpired?: boolean;
  selectedMockId?: string;
  resolutionMode: 'EXPLICIT' | 'MATCH' | 'GLOBAL' | 'REAL_FALLBACK' | 'ERROR_MOCK_ONLY';
  score: number;
  priority: number;
  engine: 'DirectResponseEngine' | 'WireMockAdapter' | 'RealExternalAPI';
  latencyMs: number;
  appliedDelayMs: number;
  fingerprint: string;
  propagatedScenarioHeader?: string;
  candidates: CandidateEvaluation[];
  response?: ResponseDefinition;
  rawTemplateBody?: unknown;
  interpolatedVariables?: InterpolatedVariable[];
}

const SPECIFICITY_WEIGHTS = {
  PATH_EXACT: 30,
  PATH_TEMPLATE: 20,
  QUERY: 10,
  HEADER: 10,
  BODY_FIELD: 20,
  JSONPATH: 20,
  REGEX: 5,
  WILDCARD: 2,
  SOAP_ACTION: 30,
  XPATH: 20,
};

function computeFingerprint(
  scenarioId: string | undefined,
  host: string,
  method: string,
  reqPath: string,
  query?: Record<string, unknown>,
  headers?: Record<string, unknown>,
  body?: unknown
): string {
  const safeHeaders: Record<string, unknown> = {};
  if (headers) {
    for (const [k, v] of Object.entries(headers)) {
      const lower = k.toLowerCase();
      if (['authorization', 'cookie', 'password', 'token', 'x-api-key'].includes(lower)) {
        continue;
      }
      safeHeaders[lower] = v;
    }
  }
  const sortedQuery: Record<string, unknown> = {};
  if (query) {
    for (const k of Object.keys(query).sort()) {
      sortedQuery[k] = query[k];
    }
  }
  const raw = [
    (scenarioId ?? '').trim(),
    host.trim().toLowerCase(),
    method.trim().toUpperCase(),
    reqPath.trim(),
    JSON.stringify(sortedQuery),
    JSON.stringify(safeHeaders),
    JSON.stringify(body ?? {}),
  ].join('|');

  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24);
}

const integrations: Map<string, Integration> = new Map([
  [
    'payment.create',
    {
      id: 'payment.create',
      name: 'Payment Gateway - Create Charge',
      protocol: 'HTTPS',
      host: 'payment.example.com',
      method: 'POST',
      path: '/payments',
    },
  ],
  [
    'fraud.check',
    {
      id: 'fraud.check',
      name: 'Fraud Risk Engine - Analyze Order',
      protocol: 'HTTPS',
      host: 'fraud.example.com',
      method: 'POST',
      path: '/fraud/analyze',
    },
  ],
  [
    'customer.get',
    {
      id: 'customer.get',
      name: 'Customer Profile API - Get Account',
      protocol: 'HTTPS',
      host: 'customer.example.com',
      method: 'GET',
      path: '/customers/{id}',
    },
  ],
  [
    'pdf.generate',
    {
      id: 'pdf.generate',
      name: 'PDF Receipt / Boleto Generator API',
      protocol: 'HTTPS',
      host: 'pdf-service.example.com',
      method: 'POST',
      path: '/v1/pdf/generate',
    },
  ],
  [
    'notification.send',
    {
      id: 'notification.send',
      name: 'Transactional Notification Service',
      protocol: 'HTTPS',
      host: 'notification.example.com',
      method: 'POST',
      path: '/notifications/dispatch',
    },
  ],
  [
    'billing.soap',
    {
      id: 'billing.soap',
      name: 'Legacy ERP SOAP 1.1 Billing Service',
      protocol: 'SOAP_1_1',
      host: 'erp-soap.example.com',
      method: 'POST',
      path: '/ws/BillingService',
    },
  ],
]);

const nowIso = new Date().toISOString();
const sevenDaysLater = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
const oneDayLater = new Date(Date.now() + 86400 * 1000).toISOString();
const expiredYesterday = new Date(Date.now() - 86400 * 1000).toISOString();

const mocks: Map<string, MockDefinition> = new Map<string, MockDefinition>([
  [
    'mock-pdf-generation-error',
    {
      id: 'mock-pdf-generation-error',
      name: 'PDF Service Failure (500 Rendering Engine Error)',
      scenarioId: 'payment-pdf-generation-failure',
      integrationId: 'pdf.generate',
      request: {
        host: 'pdf-service.example.com',
        method: 'POST',
        path: { matcher: 'EXACT', value: '/v1/pdf/generate' },
      },
      response: {
        status: 500,
        headers: {
          'content-type': 'application/json',
          'x-pdf-worker': 'renderer-pool-04',
          'x-scenario-trace': '{{scenarioId}}',
        },
        body: {
          status: 'ERROR',
          error: 'PDF_GENERATION_FAILED',
          customerId: '{{$.customerId}}',
          documentTemplate: '{{request.body.template || "PAYMENT_RECEIPT_PDF"}}',
          traceId: '{{uuid}}',
          timestamp: '{{now}}',
          message:
            'Failed to render template {{request.body.template || "PAYMENT_RECEIPT_PDF"}} for customer {{$.customerId}}: Chromium headless renderer timeout',
          recoverable: true,
        },
        delay: { type: 'FIXED', value: 120, unit: 'MILLISECONDS' },
      },
      priority: 50,
      retention: 'PERMANENT',
      ttlSeconds: 0,
      fingerprint: computeFingerprint(
        'payment-pdf-generation-failure',
        'pdf-service.example.com',
        'POST',
        '/v1/pdf/generate'
      ),
      createdAt: nowIso,
    },
  ],
  [
    'mock-pdf-generation-s3-unavailable',
    {
      id: 'mock-pdf-generation-s3-unavailable',
      name: 'PDF Service Storage Error (503 S3 Bucket Unavailable)',
      scenarioId: 'payment-pdf-generation-failure',
      integrationId: 'pdf.generate',
      request: {
        host: 'pdf-service.example.com',
        method: 'POST',
        path: { matcher: 'EXACT', value: '/v1/pdf/generate' },
      },
      response: {
        status: 503,
        headers: { 'content-type': 'application/json' },
        body: {
          status: 'ERROR',
          error: 'STORAGE_BUCKET_UNAVAILABLE',
          message: 'Could not upload generated PDF to object storage',
        },
        delay: { type: 'FIXED', value: 90, unit: 'MILLISECONDS' },
      },
      priority: 10,
      retention: 'TTL',
      ttlSeconds: 604800,
      fingerprint: computeFingerprint(
        'payment-pdf-generation-failure',
        'pdf-service.example.com',
        'POST',
        '/v1/pdf/generate'
      ),
      createdAt: nowIso,
      expiresAt: sevenDaysLater,
    },
  ],
  [
    'mock-payment-multifield-ultra',
    {
      id: 'mock-payment-multifield-ultra',
      name: 'Payment Multi-Field Match (2 Query + 2 Headers + 3 Body Fields = Score 130)',
      scenarioId: 'checkout-payment-failure',
      integrationId: 'payment.create',
      request: {
        host: 'payment.example.com',
        method: 'POST',
        path: { matcher: 'EXACT', value: '/payments' },
        query: {
          channel: { matcher: 'EXACT', value: 'MOBILE' },
          region: { matcher: 'EXACT', value: 'BR' },
        },
        headers: {
          'X-Client-Type': { matcher: 'EXACT', value: 'premium' },
          'X-Device-OS': { matcher: 'EXACT', value: 'iOS' },
        },
        bodyFields: {
          '$.customerId': { matcher: 'JSONPATH', value: '123' },
          '$.currency': { matcher: 'JSONPATH', value: 'BRL' },
          '$.paymentMethod.type': { matcher: 'JSONPATH', value: 'CREDIT_CARD' },
        },
      },
      response: {
        status: 402,
        headers: {
          'content-type': 'application/json',
          'x-matched-rule': 'MULTI_QUERY_HEADER_BODY_130',
          'x-client-tier': '{{request.headers.X-Client-Type}}',
        },
        body: {
          status: 'DECLINED',
          error: 'PAYMENT_DECLINED_MULTI_CRITERIA_MATCH',
          transactionId: '{{uuid}}',
          evaluatedAt: '{{now}}',
          scenarioId: '{{scenarioId}}',
          customerId: '{{$.customerId}}',
          attemptedAmount: '{{$.amount}} {{$.currency}}',
          paymentMethod: '{{$.paymentMethod.type}} ({{request.body.paymentMethod.installments || "1"}}x)',
          channel: '{{request.query.channel}}',
          region: '{{request.query.region}}',
          clientTier: '{{request.headers.X-Client-Type}}',
          deviceOs: '{{request.headers.X-Device-OS}}',
        },
        delay: { type: 'FIXED', value: 65, unit: 'MILLISECONDS' },
      },
      priority: 10,
      retention: 'TTL',
      ttlSeconds: 604800,
      fingerprint: computeFingerprint(
        'checkout-payment-failure',
        'payment.example.com',
        'POST',
        '/payments',
        { channel: 'MOBILE', region: 'BR' },
        { 'x-client-type': 'premium', 'x-device-os': 'iOS' },
        { customerId: '123', currency: 'BRL', paymentMethod: { type: 'CREDIT_CARD' } }
      ),
      createdAt: nowIso,
      expiresAt: sevenDaysLater,
    },
  ],
  [
    'mock-payment-premium-vip',
    {
      id: 'mock-payment-premium-vip',
      name: 'Payment Premium Customer Override (Path + 1 Header + 1 Body = Score 60)',
      scenarioId: 'checkout-payment-failure',
      integrationId: 'payment.create',
      request: {
        host: 'payment.example.com',
        method: 'POST',
        path: { matcher: 'EXACT', value: '/payments' },
        headers: {
          'X-Client-Type': { matcher: 'EXACT', value: 'premium' },
        },
        bodyFields: {
          '$.customerId': { matcher: 'JSONPATH', value: '123' },
        },
      },
      response: {
        status: 402,
        headers: { 'content-type': 'application/json', 'x-tier-evaluation': 'VIP_DECLINE_SOFT' },
        body: {
          status: 'DECLINED',
          error: 'PAYMENT_DECLINED_VIP_LIMIT',
          customerId: '123',
          retryAllowed: true,
        },
        delay: { type: 'FIXED', value: 80, unit: 'MILLISECONDS' },
      },
      priority: 20,
      retention: 'TTL',
      ttlSeconds: 604800,
      fingerprint: computeFingerprint('checkout-payment-failure', 'payment.example.com', 'POST', '/payments', {}, { 'x-client-type': 'premium' }, { customerId: '123' }),
      createdAt: nowIso,
      expiresAt: sevenDaysLater,
    },
  ],
  [
    'mock-payment-generic-header',
    {
      id: 'mock-payment-generic-header',
      name: 'Payment Standard Header Only (Path + 1 Header = Score 40, Priority 100)',
      scenarioId: 'checkout-payment-failure',
      integrationId: 'payment.create',
      request: {
        host: 'payment.example.com',
        method: 'POST',
        path: { matcher: 'EXACT', value: '/payments' },
        headers: {
          'X-Client-Type': { matcher: 'EXACT', value: 'premium' },
        },
      },
      response: {
        status: 402,
        headers: { 'content-type': 'application/json' },
        body: {
          status: 'DECLINED',
          error: 'GENERIC_PREMIUM_DECLINED',
        },
      },
      priority: 100,
      retention: 'TTL',
      ttlSeconds: 604800,
      fingerprint: computeFingerprint('checkout-payment-failure', 'payment.example.com', 'POST', '/payments', {}, { 'x-client-type': 'premium' }),
      createdAt: nowIso,
      expiresAt: sevenDaysLater,
    },
  ],
  [
    'mock-payment-declined',
    {
      id: 'mock-payment-declined',
      name: 'Payment Declined Fallback (Path + Content-Type = Score 40, Priority 10)',
      scenarioId: 'checkout-payment-failure',
      integrationId: 'payment.create',
      request: {
        host: 'payment.example.com',
        method: 'POST',
        path: { matcher: 'EXACT', value: '/payments' },
        headers: {
          'content-type': { matcher: 'EXACT', value: 'application/json' },
        },
      },
      response: {
        status: 402,
        headers: { 'content-type': 'application/json', 'x-gateway-code': 'ERR_DECLINED_09' },
        body: {
          status: 'DECLINED',
          error: 'PAYMENT_DECLINED',
          reason: 'INSUFFICIENT_FUNDS',
        },
        delay: { type: 'FIXED', value: 45, unit: 'MILLISECONDS' },
      },
      priority: 10,
      retention: 'TTL',
      ttlSeconds: 604800,
      fingerprint: computeFingerprint('checkout-payment-failure', 'payment.example.com', 'POST', '/payments'),
      createdAt: nowIso,
      expiresAt: sevenDaysLater,
    },
  ],
  [
    'mock-fraud-clear',
    {
      id: 'mock-fraud-clear',
      name: 'Fraud Check Clear (Score Low Risk - 200)',
      scenarioId: 'checkout-payment-failure',
      integrationId: 'fraud.check',
      request: {
        host: 'fraud.example.com',
        method: 'POST',
        path: { matcher: 'EXACT', value: '/fraud/analyze' },
      },
      response: {
        status: 200,
        headers: { 'content-type': 'application/json' },
        body: {
          decision: 'CLEAR',
          riskScore: 4,
          evaluatedBy: 'mock-fraud-clear',
        },
        delay: { type: 'FIXED', value: 30, unit: 'MILLISECONDS' },
      },
      priority: 10,
      retention: 'PERMANENT',
      ttlSeconds: 0,
      fingerprint: computeFingerprint('checkout-payment-failure', 'fraud.example.com', 'POST', '/fraud/analyze'),
      createdAt: nowIso,
    },
  ],
  [
    'mock-payment-approved',
    {
      id: 'mock-payment-approved',
      name: 'Payment Approved (200 OK)',
      scenarioId: 'checkout-success',
      integrationId: 'payment.create',
      request: {
        host: 'payment.example.com',
        method: 'POST',
        path: { matcher: 'EXACT', value: '/payments' },
      },
      response: {
        status: 200,
        headers: { 'content-type': 'application/json' },
        body: {
          status: 'APPROVED',
          authorizationCode: 'AUTH-998812',
          transactionId: 'tx_live_sim_001',
        },
        delay: { type: 'FIXED', value: 50, unit: 'MILLISECONDS' },
      },
      priority: 10,
      retention: 'PERMANENT',
      ttlSeconds: 0,
      fingerprint: computeFingerprint('checkout-success', 'payment.example.com', 'POST', '/payments'),
      createdAt: nowIso,
    },
  ],
  [
    'mock-payment-slow-latency',
    {
      id: 'mock-payment-slow-latency',
      name: 'Payment High Latency Simulation (650ms Fixed Delay)',
      scenarioId: 'checkout-payment-timeout',
      integrationId: 'payment.create',
      request: {
        host: 'payment.example.com',
        method: 'POST',
        path: { matcher: 'EXACT', value: '/payments' },
      },
      response: {
        status: 504,
        headers: { 'content-type': 'application/json' },
        body: {
          status: 'GATEWAY_TIMEOUT',
          error: 'ACQUIRER_RESPONSE_TIMED_OUT',
        },
        delay: { type: 'FIXED', value: 650, unit: 'MILLISECONDS' },
        fault: { type: 'TIMEOUT', message: 'Simulated Acquirer Timeout after 650ms' },
      },
      priority: 50,
      retention: 'TTL',
      ttlSeconds: 86400,
      fingerprint: computeFingerprint('checkout-payment-timeout', 'payment.example.com', 'POST', '/payments'),
      createdAt: nowIso,
      expiresAt: oneDayLater,
    },
  ],
  [
    'mock-expired-demo',
    {
      id: 'mock-expired-demo',
      name: 'Expired Promotional Mock (Logical TTL Validation Demo)',
      scenarioId: 'checkout-payment-failure',
      integrationId: 'payment.create',
      request: {
        host: 'payment.example.com',
        method: 'POST',
        path: { matcher: 'EXACT', value: '/payments' },
      },
      response: {
        status: 200,
        headers: { 'content-type': 'application/json' },
        body: { status: 'LEGACY_PROMO_OK' },
      },
      priority: 999,
      retention: 'TTL',
      ttlSeconds: 3600,
      fingerprint: computeFingerprint('checkout-payment-failure', 'payment.example.com', 'POST', '/payments'),
      createdAt: expiredYesterday,
      expiresAt: expiredYesterday,
    },
  ],
  [
    'mock-soap-billing-fault',
    {
      id: 'mock-soap-billing-fault',
      name: 'SOAP 1.1 Billing Invoice Fault (SOAPAction + Multi-XPath)',
      scenarioId: 'soap-legacy-billing',
      integrationId: 'billing.soap',
      request: {
        host: 'erp-soap.example.com',
        method: 'POST',
        path: { matcher: 'EXACT', value: '/ws/BillingService' },
        soapAction: { matcher: 'EXACT', value: 'http://erp.example.com/Billing/IssueInvoice' },
        xpath: {
          '//InvoiceRequest/TaxId': { matcher: 'XPATH', value: '99.999.999/0001-99' },
          '//InvoiceRequest/Country': { matcher: 'XPATH', value: 'BR' },
        },
      },
      response: {
        status: 500,
        headers: { 'content-type': 'text/xml; charset=utf-8' },
        body: `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><soap:Fault><faultcode>soap:Client</faultcode><faultstring>TAX_ID_BLOCKED_IN_ERP</faultstring></soap:Fault></soap:Body></soap:Envelope>`,
        fault: { type: 'SOAP_FAULT', message: 'SOAP 1.1 Fault: TAX_ID_BLOCKED_IN_ERP' },
      },
      priority: 10,
      retention: 'PERMANENT',
      ttlSeconds: 0,
      fingerprint: computeFingerprint('soap-legacy-billing', 'erp-soap.example.com', 'POST', '/ws/BillingService'),
      createdAt: nowIso,
    },
  ],
]);

const scenarios: Map<string, Scenario> = new Map<string, Scenario>([
  [
    'payment-pdf-generation-failure',
    {
      id: 'payment-pdf-generation-failure',
      name: 'Fluxo de Pagamento — Falha na API Geradora de PDF',
      description: 'Pagamentos, Clientes e Antifraude executam nas APIs REAIS, mas a integração pdf.generate é interceptada pelo SDK com Mock ID explícito (mock-pdf-generation-error -> HTTP 500).',
      status: 'PUBLISHED',
      version: 1,
      immutable: true,
      defaultTtl: 604800,
      bindings: {
        'pdf.generate': {
          scenarioId: 'payment-pdf-generation-failure',
          integrationId: 'pdf.generate',
          resolutionMode: 'EXPLICIT',
          mockId: 'mock-pdf-generation-error',
        },
      },
      mocks: ['mock-pdf-generation-error', 'mock-pdf-generation-s3-unavailable'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ],
  [
    'checkout-payment-failure',
    {
      id: 'checkout-payment-failure',
      name: 'Checkout — Payment Failure (Mixed Reality)',
      description: 'Payment API uses Dynamic Multi-Field Matching (Query + Headers + JSONPath Body), Fraud API uses Explicit Binding (200 Clear), while Customer, PDF, and Notification APIs go to REAL services with X-Scenario-Id propagated.',
      status: 'PUBLISHED',
      version: 3,
      immutable: true,
      defaultTtl: 604800,
      bindings: {
        'payment.create': {
          scenarioId: 'checkout-payment-failure',
          integrationId: 'payment.create',
          resolutionMode: 'MATCH',
        },
        'fraud.check': {
          scenarioId: 'checkout-payment-failure',
          integrationId: 'fraud.check',
          resolutionMode: 'EXPLICIT',
          mockId: 'mock-fraud-clear',
        },
      },
      mocks: [
        'mock-payment-multifield-ultra',
        'mock-payment-premium-vip',
        'mock-payment-generic-header',
        'mock-payment-declined',
        'mock-fraud-clear',
        'mock-expired-demo',
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ],
  [
    'checkout-success',
    {
      id: 'checkout-success',
      name: 'Checkout — Full Approval Flow',
      description: 'Explicit deterministic binding for Payment Approval (200 OK) and Fraud Clear (200 OK).',
      status: 'PUBLISHED',
      version: 2,
      immutable: true,
      defaultTtl: 604800,
      bindings: {
        'payment.create': {
          scenarioId: 'checkout-success',
          integrationId: 'payment.create',
          resolutionMode: 'EXPLICIT',
          mockId: 'mock-payment-approved',
        },
        'fraud.check': {
          scenarioId: 'checkout-success',
          integrationId: 'fraud.check',
          resolutionMode: 'EXPLICIT',
          mockId: 'mock-fraud-clear',
        },
      },
      mocks: ['mock-payment-approved', 'mock-fraud-clear'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ],
  [
    'checkout-payment-timeout',
    {
      id: 'checkout-payment-timeout',
      name: 'Checkout — Acquirer Latency & 504 Timeout',
      description: 'Simulates high latency (650ms fixed delay) and HTTP 504 Gateway Timeout on payment.create for resilience & load testing.',
      status: 'ACTIVE',
      version: 1,
      immutable: false,
      defaultTtl: 86400,
      bindings: {
        'payment.create': {
          scenarioId: 'checkout-payment-timeout',
          integrationId: 'payment.create',
          resolutionMode: 'EXPLICIT',
          mockId: 'mock-payment-slow-latency',
        },
      },
      mocks: ['mock-payment-slow-latency'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ],
  [
    'soap-legacy-billing',
    {
      id: 'soap-legacy-billing',
      name: 'ERP SOAP 1.1 — Tax ID Blocked Fault',
      description: 'Evaluates SOAPAction header (+30) and multiple XML XPath rules (+20 each) to return a structured SOAP 1.1 Fault.',
      status: 'PUBLISHED',
      version: 1,
      immutable: true,
      defaultTtl: 604800,
      bindings: {
        'billing.soap': {
          scenarioId: 'soap-legacy-billing',
          integrationId: 'billing.soap',
          resolutionMode: 'MATCH',
        },
      },
      mocks: ['mock-soap-billing-fault'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ],
]);

const observabilityLogs: ResolutionLog[] = [];

function isMockExpired(mock: MockDefinition, now: Date): boolean {
  if (mock.retention === 'PERMANENT' || !mock.expiresAt) {
    return false;
  }
  return new Date(mock.expiresAt).getTime() <= now.getTime();
}

function matchSingleCriterion(
  actual: string | undefined,
  matcher: FieldMatcher,
  isPath: boolean,
  baseScoreOverride?: number
): { matched: boolean; weight: number; label: string } {
  const val = actual ?? '';
  const defaultExactWeight =
    baseScoreOverride ?? (isPath ? SPECIFICITY_WEIGHTS.PATH_EXACT : SPECIFICITY_WEIGHTS.BODY_FIELD);

  switch (matcher.matcher) {
    case 'EXACT': {
      if (val === matcher.value) {
        return { matched: true, weight: defaultExactWeight, label: `EXACT (+${defaultExactWeight})` };
      }
      return { matched: false, weight: 0, label: '' };
    }
    case 'JSONPATH': {
      if (val === matcher.value) {
        const w = baseScoreOverride ?? SPECIFICITY_WEIGHTS.JSONPATH;
        return { matched: true, weight: w, label: `JSONPATH (+${w})` };
      }
      return { matched: false, weight: 0, label: '' };
    }
    case 'TEMPLATE': {
      const pattern =
        '^' +
        matcher.value
          .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          .replace(/\\\{[^/]+\\\}/g, '[^/]+') +
        '$';
      if (new RegExp(pattern).test(val)) {
        return {
          matched: true,
          weight: SPECIFICITY_WEIGHTS.PATH_TEMPLATE,
          label: `TEMPLATE (+${SPECIFICITY_WEIGHTS.PATH_TEMPLATE})`,
        };
      }
      return { matched: false, weight: 0, label: '' };
    }
    case 'REGEX': {
      try {
        if (new RegExp(matcher.value).test(val)) {
          return {
            matched: true,
            weight: SPECIFICITY_WEIGHTS.REGEX,
            label: `REGEX (+${SPECIFICITY_WEIGHTS.REGEX})`,
          };
        }
      } catch {
        return { matched: false, weight: 0, label: '' };
      }
      return { matched: false, weight: 0, label: '' };
    }
    case 'WILDCARD': {
      const clean = matcher.value.replace(/\*/g, '');
      if (matcher.value === '*' || val.includes(clean)) {
        return {
          matched: true,
          weight: SPECIFICITY_WEIGHTS.WILDCARD,
          label: `WILDCARD (+${SPECIFICITY_WEIGHTS.WILDCARD})`,
        };
      }
      return { matched: false, weight: 0, label: '' };
    }
    default: {
      if (val === matcher.value) {
        return {
          matched: true,
          weight: defaultExactWeight,
          label: `${matcher.matcher} (+${defaultExactWeight})`,
        };
      }
      return { matched: false, weight: 0, label: '' };
    }
  }
}

function getNestedValue(obj: Record<string, unknown> | undefined, pathExpr: string): string | undefined {
  if (!obj) return undefined;
  const clean = pathExpr.replace(/^\$\./, '');
  const parts = clean.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (Array.isArray(current)) {
      const idx = Number(part);
      if (!Number.isNaN(idx) && idx >= 0 && idx < current.length) {
        current = current[idx];
      } else {
        return undefined;
      }
    } else if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return current === undefined || current === null ? undefined : String(current);
}

const TEMPLATE_TOKEN_REGEX = /\{\{\s*([^}]+?)\s*\}\}|\$\{\s*([^}]+?)\s*\}/g;

function evaluateTemplateToken(
  rawExprInput: string,
  context: {
    scenarioId?: string;
    host: string;
    method: string;
    path: string;
    query?: Record<string, string>;
    headers?: Record<string, string>;
    body?: Record<string, unknown>;
  }
): {
  matched: boolean;
  value: string;
  source: InterpolatedVariable['source'];
} {
  let rawExpr = rawExprInput.trim();
  let fallbackValue: string | undefined;

  if (rawExpr.includes('||')) {
    const [lhs, rhs] = rawExpr.split('||', 2);
    rawExpr = lhs.trim();
    fallbackValue = rhs.trim().replace(/^["']|["']$/g, '');
  } else if (rawExpr.includes('| default')) {
    const [lhs, rhs] = rawExpr.split('| default', 2);
    rawExpr = lhs.trim();
    fallbackValue = rhs.trim().replace(/^["']|["']$/g, '');
  }

  const withFallback = (
    val: string | undefined,
    source: InterpolatedVariable['source']
  ): { matched: boolean; value: string; source: InterpolatedVariable['source'] } => {
    if (val !== undefined && val !== '') {
      return { matched: true, value: val, source };
    }
    if (fallbackValue !== undefined) {
      return { matched: true, value: fallbackValue, source };
    }
    return { matched: false, value: '', source };
  };

  if (rawExpr === 'uuid' || rawExpr === 'randomUUID') {
    return {
      matched: true,
      value: `tx_${crypto.randomUUID().slice(0, 8)}`,
      source: 'SYSTEM',
    };
  }
  if (rawExpr === 'now' || rawExpr === 'timestamp') {
    return {
      matched: true,
      value: new Date().toISOString(),
      source: 'SYSTEM',
    };
  }
  if (rawExpr === 'scenarioId' || rawExpr === 'scenario.id') {
    return {
      matched: true,
      value: context.scenarioId || 'GLOBAL',
      source: 'SYSTEM',
    };
  }
  if (rawExpr === 'request.host' || rawExpr === 'host') {
    return { matched: true, value: context.host, source: 'HANDLEBARS_REQUEST' };
  }
  if (rawExpr === 'request.method' || rawExpr === 'method') {
    return { matched: true, value: context.method, source: 'HANDLEBARS_REQUEST' };
  }
  if (rawExpr === 'request.path' || rawExpr === 'path') {
    return { matched: true, value: context.path, source: 'HANDLEBARS_REQUEST' };
  }

  // 1. JSONPath variable: $.customerId, $.paymentMethod.type
  if (rawExpr.startsWith('$.')) {
    const val = getNestedValue(context.body, rawExpr);
    return withFallback(val, 'JSONPATH');
  }

  // 2. Handlebars request.body.* or body.*
  if (rawExpr.startsWith('request.body.')) {
    const val = getNestedValue(context.body, rawExpr.slice('request.body.'.length));
    return withFallback(val, 'HANDLEBARS_BODY');
  }
  if (rawExpr.startsWith('body.')) {
    const val = getNestedValue(context.body, rawExpr.slice('body.'.length));
    return withFallback(val, 'HANDLEBARS_BODY');
  }

  // 3. Handlebars request.query.* or query.*
  if (rawExpr.startsWith('request.query.')) {
    const qKey = rawExpr.slice('request.query.'.length);
    return withFallback(context.query?.[qKey], 'HANDLEBARS_QUERY');
  }
  if (rawExpr.startsWith('query.')) {
    const qKey = rawExpr.slice('query.'.length);
    return withFallback(context.query?.[qKey], 'HANDLEBARS_QUERY');
  }

  // 4. Handlebars request.headers.* or headers.* (case-insensitive)
  if (rawExpr.startsWith('request.headers.') || rawExpr.startsWith('headers.')) {
    const prefix = rawExpr.startsWith('request.headers.') ? 'request.headers.' : 'headers.';
    const hKey = rawExpr.slice(prefix.length).toLowerCase();
    const entry = Object.entries(context.headers ?? {}).find(([k]) => k.toLowerCase() === hKey);
    return withFallback(entry?.[1], 'HANDLEBARS_HEADER');
  }

  // Fallback: direct body path lookup (e.g. {{customerId}} or {{paymentMethod.type}})
  const directBodyVal = getNestedValue(context.body, rawExpr);
  if (directBodyVal !== undefined) {
    return { matched: true, value: directBodyVal, source: 'HANDLEBARS_BODY' };
  }

  return withFallback(undefined, 'HANDLEBARS_BODY');
}

function renderDynamicResponseTemplate(
  rawResponse: ResponseDefinition,
  context: {
    scenarioId?: string;
    host: string;
    method: string;
    path: string;
    query?: Record<string, string>;
    headers?: Record<string, string>;
    body?: Record<string, unknown>;
  }
): {
  renderedResponse: ResponseDefinition;
  interpolatedVariables: InterpolatedVariable[];
} {
  const interpolatedVariables: InterpolatedVariable[] = [];
  const seen = new Set<string>();

  const interpolateString = (str: string): string => {
    return str.replace(TEMPLATE_TOKEN_REGEX, (fullMatch, g1, g2) => {
      const expr = (g1 || g2 || '').trim();
      const evaluated = evaluateTemplateToken(expr, context);
      if (!evaluated.matched) {
        return fullMatch;
      }
      const dedupKey = `${fullMatch}|${evaluated.value}`;
      if (!seen.has(dedupKey)) {
        seen.add(dedupKey);
        interpolatedVariables.push({
          expression: fullMatch,
          source: evaluated.source,
          resolvedValue: evaluated.value,
        });
      }
      return evaluated.value;
    });
  };

  const interpolateNode = (node: unknown): unknown => {
    if (typeof node === 'string') {
      return interpolateString(node);
    }
    if (Array.isArray(node)) {
      return node.map((item) => interpolateNode(item));
    }
    if (node && typeof node === 'object') {
      const result: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        result[k] = interpolateNode(v);
      }
      return result;
    }
    return node;
  };

  const renderedHeaders: Record<string, string> = {};
  for (const [hk, hv] of Object.entries(rawResponse.headers ?? {})) {
    renderedHeaders[hk] = interpolateString(String(hv));
  }

  const renderedBody = interpolateNode(rawResponse.body);

  return {
    renderedResponse: {
      ...rawResponse,
      headers: renderedHeaders,
      body: renderedBody,
    },
    interpolatedVariables,
  };
}

function resolveOutboundRequest(payload: {
  scenarioId?: string;
  scenarioVersion?: number;
  integrationId?: string;
  explicitMockId?: string;
  request: {
    host: string;
    method: string;
    path: string;
    query?: Record<string, string>;
    headers?: Record<string, string>;
    body?: Record<string, unknown>;
    rawXmlBody?: string;
    soapAction?: string;
  };
}): ResolutionLog {
  const startMs = Date.now();
  const now = new Date();
  const { scenarioId, integrationId, explicitMockId, request } = payload;
  const scenario = scenarioId ? scenarios.get(scenarioId) : undefined;

  let normalizedPath = request.path || '/';
  const mergedQuery: Record<string, string> = { ...(request.query ?? {}) };
  if (normalizedPath.includes('?')) {
    const [p, qs] = normalizedPath.split('?', 2);
    normalizedPath = p || '/';
    const searchParams = new URLSearchParams(qs);
    for (const [k, v] of searchParams.entries()) {
      if (!(k in mergedQuery)) {
        mergedQuery[k] = v;
      }
    }
  }

  let resolvedIntegrationId = integrationId;
  if (!resolvedIntegrationId) {
    for (const integ of integrations.values()) {
      if (
        integ.host.toLowerCase() === request.host.toLowerCase() &&
        integ.method.toUpperCase() === request.method.toUpperCase()
      ) {
        resolvedIntegrationId = integ.id;
        break;
      }
    }
  }

  const fingerprint = computeFingerprint(
    scenarioId,
    request.host,
    request.method,
    normalizedPath,
    mergedQuery,
    request.headers,
    request.body
  );

  const candidates: CandidateEvaluation[] = [];

  let targetExplicitMockId = explicitMockId;
  if (!targetExplicitMockId && scenario && resolvedIntegrationId) {
    const binding = scenario.bindings[resolvedIntegrationId];
    if (binding && binding.resolutionMode === 'EXPLICIT' && binding.mockId) {
      targetExplicitMockId = binding.mockId;
    }
  }

  if (targetExplicitMockId) {
    const explicitMock = mocks.get(targetExplicitMockId);
    if (explicitMock) {
      const expired = isMockExpired(explicitMock, now);
      if (expired) {
        candidates.push({
          mockId: explicitMock.id,
          mockName: explicitMock.name,
          matched: false,
          expired: true,
          score: 0,
          priority: explicitMock.priority,
          matchedCriteria: { lifecycle: 'MOCK_EXPIRED (expiresAt <= now)' },
        });
        const logEntry: ResolutionLog = {
          id: `res_${crypto.randomUUID().slice(0, 8)}`,
          timestamp: now.toISOString(),
          scenarioId,
          scenarioVersion: scenario?.version,
          integrationId: resolvedIntegrationId,
          request: { ...request, path: normalizedPath, query: mergedQuery },
          matched: false,
          mockExpired: true,
          resolutionMode: 'EXPLICIT',
          score: 0,
          priority: explicitMock.priority,
          engine: 'DirectResponseEngine',
          latencyMs: Date.now() - startMs,
          appliedDelayMs: 0,
          fingerprint,
          propagatedScenarioHeader: scenarioId,
          candidates,
        };
        observabilityLogs.unshift(logEntry);
        return logEntry;
      }

      const appliedDelay =
        explicitMock.response.delay?.type === 'FIXED'
          ? explicitMock.response.delay.value ?? 0
          : explicitMock.response.delay?.type === 'RANDOM'
          ? Math.floor(
              (explicitMock.response.delay.min ?? 10) +
                Math.random() * ((explicitMock.response.delay.max ?? 100) - (explicitMock.response.delay.min ?? 10))
            )
          : 0;

      candidates.push({
        mockId: explicitMock.id,
        mockName: explicitMock.name,
        matched: true,
        expired: false,
        score: 100,
        priority: explicitMock.priority,
        matchedCriteria: { explicitBinding: `${scenarioId} -> ${resolvedIntegrationId} -> ${explicitMock.id}` },
      });

      const { renderedResponse, interpolatedVariables } = renderDynamicResponseTemplate(
        explicitMock.response,
        {
          scenarioId,
          host: request.host,
          method: request.method,
          path: normalizedPath,
          query: mergedQuery,
          headers: request.headers,
          body: request.body,
        }
      );

      const logEntry: ResolutionLog = {
        id: `res_${crypto.randomUUID().slice(0, 8)}`,
        timestamp: now.toISOString(),
        scenarioId,
        scenarioVersion: scenario?.version,
        integrationId: resolvedIntegrationId,
        request: { ...request, path: normalizedPath, query: mergedQuery },
        matched: true,
        selectedMockId: explicitMock.id,
        resolutionMode: 'EXPLICIT',
        score: 100,
        priority: explicitMock.priority,
        engine: 'DirectResponseEngine',
        latencyMs: Date.now() - startMs + appliedDelay,
        appliedDelayMs: appliedDelay,
        fingerprint,
        propagatedScenarioHeader: scenarioId,
        candidates,
        response: renderedResponse,
        rawTemplateBody: explicitMock.response.body,
        interpolatedVariables,
      };
      observabilityLogs.unshift(logEntry);
      return logEntry;
    }
  }

  const reqHost = request.host.trim().toLowerCase();
  const reqMethod = request.method.trim().toUpperCase();

  for (const mock of mocks.values()) {
    if (scenario) {
      const belongsToScenario = mock.scenarioId === scenario.id || scenario.mocks.includes(mock.id);
      if (!belongsToScenario) continue;
    }

    if (
      mock.request.host.trim().toLowerCase() !== reqHost ||
      mock.request.method.trim().toUpperCase() !== reqMethod
    ) {
      continue;
    }

    if (isMockExpired(mock, now)) {
      candidates.push({
        mockId: mock.id,
        mockName: mock.name,
        matched: false,
        expired: true,
        score: 0,
        priority: mock.priority,
        matchedCriteria: { lifecycle: 'MOCK_EXPIRED (expiresAt <= now)' },
      });
      continue;
    }

    let score = 0;
    let isMatch = true;
    const matchedCriteria: Record<string, string> = {};
    const failedCriteria: Record<string, string> = {};

    if (mock.request.path) {
      const res = matchSingleCriterion(normalizedPath, mock.request.path, true);
      if (!res.matched) {
        isMatch = false;
        failedCriteria['path'] = `expected ${mock.request.path.value} (${mock.request.path.matcher})`;
      } else {
        score += res.weight;
        matchedCriteria['path'] = `${mock.request.path.value} · ${res.label}`;
      }
    }

    if (mock.request.soapAction) {
      const soapHeaderVal =
        request.soapAction ||
        Object.entries(request.headers ?? {}).find(([k]) => k.toLowerCase() === 'soapaction')?.[1];
      const res = matchSingleCriterion(
        soapHeaderVal,
        mock.request.soapAction,
        false,
        SPECIFICITY_WEIGHTS.SOAP_ACTION
      );
      if (!res.matched) {
        isMatch = false;
        failedCriteria['soapAction'] = `expected ${mock.request.soapAction.value}`;
      } else {
        score += res.weight;
        matchedCriteria['soapAction'] = `${mock.request.soapAction.value} (+${res.weight})`;
      }
    }

    if (mock.request.query) {
      for (const [qKey, qMatcher] of Object.entries(mock.request.query)) {
        const actualQ = mergedQuery[qKey];
        if (actualQ === undefined) {
          isMatch = false;
          failedCriteria[`query.${qKey}`] = `missing query param "${qKey}" (expected "${qMatcher.value}")`;
          continue;
        }
        const res = matchSingleCriterion(actualQ, qMatcher, false, SPECIFICITY_WEIGHTS.QUERY);
        if (!res.matched) {
          isMatch = false;
          failedCriteria[`query.${qKey}`] = `got "${actualQ}", expected "${qMatcher.value}" (${qMatcher.matcher})`;
          continue;
        }
        score += res.weight;
        matchedCriteria[`query.${qKey}`] = `${actualQ} (+${res.weight})`;
      }
    }

    if (mock.request.headers) {
      for (const [hKey, hMatcher] of Object.entries(mock.request.headers)) {
        const actualHeaderEntry = Object.entries(request.headers ?? {}).find(
          ([k]) => k.toLowerCase() === hKey.toLowerCase()
        );
        if (!actualHeaderEntry) {
          isMatch = false;
          failedCriteria[`header.${hKey}`] = `missing header "${hKey}"`;
          continue;
        }
        const res = matchSingleCriterion(
          actualHeaderEntry[1],
          hMatcher,
          false,
          SPECIFICITY_WEIGHTS.HEADER
        );
        if (!res.matched) {
          isMatch = false;
          failedCriteria[`header.${hKey}`] = `got "${actualHeaderEntry[1]}", expected "${hMatcher.value}"`;
          continue;
        }
        score += res.weight;
        matchedCriteria[`header.${hKey}`] = `${actualHeaderEntry[1]} (+${res.weight})`;
      }
    }

    if (mock.request.bodyFields) {
      for (const [bKey, bMatcher] of Object.entries(mock.request.bodyFields)) {
        const actualB = getNestedValue(request.body, bKey);
        if (actualB === undefined) {
          isMatch = false;
          failedCriteria[`body.${bKey}`] = `missing field "${bKey}" (expected "${bMatcher.value}")`;
          continue;
        }
        const baseW =
          bMatcher.matcher === 'JSONPATH' || bKey.startsWith('$.')
            ? SPECIFICITY_WEIGHTS.JSONPATH
            : SPECIFICITY_WEIGHTS.BODY_FIELD;
        const res = matchSingleCriterion(actualB, bMatcher, false, baseW);
        if (!res.matched) {
          isMatch = false;
          failedCriteria[`body.${bKey}`] = `got "${actualB}", expected "${bMatcher.value}" (${bMatcher.matcher})`;
          continue;
        }
        score += res.weight;
        matchedCriteria[`body.${bKey}`] = `${actualB} (+${res.weight})`;
      }
    }

    if (mock.request.xpath) {
      const xmlSource = request.rawXmlBody || JSON.stringify(request.body ?? '');
      for (const [xKey, xMatcher] of Object.entries(mock.request.xpath)) {
        if (!xmlSource.includes(xMatcher.value)) {
          isMatch = false;
          failedCriteria[`xpath.${xKey}`] = `expected XML node value "${xMatcher.value}"`;
          continue;
        }
        score += SPECIFICITY_WEIGHTS.XPATH;
        matchedCriteria[`xpath.${xKey}`] = `${xMatcher.value} (+${SPECIFICITY_WEIGHTS.XPATH})`;
      }
    }

    candidates.push({
      mockId: mock.id,
      mockName: mock.name,
      matched: isMatch,
      expired: false,
      score: isMatch ? score : 0,
      priority: mock.priority,
      matchedCriteria,
      failedCriteria: Object.keys(failedCriteria).length > 0 ? failedCriteria : undefined,
    });
  }

  candidates.sort((a, b) => {
    if (a.matched !== b.matched) return a.matched ? -1 : 1;
    if (a.expired !== b.expired) return a.expired ? 1 : -1;
    if (b.score !== a.score) return b.score - a.score;
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.mockId.localeCompare(b.mockId);
  });

  const winner = candidates.find((c) => c.matched && !c.expired);
  if (!winner) {
    const logEntry: ResolutionLog = {
      id: `res_${crypto.randomUUID().slice(0, 8)}`,
      timestamp: now.toISOString(),
      scenarioId,
      scenarioVersion: scenario?.version,
      integrationId: resolvedIntegrationId,
      request: { ...request, path: normalizedPath, query: mergedQuery },
      matched: false,
      resolutionMode: scenario ? 'MATCH' : 'GLOBAL',
      score: 0,
      priority: 0,
      engine: 'RealExternalAPI',
      latencyMs: Date.now() - startMs,
      appliedDelayMs: 0,
      fingerprint,
      propagatedScenarioHeader: scenarioId,
      candidates,
    };
    observabilityLogs.unshift(logEntry);
    return logEntry;
  }

  const winningMock = mocks.get(winner.mockId)!;
  const appliedDelay =
    winningMock.response.delay?.type === 'FIXED'
      ? winningMock.response.delay.value ?? 0
      : winningMock.response.delay?.type === 'RANDOM'
      ? Math.floor(
          (winningMock.response.delay.min ?? 10) +
            Math.random() * ((winningMock.response.delay.max ?? 100) - (winningMock.response.delay.min ?? 10))
        )
      : 0;

  const { renderedResponse, interpolatedVariables } = renderDynamicResponseTemplate(
    winningMock.response,
    {
      scenarioId,
      host: request.host,
      method: request.method,
      path: normalizedPath,
      query: mergedQuery,
      headers: request.headers,
      body: request.body,
    }
  );

  const logEntry: ResolutionLog = {
    id: `res_${crypto.randomUUID().slice(0, 8)}`,
    timestamp: now.toISOString(),
    scenarioId,
    scenarioVersion: scenario?.version,
    integrationId: resolvedIntegrationId,
    request: { ...request, path: normalizedPath, query: mergedQuery },
    matched: true,
    selectedMockId: winningMock.id,
    resolutionMode: scenario ? 'MATCH' : 'GLOBAL',
    score: winner.score,
    priority: winner.priority,
    engine: 'DirectResponseEngine',
    latencyMs: Date.now() - startMs + appliedDelay,
    appliedDelayMs: appliedDelay,
    fingerprint,
    propagatedScenarioHeader: scenarioId,
    candidates,
    response: renderedResponse,
    rawTemplateBody: winningMock.response.body,
    interpolatedVariables,
  };
  observabilityLogs.unshift(logEntry);
  return logEntry;
}

resolveOutboundRequest({
  scenarioId: 'payment-pdf-generation-failure',
  integrationId: 'pdf.generate',
  request: {
    host: 'pdf-service.example.com',
    method: 'POST',
    path: '/v1/pdf/generate',
    headers: { 'content-type': 'application/json' },
    body: { customerId: '123', template: 'PAYMENT_RECEIPT_PDF' },
  },
});

resolveOutboundRequest({
  scenarioId: 'checkout-payment-failure',
  integrationId: 'payment.create',
  request: {
    host: 'payment.example.com',
    method: 'POST',
    path: '/payments',
    query: { channel: 'MOBILE', region: 'BR' },
    headers: {
      'content-type': 'application/json',
      'X-Client-Type': 'premium',
      'X-Device-OS': 'iOS',
    },
    body: {
      customerId: '123',
      amount: 459.9,
      currency: 'BRL',
      paymentMethod: { type: 'CREDIT_CARD', installments: 3 },
    },
  },
});

export type SsoProviderId = 'google' | 'azure_ad' | 'okta' | 'github' | 'custom_oidc';
export type UserRole = 'PLATFORM_ADMIN' | 'SCENARIO_ARCHITECT' | 'QA_ENGINEER' | 'VIEWER';

export interface SsoProviderConfig {
  id: SsoProviderId;
  name: string;
  protocol: 'OIDC' | 'SAML_2_0' | 'OAUTH2';
  issuerUrl: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  clientId: string;
  scopes: string[];
  enabled: boolean;
  configuredViaEnv: boolean;
  domainHint?: string;
}

export interface SsoUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  provider: SsoProviderId;
  providerName: string;
  protocol: 'OIDC' | 'SAML_2_0' | 'OAUTH2';
  role: UserRole;
  groups: string[];
  tenantId: string;
  sessionId: string;
  accessToken: string;
  issuedAt: string;
  expiresAt: string;
  idTokenClaims: Record<string, string | number | boolean | string[]>;
}

const ssoProviders: Map<SsoProviderId, SsoProviderConfig> = new Map([
  [
    'google',
    {
      id: 'google',
      name: 'Google Workspace',
      protocol: 'OIDC',
      issuerUrl: 'https://accounts.google.com',
      authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenEndpoint: 'https://oauth2.googleapis.com/token',
      clientId: process.env.GOOGLE_CLIENT_ID || 'smp-google-workspace-oidc.apps.googleusercontent.com',
      scopes: ['openid', 'profile', 'email', 'https://www.googleapis.com/auth/cloud-platform.read-only'],
      enabled: true,
      configuredViaEnv: Boolean(process.env.GOOGLE_CLIENT_ID),
      domainHint: 'gmail.com',
    },
  ],
  [
    'azure_ad',
    {
      id: 'azure_ad',
      name: 'Microsoft Entra ID (Azure AD)',
      protocol: 'OIDC',
      issuerUrl: `https://login.microsoftonline.com/${process.env.AZURE_AD_TENANT_ID || 'common'}/v2.0`,
      authorizationEndpoint: `https://login.microsoftonline.com/${process.env.AZURE_AD_TENANT_ID || 'common'}/oauth2/v2.0/authorize`,
      tokenEndpoint: `https://login.microsoftonline.com/${process.env.AZURE_AD_TENANT_ID || 'common'}/oauth2/v2.0/token`,
      clientId: process.env.AZURE_AD_CLIENT_ID || 'f8cdef31-a31e-4b4a-93e4-5f571e91255a',
      scopes: ['openid', 'profile', 'email', 'User.Read', 'GroupMember.Read.All'],
      enabled: true,
      configuredViaEnv: Boolean(process.env.AZURE_AD_CLIENT_ID),
      domainHint: 'corp.microsoft.com',
    },
  ],
  [
    'okta',
    {
      id: 'okta',
      name: 'Okta Workforce Identity',
      protocol: 'SAML_2_0',
      issuerUrl: process.env.OKTA_ISSUER_URL || 'https://enterprise-sso.okta.com/oauth2/default',
      authorizationEndpoint: `${process.env.OKTA_ISSUER_URL || 'https://enterprise-sso.okta.com/oauth2/default'}/v1/authorize`,
      tokenEndpoint: `${process.env.OKTA_ISSUER_URL || 'https://enterprise-sso.okta.com/oauth2/default'}/v1/token`,
      clientId: process.env.OKTA_CLIENT_ID || '0oa9x8m2k1ScenarioMockingProd',
      scopes: ['openid', 'profile', 'email', 'groups'],
      enabled: true,
      configuredViaEnv: Boolean(process.env.OKTA_CLIENT_ID),
      domainHint: 'okta.com',
    },
  ],
  [
    'github',
    {
      id: 'github',
      name: 'GitHub Enterprise Cloud',
      protocol: 'OAUTH2',
      issuerUrl: 'https://github.com',
      authorizationEndpoint: 'https://github.com/login/oauth/authorize',
      tokenEndpoint: 'https://github.com/login/oauth/access_token',
      clientId: process.env.GITHUB_CLIENT_ID || 'Iv1.9a8b7c6d5e4f3a2b',
      scopes: ['read:user', 'user:email', 'read:org'],
      enabled: true,
      configuredViaEnv: Boolean(process.env.GITHUB_CLIENT_ID),
      domainHint: 'github.com',
    },
  ],
  [
    'custom_oidc',
    {
      id: 'custom_oidc',
      name: 'Keycloak / Custom OIDC',
      protocol: 'OIDC',
      issuerUrl: process.env.OIDC_ISSUER_URL || 'https://sso.internal.corp/realms/mock-platform',
      authorizationEndpoint: `${process.env.OIDC_ISSUER_URL || 'https://sso.internal.corp/realms/mock-platform'}/protocol/openid-connect/auth`,
      tokenEndpoint: `${process.env.OIDC_ISSUER_URL || 'https://sso.internal.corp/realms/mock-platform'}/protocol/openid-connect/token`,
      clientId: process.env.OIDC_CLIENT_ID || 'scenario-mocking-control-plane',
      scopes: ['openid', 'profile', 'email', 'roles'],
      enabled: true,
      configuredViaEnv: Boolean(process.env.OIDC_CLIENT_ID),
      domainHint: 'internal.corp',
    },
  ],
]);

interface PendingOAuthState {
  state: string;
  providerId: SsoProviderId;
  emailHint?: string;
  roleHint?: UserRole;
  codeChallenge: string;
  redirectUri: string;
  createdAt: number;
}

const pendingOAuthStates = new Map<string, PendingOAuthState>();
const pendingAuthCodes = new Map<
  string,
  {
    providerId: SsoProviderId;
    email: string;
    name: string;
    role: UserRole;
    state: string;
  }
>();
const activeSsoSessions = new Map<string, SsoUser>();

function getAppBaseUrl(req: express.Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'http://localhost:3000') {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'localhost:3000';
  return `${proto.split(',')[0].trim()}://${host.split(',')[0].trim()}`;
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
  }
  return out;
}

function buildSsoUserSession(params: {
  providerId: SsoProviderId;
  email: string;
  name: string;
  role: UserRole;
}): SsoUser {
  const provider = ssoProviders.get(params.providerId) || ssoProviders.get('google')!;
  const now = new Date();
  const expires = new Date(now.getTime() + 8 * 3600 * 1000);
  const sessionId = `sess_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const accessToken = `eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6InNtcC1vaWRjLTIwMjYifQ.${Buffer.from(
    JSON.stringify({
      sub: `usr_${crypto.createHash('sha256').update(params.email).digest('hex').slice(0, 12)}`,
      email: params.email,
      name: params.name,
      role: params.role,
      idp: provider.id,
      iss: provider.issuerUrl,
      iat: Math.floor(now.getTime() / 1000),
      exp: Math.floor(expires.getTime() / 1000),
    })
  ).toString('base64url')}.${crypto.randomBytes(24).toString('base64url')}`;

  const roleGroupsMap: Record<UserRole, string[]> = {
    PLATFORM_ADMIN: ['platform-engineering', 'sre-control-plane', 'mock-governance-admins'],
    SCENARIO_ARCHITECT: ['architecture-guild', 'integration-leads', 'scenario-publishers'],
    QA_ENGINEER: ['qa-automation', 'checkout-squad', 'chaos-testing'],
    VIEWER: ['engineering-read-only', 'observability-viewers'],
  };

  const groups = roleGroupsMap[params.role] || roleGroupsMap.PLATFORM_ADMIN;
  const domain = params.email.split('@')[1] || 'enterprise.local';
  const tenantId = `tnt_${crypto.createHash('md5').update(domain).digest('hex').slice(0, 10)}`;
  const userId = `usr_${crypto.createHash('sha256').update(params.email).digest('hex').slice(0, 12)}`;

  return {
    id: userId,
    email: params.email,
    name: params.name,
    provider: provider.id,
    providerName: provider.name,
    protocol: provider.protocol,
    role: params.role,
    groups,
    tenantId,
    sessionId,
    accessToken,
    issuedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    idTokenClaims: {
      iss: provider.issuerUrl,
      sub: userId,
      aud: provider.clientId,
      email: params.email,
      email_verified: true,
      name: params.name,
      idp: provider.name,
      protocol: provider.protocol,
      amr: provider.protocol === 'SAML_2_0' ? ['saml2', 'mfa', 'hwk'] : ['pwd', 'mfa', 'oidc'],
      acr: 'urn:oasis:names:tc:SAML:2.0:ac:classes:PasswordProtectedTransport',
      tenant_id: tenantId,
      role: params.role,
      groups,
      iat: Math.floor(now.getTime() / 1000),
      exp: Math.floor(expires.getTime() / 1000),
    },
  };
}

async function listMonorepoFiles(dirPath: string, baseDir: string): Promise<Array<{ path: string; language: string; size: number }>> {
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const results: Array<{ path: string; language: string; size: number }> = [];
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const sub = await listMonorepoFiles(fullPath, baseDir);
      results.push(...sub);
    } else {
      const stat = await fs.stat(fullPath);
      const rel = path.relative(baseDir, fullPath);
      const ext = path.extname(entry.name).toLowerCase();
      const language =
        ext === '.go' || entry.name === 'go.mod'
          ? 'go'
          : ext === '.kt' || ext === '.kts'
          ? 'kotlin'
          : ext === '.java'
          ? 'java'
          : ext === '.ts' || ext === '.json'
          ? 'typescript'
          : 'text';
      results.push({ path: rel, language, size: stat.size });
    }
  }
  return results;
}

async function startServer() {
  await initMongo();
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use('/assets', express.static(path.join(workspaceRoot, 'public', 'assets')));

  registerStudioRoutes(app);

  // ============================================================================
  // SSO Authentication & OIDC / SAML 2.0 / OAuth 2.0 Endpoints
  // ============================================================================
  app.get('/api/auth/providers', (req, res) => {
    const baseUrl = getAppBaseUrl(req);
    res.json({
      callbackUrl: `${baseUrl}/auth/callback`,
      providers: Array.from(ssoProviders.values()),
    });
  });

  app.put('/api/auth/providers/:id', (req, res) => {
    const id = req.params.id as SsoProviderId;
    const existing = ssoProviders.get(id);
    if (!existing) {
      return res.status(404).json({ error: 'PROVIDER_NOT_FOUND' });
    }
    const body = req.body as Partial<SsoProviderConfig>;
    const updated: SsoProviderConfig = {
      ...existing,
      name: body.name?.trim() || existing.name,
      protocol: body.protocol || existing.protocol,
      issuerUrl: body.issuerUrl?.trim() || existing.issuerUrl,
      authorizationEndpoint: body.authorizationEndpoint?.trim() || existing.authorizationEndpoint,
      tokenEndpoint: body.tokenEndpoint?.trim() || existing.tokenEndpoint,
      clientId: body.clientId?.trim() || existing.clientId,
      scopes: Array.isArray(body.scopes) ? body.scopes : existing.scopes,
      enabled: body.enabled ?? existing.enabled,
      domainHint: body.domainHint?.trim() ?? existing.domainHint,
    };
    ssoProviders.set(id, updated);
    res.json(updated);
  });

  app.get('/api/auth/url', (req, res) => {
    const providerId = ((req.query.provider as string) || 'google') as SsoProviderId;
    const emailHint = ((req.query.email as string) || '').trim();
    const roleHint = (((req.query.role as string) || 'PLATFORM_ADMIN').trim()) as UserRole;
    const useExternalOAuth = req.query.external === 'true';

    const provider = ssoProviders.get(providerId) || ssoProviders.get('google')!;
    const baseUrl = getAppBaseUrl(req);
    const redirectUri = `${baseUrl}/auth/callback`;
    const state = `st_${crypto.randomUUID().replace(/-/g, '')}`;
    const codeChallenge = crypto.randomBytes(24).toString('base64url');

    pendingOAuthStates.set(state, {
      state,
      providerId: provider.id,
      emailHint,
      roleHint,
      codeChallenge,
      redirectUri,
      createdAt: Date.now(),
    });

    // If real external OAuth credentials are set in .env AND requested, build external provider URL
    if (provider.configuredViaEnv && useExternalOAuth) {
      const params = new URLSearchParams({
        client_id: provider.clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: provider.scopes.join(' '),
        state,
      });
      if (emailHint) {
        params.set('login_hint', emailHint);
      }
      return res.json({
        url: `${provider.authorizationEndpoint}?${params.toString()}`,
        provider: provider.id,
        redirectUri,
        state,
      });
    }

    // Federated OIDC / SAML 2.0 Identity Provider Gateway URL (works seamlessly inside AI Studio popup)
    const authorizeParams = new URLSearchParams({
      provider: provider.id,
      client_id: provider.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: provider.scopes.join(' '),
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });
    if (emailHint) {
      authorizeParams.set('login_hint', emailHint);
    }
    if (roleHint) {
      authorizeParams.set('role_hint', roleHint);
    }

    res.json({
      url: `${baseUrl}/auth/sso/authorize?${authorizeParams.toString()}`,
      provider: provider.id,
      redirectUri,
      state,
    });
  });

  // Federated Identity Provider Consent & Handshake Screen (Popup)
  app.get('/auth/sso/authorize', (req, res) => {
    const providerId = ((req.query.provider as string) || 'google') as SsoProviderId;
    const state = (req.query.state as string) || '';
    const loginHint = (req.query.login_hint as string) || 'adilsoncruz.AC@gmail.com';
    const roleHint = ((req.query.role_hint as string) || 'PLATFORM_ADMIN') as UserRole;
    const provider = ssoProviders.get(providerId) || ssoProviders.get('google')!;

    const defaultName = loginHint
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (l) => l.toUpperCase());

    res.send(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SSO Login — ${provider.name}</title>
  <style>
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif; }
    body {
      margin: 0; padding: 24px; min-height: 100vh;
      background: #020617; color: #f8fafc;
      display: flex; align-items: center; justify-content: center;
    }
    .card {
      width: 100%; max-width: 440px;
      background: #0f172a; border: 1px solid #1e293b;
      border-radius: 14px; padding: 28px;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
    }
    .badge {
      display: inline-block; padding: 3px 8px; font-size: 11px; font-weight: 700;
      border-radius: 4px; background: #1e3a8a; color: #93c5fd; letter-spacing: 0.04em;
    }
    h1 { font-size: 18px; margin: 12px 0 4px; color: #f1f5f9; }
    p.sub { font-size: 12px; color: #94a3b8; margin: 0 0 20px; line-height: 1.5; }
    label { display: block; font-size: 11px; font-weight: 600; color: #cbd5e1; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.04em; }
    input, select {
      width: 100%; padding: 10px 12px; margin-bottom: 14px;
      background: #020617; border: 1px solid #334155; border-radius: 8px;
      color: #f8fafc; font-size: 13px; outline: none;
    }
    input:focus, select:focus { border-color: #3b82f6; }
    .meta {
      background: #020617; border: 1px solid #1e293b; border-radius: 8px;
      padding: 10px 12px; margin-bottom: 18px; font-size: 11px; color: #64748b;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .meta div { margin-bottom: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .meta span { color: #94a3b8; }
    .btn {
      width: 100%; padding: 11px 16px; border: none; border-radius: 8px;
      background: #2563eb; color: #ffffff; font-weight: 600; font-size: 13px;
      cursor: pointer; transition: background 0.15s;
    }
    .btn:hover { background: #3b82f6; }
    .btn-sec {
      width: 100%; margin-top: 8px; padding: 9px 16px; border: 1px solid #334155;
      border-radius: 8px; background: transparent; color: #94a3b8; font-size: 12px; cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">${provider.protocol} · FEDERATED IDP</span>
    <h1>Autenticar via ${provider.name}</h1>
    <p class="sub">Provedor de Identidade Corporativo conectado ao <strong>Scenario Mocking Platform</strong>.</p>

    <form method="GET" action="/auth/callback">
      <input type="hidden" name="state" value="${state}" />
      <input type="hidden" name="provider" value="${provider.id}" />
      <input type="hidden" name="code" value="authcode_${crypto.randomBytes(12).toString('hex')}" />

      <label>E-mail Corporativo (NameID / UPN)</label>
      <input type="email" name="email" value="${loginHint}" required />

      <label>Nome Completo (Display Name)</label>
      <input type="text" name="name" value="${defaultName}" required />

      <label>Role RBAC no Control Plane</label>
      <select name="role">
        <option value="PLATFORM_ADMIN" ${roleHint === 'PLATFORM_ADMIN' ? 'selected' : ''}>PLATFORM_ADMIN (Acesso Total & Publicação)</option>
        <option value="SCENARIO_ARCHITECT" ${roleHint === 'SCENARIO_ARCHITECT' ? 'selected' : ''}>SCENARIO_ARCHITECT (Criar Cenários & Mocks)</option>
        <option value="QA_ENGINEER" ${roleHint === 'QA_ENGINEER' ? 'selected' : ''}>QA_ENGINEER (Executar Simulador & Testes)</option>
        <option value="VIEWER" ${roleHint === 'VIEWER' ? 'selected' : ''}>VIEWER (Somente Leitura & Observabilidade)</option>
      </select>

      <div class="meta">
        <div>Issuer: <span>${provider.issuerUrl}</span></div>
        <div>Client ID: <span>${provider.clientId}</span></div>
        <div>Scopes: <span>${provider.scopes.join(' ')}</span></div>
      </div>

      <button type="submit" class="btn">Autorizar e Entrar com ${provider.name}</button>
      <button type="button" class="btn-sec" onclick="window.close()">Cancelar</button>
    </form>
  </div>
</body>
</html>`);
  });

  // OAuth / OIDC / SAML Callback Endpoint (sends postMessage to parent window and closes popup)
  app.get('/auth/callback', (req, res) => {
    const code = (req.query.code as string) || '';
    const state = (req.query.state as string) || '';
    const pending = pendingOAuthStates.get(state);

    const providerId = ((req.query.provider as string) ||
      pending?.providerId ||
      'google') as SsoProviderId;
    const email =
      ((req.query.email as string) || pending?.emailHint || 'adilsoncruz.AC@gmail.com').trim();
    const role = (((req.query.role as string) ||
      pending?.roleHint ||
      'PLATFORM_ADMIN') as UserRole);
    const defaultName = email
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (l) => l.toUpperCase());
    const name = ((req.query.name as string) || defaultName).trim();

    if (pending) {
      pendingOAuthStates.delete(state);
    }

    const userSession = buildSsoUserSession({
      providerId,
      email,
      name,
      role,
    });

    activeSsoSessions.set(userSession.sessionId, userSession);
    activeSsoSessions.set(userSession.accessToken, userSession);

    // Set SameSite=None; Secure cookie for iframe compatibility
    res.setHeader(
      'Set-Cookie',
      `smp_sso_session=${encodeURIComponent(userSession.sessionId)}; Path=/; HttpOnly; SameSite=None; Secure; Max-Age=28800`
    );

    const serializedSession = JSON.stringify(userSession).replace(/</g, '\\u003c');

    res.send(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Autenticação Concluída</title>
  <style>
    body {
      background: #020617; color: #f8fafc; font-family: sans-serif;
      display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0;
    }
    .box { text-align: center; padding: 24px; border: 1px solid #1e293b; border-radius: 12px; background: #0f172a; }
  </style>
</head>
<body>
  <div class="box">
    <p style="margin:0 0 8px;font-weight:600;color:#34d399;">✓ Autenticação SSO concluída com sucesso!</p>
    <p style="margin:0;font-size:12px;color:#94a3b8;">Esta janela será fechada automaticamente...</p>
  </div>
  <script>
    (function() {
      const userSession = ${serializedSession};
      if (window.opener) {
        window.opener.postMessage({
          type: 'OAUTH_AUTH_SUCCESS',
          code: ${JSON.stringify(code)},
          user: userSession
        }, '*');
        setTimeout(() => window.close(), 150);
      } else {
        window.location.href = '/';
      }
    })();
  </script>
</body>
</html>`);
  });

  // Direct Instant SSO Login endpoint (for 1-click corporate domain / fallback if popups are blocked)
  app.post('/api/auth/sso/direct', (req, res) => {
    const { provider, email, name, role } = req.body as {
      provider?: SsoProviderId;
      email?: string;
      name?: string;
      role?: UserRole;
    };
    const cleanEmail = (email || 'adilsoncruz.AC@gmail.com').trim();
    const defaultName = cleanEmail
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (l) => l.toUpperCase());

    const userSession = buildSsoUserSession({
      providerId: provider || 'google',
      email: cleanEmail,
      name: (name || defaultName).trim(),
      role: role || 'PLATFORM_ADMIN',
    });

    activeSsoSessions.set(userSession.sessionId, userSession);
    activeSsoSessions.set(userSession.accessToken, userSession);

    res.setHeader(
      'Set-Cookie',
      `smp_sso_session=${encodeURIComponent(userSession.sessionId)}; Path=/; HttpOnly; SameSite=None; Secure; Max-Age=28800`
    );

    res.json({ authenticated: true, user: userSession });
  });

  app.get('/api/auth/session', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      const user = activeSsoSessions.get(token);
      if (user) {
        return res.json({ authenticated: true, user });
      }
    }
    const cookies = parseCookies(req.headers.cookie);
    if (cookies.smp_sso_session) {
      const user = activeSsoSessions.get(cookies.smp_sso_session);
      if (user) {
        return res.json({ authenticated: true, user });
      }
    }
    res.json({ authenticated: false, user: null });
  });

  app.post('/api/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      const existing = activeSsoSessions.get(token);
      if (existing) {
        activeSsoSessions.delete(existing.sessionId);
        activeSsoSessions.delete(existing.accessToken);
      }
    }
    const cookies = parseCookies(req.headers.cookie);
    if (cookies.smp_sso_session) {
      const existing = activeSsoSessions.get(cookies.smp_sso_session);
      if (existing) {
        activeSsoSessions.delete(existing.sessionId);
        activeSsoSessions.delete(existing.accessToken);
      }
    }
    res.setHeader(
      'Set-Cookie',
      'smp_sso_session=; Path=/; HttpOnly; SameSite=None; Secure; Max-Age=0'
    );
    res.json({ ok: true });
  });

  app.get('/api/scenarios', (_req, res) => {
    res.json(Array.from(scenarios.values()));
  });

  app.get('/api/scenarios/:id', (req, res) => {
    const sc = scenarios.get(req.params.id);
    if (!sc) return res.status(404).json({ error: 'SCENARIO_NOT_FOUND' });
    res.json(sc);
  });

  app.post('/api/scenarios', (req, res) => {
    const body = req.body as Partial<Scenario>;
    const id = (body.id || `scenario-${Date.now()}`).trim();
    const now = new Date().toISOString();
    const bindings = body.bindings || {};
    const explicitMockIds = Object.values(bindings)
      .map((b) => b.mockId)
      .filter((m): m is string => Boolean(m));
    const mergedMocks = Array.from(new Set([...(body.mocks || []), ...explicitMockIds]));

    const newScenario: Scenario = {
      id,
      name: body.name || id,
      description: body.description || '',
      status: body.status || 'ACTIVE',
      version: body.version || 1,
      immutable: body.status === 'PUBLISHED',
      defaultTtl: body.defaultTtl || 604800,
      bindings,
      mocks: mergedMocks,
      createdAt: now,
      updatedAt: now,
    };
    scenarios.set(id, newScenario);
    res.status(201).json(newScenario);
  });

  app.put('/api/scenarios/:id', (req, res) => {
    const existing = scenarios.get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'SCENARIO_NOT_FOUND' });
    const body = req.body as Partial<Scenario>;
    const bindings = body.bindings ?? existing.bindings;
    const explicitMockIds = Object.values(bindings)
      .map((b) => b.mockId)
      .filter((m): m is string => Boolean(m));
    const mergedMocks = Array.from(new Set([...(body.mocks ?? existing.mocks), ...explicitMockIds]));

    const updated: Scenario = {
      ...existing,
      name: body.name ?? existing.name,
      description: body.description ?? existing.description,
      defaultTtl: body.defaultTtl ?? existing.defaultTtl,
      bindings,
      mocks: mergedMocks,
      updatedAt: new Date().toISOString(),
    };
    scenarios.set(existing.id, updated);
    res.json(updated);
  });

  app.post('/api/scenarios/:id/publish', (req, res) => {
    const sc = scenarios.get(req.params.id);
    if (!sc) return res.status(404).json({ error: 'SCENARIO_NOT_FOUND' });
    const updated: Scenario = {
      ...sc,
      version: sc.version + 1,
      status: 'PUBLISHED',
      immutable: true,
      updatedAt: new Date().toISOString(),
    };
    scenarios.set(sc.id, updated);
    res.json(updated);
  });

  app.put('/api/scenarios/:id/bindings', (req, res) => {
    const sc = scenarios.get(req.params.id);
    if (!sc) return res.status(404).json({ error: 'SCENARIO_NOT_FOUND' });
    const { integrationId, resolutionMode, mockId } = req.body as ScenarioMockBinding;
    const updatedBindings = { ...sc.bindings };
    if (!resolutionMode) {
      delete updatedBindings[integrationId];
    } else {
      updatedBindings[integrationId] = {
        scenarioId: sc.id,
        integrationId,
        resolutionMode,
        mockId: resolutionMode === 'EXPLICIT' ? mockId : undefined,
      };
    }
    const updatedMocks = Array.from(new Set([...sc.mocks, ...(mockId ? [mockId] : [])]));
    const updated: Scenario = {
      ...sc,
      bindings: updatedBindings,
      mocks: updatedMocks,
      updatedAt: new Date().toISOString(),
    };
    scenarios.set(sc.id, updated);
    res.json(updated);
  });

  app.get('/api/integrations', (_req, res) => {
    res.json(Array.from(integrations.values()));
  });

  app.post('/api/integrations', (req, res) => {
    const body = req.body as Integration;
    integrations.set(body.id, body);
    res.status(201).json(body);
  });

  app.get('/api/mocks', (_req, res) => {
    res.json(Array.from(mocks.values()));
  });

  app.post('/api/mocks', (req, res) => {
    const body = req.body as Partial<MockDefinition>;
    const id = (body.id || `mock-${Date.now()}`).trim();
    const now = new Date();
    const retention = body.retention || 'TTL';
    const ttlSeconds = body.ttlSeconds ?? 86400;
    const expiresAt =
      retention === 'PERMANENT' ? undefined : new Date(now.getTime() + ttlSeconds * 1000).toISOString();

    const requestMatcher: RequestMatcher = body.request || {
      host: 'payment.example.com',
      method: 'POST',
      path: { matcher: 'EXACT', value: '/payments' },
    };

    const newMock: MockDefinition = {
      id,
      name: body.name || id,
      scenarioId: body.scenarioId,
      integrationId: body.integrationId,
      request: requestMatcher,
      response: body.response || {
        status: 200,
        headers: { 'content-type': 'application/json' },
        body: { ok: true },
      },
      priority: Number(body.priority ?? 10),
      retention,
      ttlSeconds,
      fingerprint: computeFingerprint(
        body.scenarioId,
        requestMatcher.host,
        requestMatcher.method,
        requestMatcher.path?.value || '/',
        requestMatcher.query,
        requestMatcher.headers,
        requestMatcher.bodyFields
      ),
      createdAt: now.toISOString(),
      expiresAt,
    };

    mocks.set(id, newMock);
    if (body.scenarioId && scenarios.has(body.scenarioId)) {
      const sc = scenarios.get(body.scenarioId)!;
      if (!sc.mocks.includes(id)) {
        sc.mocks.push(id);
      }
    }
    res.status(201).json(newMock);
  });

  app.put('/api/mocks/:id', (req, res) => {
    const existing = mocks.get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'MOCK_NOT_FOUND' });
    const body = req.body as Partial<MockDefinition>;
    const now = new Date();
    const retention = body.retention || existing.retention;
    const ttlSeconds = body.ttlSeconds ?? existing.ttlSeconds;
    const expiresAt =
      retention === 'PERMANENT'
        ? undefined
        : new Date(now.getTime() + ttlSeconds * 1000).toISOString();
    const requestMatcher: RequestMatcher = body.request || existing.request;

    const updated: MockDefinition = {
      ...existing,
      ...body,
      id: existing.id,
      request: requestMatcher,
      retention,
      ttlSeconds,
      expiresAt,
      fingerprint: computeFingerprint(
        body.scenarioId ?? existing.scenarioId,
        requestMatcher.host,
        requestMatcher.method,
        requestMatcher.path?.value || '/',
        requestMatcher.query,
        requestMatcher.headers,
        requestMatcher.bodyFields
      ),
    };
    mocks.set(existing.id, updated);
    res.json(updated);
  });

  app.delete('/api/mocks/:id', (req, res) => {
    mocks.delete(req.params.id);
    res.status(204).end();
  });

  app.post(['/resolve', '/mock/resolve', '/api/resolve'], async (req, res) => {
    const { scenarioId, request } = req.body || {};
    if (scenarioId && request) {
      try {
        const mocksCol = getMocksCol();
        const reqMethod = (request.method || 'GET').toUpperCase();
        const reqPath = (request.path || '/').split('?')[0];

        // 1. Prioritize active mock matching this scenario, method and endpoint
        const matchedMock = await mocksCol.findOne({
          scenarioId: scenarioId.trim(),
          method: reqMethod,
          endpoint: reqPath,
          status: 'Ativo',
        });

        if (matchedMock) {
          let parsedBody: any = matchedMock.response?.body;
          if (typeof parsedBody === 'string') {
            try {
              parsedBody = JSON.parse(parsedBody);
            } catch {
              // keep as string
            }
          }

          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            'X-Mock-Platform-Resolved': matchedMock.id,
            'X-Scenario-Id': scenarioId,
          };

          if (Array.isArray(matchedMock.response?.headers)) {
            for (const h of matchedMock.response.headers) {
              if (h.key) headers[h.key] = h.value;
            }
          }

          if (matchedMock.response?.delay?.type === 'FIXED' && matchedMock.response.delay.fixedMs) {
            await new Promise((r) => setTimeout(r, matchedMock.response.delay.fixedMs));
          }

          return res.json({
            matched: true,
            selectedMockId: matchedMock.id,
            resolutionMode: 'MATCH',
            score: 100,
            response: {
              status: matchedMock.response?.status || 200,
              headers,
              body: parsedBody,
            },
          });
        }
      } catch (err) {
        console.error('[Resolve] MongoDB query error:', err);
      }
    }

    const result = resolveOutboundRequest(req.body);
    res.json(result);
  });

  app.post('/api/simulate-flow', (req, res) => {
    const {
      scenarioId,
      downstreamAttemptedScenarioHeader,
      sdkConfig,
      clientTierHeader,
      customerId,
    } = req.body as {
      scenarioId?: string;
      downstreamAttemptedScenarioHeader?: string;
      sdkConfig: {
        alwaysTryMock: boolean;
        alwaysTryMockBy: string[];
        fallbackMode: 'MOCK_ONLY' | 'MOCK_THEN_REAL' | 'REAL_ONLY';
      };
      clientTierHeader?: string;
      customerId?: string;
    };

    const authoritativeScenarioId = scenarioId?.trim() || undefined;
    const scenario = authoritativeScenarioId ? scenarios.get(authoritativeScenarioId) : undefined;

    const outboundCalls: Array<{
      stepOrder: number;
      integrationId: string;
      serviceName: string;
      realUrl: string;
      host: string;
      method: string;
      path: string;
      query: Record<string, string>;
      headers: Record<string, string>;
      body?: Record<string, unknown>;
    }> = [
      {
        stepOrder: 1,
        integrationId: 'payment.create',
        serviceName: 'Payment Gateway API',
        realUrl: 'https://payment.example.com/payments?channel=MOBILE&region=BR',
        host: 'payment.example.com',
        method: 'POST',
        path: '/payments',
        query: { channel: 'MOBILE', region: 'BR' },
        headers: {
          'content-type': 'application/json',
          'X-Device-OS': 'iOS',
          ...(clientTierHeader ? { 'X-Client-Type': clientTierHeader } : {}),
        },
        body: {
          customerId: customerId || '123',
          amount: 459.9,
          currency: 'BRL',
          paymentMethod: { type: 'CREDIT_CARD', installments: 3 },
        },
      },
      {
        stepOrder: 2,
        integrationId: 'customer.get',
        serviceName: 'Customer Profile API',
        realUrl: `https://customer.example.com/customers/${customerId || '123'}`,
        host: 'customer.example.com',
        method: 'GET',
        path: `/customers/${customerId || '123'}`,
        query: {},
        headers: { accept: 'application/json' },
        body: undefined,
      },
      {
        stepOrder: 3,
        integrationId: 'fraud.check',
        serviceName: 'Fraud Risk Engine API',
        realUrl: 'https://fraud.example.com/fraud/analyze',
        host: 'fraud.example.com',
        method: 'POST',
        path: '/fraud/analyze',
        query: {},
        headers: { 'content-type': 'application/json' },
        body: { customerId: customerId || '123', deviceTrust: 'HIGH' },
      },
      {
        stepOrder: 4,
        integrationId: 'pdf.generate',
        serviceName: 'PDF Receipt / Boleto Generator API',
        realUrl: 'https://pdf-service.example.com/v1/pdf/generate',
        host: 'pdf-service.example.com',
        method: 'POST',
        path: '/v1/pdf/generate',
        query: {},
        headers: { 'content-type': 'application/json' },
        body: { customerId: customerId || '123', documentType: 'PAYMENT_RECEIPT_PDF' },
      },
      {
        stepOrder: 5,
        integrationId: 'notification.send',
        serviceName: 'Notification Dispatch API',
        realUrl: 'https://notification.example.com/notifications/dispatch',
        host: 'notification.example.com',
        method: 'POST',
        path: '/notifications/dispatch',
        query: {},
        headers: { 'content-type': 'application/json' },
        body: { customerId: customerId || '123', channel: 'EMAIL' },
      },
    ];

    const traceSteps = outboundCalls.map((call) => {
      if (sdkConfig.fallbackMode === 'REAL_ONLY') {
        return {
          ...call,
          outcome: 'REAL_API' as const,
          propagatedHeader: authoritativeScenarioId ? `X-Scenario-Id: ${authoritativeScenarioId}` : 'None',
          overriddenDownstreamHeader:
            downstreamAttemptedScenarioHeader &&
            authoritativeScenarioId &&
            downstreamAttemptedScenarioHeader !== authoritativeScenarioId
              ? `Ignored "${downstreamAttemptedScenarioHeader}" → Preserved "${authoritativeScenarioId}"`
              : undefined,
          resolution: null,
          finalStatus: 200,
          finalBody: { source: 'REAL_EXTERNAL_SERVICE', host: call.host, ok: true },
        };
      }

      const bindingInScenario = scenario?.bindings?.[call.integrationId];
      const hasScenarioBinding = Boolean(bindingInScenario);
      const eligibleBySdkPolicy =
        sdkConfig.alwaysTryMock ||
        sdkConfig.alwaysTryMockBy.some((h) => h.toLowerCase() === call.host.toLowerCase());

      if (!hasScenarioBinding && !eligibleBySdkPolicy) {
        return {
          ...call,
          outcome: 'REAL_API' as const,
          propagatedHeader: authoritativeScenarioId ? `X-Scenario-Id: ${authoritativeScenarioId}` : 'None',
          overriddenDownstreamHeader:
            downstreamAttemptedScenarioHeader &&
            authoritativeScenarioId &&
            downstreamAttemptedScenarioHeader !== authoritativeScenarioId
              ? `Ignored "${downstreamAttemptedScenarioHeader}" → Preserved "${authoritativeScenarioId}"`
              : undefined,
          resolution: null,
          finalStatus: 200,
          finalBody: {
            source: 'REAL_EXTERNAL_SERVICE',
            host: call.host,
            note: 'Integration not registered in Scenario bindings; forwarded directly to Real API with X-Scenario-Id propagated',
          },
        };
      }

      const resolution = resolveOutboundRequest({
        scenarioId: authoritativeScenarioId,
        integrationId: call.integrationId,
        explicitMockId:
          bindingInScenario?.resolutionMode === 'EXPLICIT' ? bindingInScenario.mockId : undefined,
        request: {
          host: call.host,
          method: call.method,
          path: call.path,
          query: call.query,
          headers: call.headers,
          body: call.body,
        },
      });

      if (resolution.matched && resolution.response) {
        return {
          ...call,
          outcome: 'MOCK_RESOLVED' as const,
          propagatedHeader: authoritativeScenarioId ? `X-Scenario-Id: ${authoritativeScenarioId}` : 'None',
          overriddenDownstreamHeader:
            downstreamAttemptedScenarioHeader &&
            authoritativeScenarioId &&
            downstreamAttemptedScenarioHeader !== authoritativeScenarioId
              ? `Ignored "${downstreamAttemptedScenarioHeader}" → Preserved "${authoritativeScenarioId}"`
              : undefined,
          resolution,
          finalStatus: resolution.response.status,
          finalBody: resolution.response.body,
        };
      }

      if (sdkConfig.fallbackMode === 'MOCK_ONLY') {
        return {
          ...call,
          outcome: 'ERROR_MOCK_ONLY' as const,
          propagatedHeader: authoritativeScenarioId ? `X-Scenario-Id: ${authoritativeScenarioId}` : 'None',
          resolution,
          finalStatus: 502,
          finalBody: {
            error: 'MOCK_NOT_FOUND_IN_STRICT_MODE',
            policy: 'MOCK_ONLY',
            host: call.host,
          },
        };
      }

      return {
        ...call,
        outcome: 'REAL_API' as const,
        propagatedHeader: authoritativeScenarioId ? `X-Scenario-Id: ${authoritativeScenarioId}` : 'None',
        overriddenDownstreamHeader:
          downstreamAttemptedScenarioHeader &&
          authoritativeScenarioId &&
          downstreamAttemptedScenarioHeader !== authoritativeScenarioId
            ? `Ignored "${downstreamAttemptedScenarioHeader}" → Preserved "${authoritativeScenarioId}"`
            : undefined,
        resolution,
        finalStatus: 200,
        finalBody: {
          source: 'REAL_EXTERNAL_SERVICE_FALLBACK',
          host: call.host,
          policy: 'MOCK_THEN_REAL',
        },
      };
    });

    res.json({
      scenarioId: authoritativeScenarioId,
      scenarioVersion: scenario?.version ?? null,
      sdkConfig,
      steps: traceSteps,
    });
  });

  app.get('/api/observability', (_req, res) => {
    res.json(observabilityLogs.slice(0, 50));
  });

  app.get('/api/monorepo/files', async (_req, res) => {
    try {
      const apiDir = path.join(workspaceRoot, 'api');
      const sdksDir = path.join(workspaceRoot, 'sdks');
      const toolSrcDir = path.join(__dirname, 'src');
      const [apiFiles, sdkFiles, toolFiles] = await Promise.all([
        listMonorepoFiles(apiDir, workspaceRoot),
        listMonorepoFiles(sdksDir, workspaceRoot),
        listMonorepoFiles(toolSrcDir, workspaceRoot),
      ]);
      res.json([...apiFiles, ...sdkFiles, ...toolFiles]);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/monorepo/file', async (req, res) => {
    try {
      const relPath = String(req.query.path || '');
      const allowedRoots = [
        path.resolve(workspaceRoot, 'api'),
        path.resolve(workspaceRoot, 'sdks'),
        path.resolve(workspaceRoot, 'tool'),
      ];
      const target = path.resolve(workspaceRoot, relPath);
      if (!allowedRoots.some((root) => target.startsWith(root))) {
        return res.status(403).json({ error: 'Invalid path' });
      }
      const content = await fs.readFile(target, 'utf-8');
      res.json({ path: relPath, content });
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  app.put('/api/monorepo/file', async (req, res) => {
    try {
      const { path: relPath, content } = req.body as { path: string; content: string };
      const allowedRoots = [
        path.resolve(workspaceRoot, 'api'),
        path.resolve(workspaceRoot, 'sdks'),
        path.resolve(workspaceRoot, 'tool'),
      ];
      const target = path.resolve(workspaceRoot, relPath);
      if (!allowedRoots.some((root) => target.startsWith(root))) {
        return res.status(403).json({ error: 'Invalid path' });
      }
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, content, 'utf-8');
      res.json({ ok: true, path: relPath });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      configFile: path.resolve(__dirname, 'vite.config.ts'),
      root: __dirname,
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(workspaceRoot, 'dist')));
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Scenario Mocking Platform Control Plane running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
