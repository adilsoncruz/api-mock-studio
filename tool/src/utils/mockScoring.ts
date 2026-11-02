import type { MockFormMeta, RuleRow } from '../types';

export function calculatePreviewMockScore(
  mockFormMeta: MockFormMeta,
  mockQueryRules: RuleRow[],
  mockHeaderRules: RuleRow[],
  mockBodyRules: RuleRow[],
  mockXpathRules: RuleRow[]
): { total: number; summary: string } {
  let total = 0;
  const parts: string[] = [];

  if (mockFormMeta.pathValue.trim()) {
    const w =
      mockFormMeta.pathMatcher === 'EXACT'
        ? 30
        : mockFormMeta.pathMatcher === 'TEMPLATE'
        ? 20
        : mockFormMeta.pathMatcher === 'REGEX'
        ? 5
        : 2;
    total += w;
    parts.push(`Path (${mockFormMeta.pathMatcher}) +${w}`);
  }

  if (mockFormMeta.soapActionValue.trim()) {
    total += 30;
    parts.push('SOAPAction +30');
  }

  const validQueries = mockQueryRules.filter((r) => r.key.trim());
  if (validQueries.length > 0) {
    let qSum = 0;
    for (const q of validQueries) {
      qSum += q.matcher === 'REGEX' ? 5 : q.matcher === 'WILDCARD' ? 2 : 10;
    }
    total += qSum;
    parts.push(`${validQueries.length} Query Param(s) +${qSum}`);
  }

  const validHeaders = mockHeaderRules.filter((r) => r.key.trim());
  if (validHeaders.length > 0) {
    let hSum = 0;
    for (const h of validHeaders) {
      hSum += h.matcher === 'REGEX' ? 5 : h.matcher === 'WILDCARD' ? 2 : 10;
    }
    total += hSum;
    parts.push(`${validHeaders.length} Header(s) +${hSum}`);
  }

  const validBody = mockBodyRules.filter((r) => r.key.trim());
  if (validBody.length > 0) {
    let bSum = 0;
    for (const b of validBody) {
      bSum += b.matcher === 'REGEX' ? 5 : b.matcher === 'WILDCARD' ? 2 : 20;
    }
    total += bSum;
    parts.push(`${validBody.length} Body/JSONPath Field(s) +${bSum}`);
  }

  const validXpath = mockXpathRules.filter((r) => r.key.trim());
  if (validXpath.length > 0) {
    const xSum = validXpath.length * 20;
    total += xSum;
    parts.push(`${validXpath.length} XPath Rule(s) +${xSum}`);
  }

  return { total, summary: parts.join(' · ') || 'Host + Method only (Score 0)' };
}

export function evaluatePreviewTemplate(
  mockFormMeta: MockFormMeta,
  mockQueryRules: RuleRow[],
  mockHeaderRules: RuleRow[],
  mockBodyRules: RuleRow[]
): { tokens: string[]; rendered: string } {
  const raw = mockFormMeta.responseBodyJson || '';
  const tokenRegex = /\{\{\s*([^}]+?)\s*\}\}|\$\{\s*([^}]+?)\s*\}/g;
  const tokens: string[] = [];

  const sampleQuery: Record<string, string> = { channel: 'MOBILE', region: 'BR' };
  for (const r of mockQueryRules) {
    if (r.key.trim() && r.value.trim()) sampleQuery[r.key.trim()] = r.value.trim();
  }

  const sampleHeaders: Record<string, string> = {
    'x-client-type': 'premium',
    'x-device-os': 'iOS',
  };
  for (const r of mockHeaderRules) {
    if (r.key.trim() && r.value.trim()) sampleHeaders[r.key.trim().toLowerCase()] = r.value.trim();
  }

  const sampleBody: Record<string, string> = {
    customerId: '123',
    amount: '459.90',
    currency: 'BRL',
    template: 'PAYMENT_RECEIPT_PDF',
    'paymentMethod.type': 'CREDIT_CARD',
    'paymentMethod.installments': '3',
  };
  for (const r of mockBodyRules) {
    if (r.key.trim() && r.value.trim()) {
      sampleBody[r.key.trim().replace(/^\$\./, '')] = r.value.trim();
    }
  }

  const rendered = raw.replace(tokenRegex, (fullMatch, g1, g2) => {
    if (!tokens.includes(fullMatch)) tokens.push(fullMatch);
    let expr = (g1 || g2 || '').trim();
    let fallback: string | undefined;
    if (expr.includes('||')) {
      const [lhs, rhs] = expr.split('||', 2);
      expr = lhs.trim();
      fallback = rhs.trim().replace(/^["']|["']$/g, '');
    }
    if (expr === 'uuid' || expr === 'randomUUID') return 'tx_9f8a7b6c';
    if (expr === 'now' || expr === 'timestamp') return '2026-10-30T18:25:00Z';
    if (expr === 'scenarioId' || expr === 'scenario.id') {
      return mockFormMeta.scenarioId || 'GLOBAL';
    }
    if (expr === 'request.host' || expr === 'host') return mockFormMeta.host;
    if (expr === 'request.method' || expr === 'method') return mockFormMeta.method;
    if (expr === 'request.path' || expr === 'path') return mockFormMeta.pathValue;
    if (expr.startsWith('$.')) {
      const key = expr.slice(2);
      return sampleBody[key] ?? fallback ?? fullMatch;
    }
    if (expr.startsWith('request.body.') || expr.startsWith('body.')) {
      const key = expr.replace(/^(request\.)?body\./, '');
      return sampleBody[key] ?? fallback ?? fullMatch;
    }
    if (expr.startsWith('request.query.') || expr.startsWith('query.')) {
      const key = expr.replace(/^(request\.)?query\./, '');
      return sampleQuery[key] ?? fallback ?? fullMatch;
    }
    if (expr.startsWith('request.headers.') || expr.startsWith('headers.')) {
      const key = expr.replace(/^(request\.)?headers\./, '').toLowerCase();
      return sampleHeaders[key] ?? fallback ?? fullMatch;
    }
    return sampleBody[expr] ?? fallback ?? fullMatch;
  });

  return { tokens, rendered };
}

export function insertTokenIntoJsonTemplate(currentJson: string, token: string): string {
  const trimmed = currentJson.trim();
  if (trimmed.endsWith('}')) {
    const rawKey = token
      .replace(/^\{\{\s*|\s*\}\}$/g, '')
      .replace(/^\$\./, '')
      .replace(/^request\.(body|query|headers)\./, '')
      .split('||')[0]
      .trim();
    const parts = rawKey.split('.');
    const cleanKey = (parts[parts.length - 1] || 'dynamicField').replace(/[^a-zA-Z0-9_-]/g, '');
    const withoutClosing = trimmed.slice(0, -1).trimEnd();
    const needsComma = !withoutClosing.endsWith('{');
    return `${withoutClosing}${needsComma ? ',' : ''}\n  "${cleanKey}": "${token}"\n}`;
  }
  return currentJson + (currentJson.endsWith('\n') ? '' : ' ') + token;
}
