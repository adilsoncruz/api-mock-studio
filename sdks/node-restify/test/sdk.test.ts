import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  createScenarioInboundMiddleware,
  createMockAwareFetch,
  type MockSDKOptions,
} from '../src/index.ts';

test('Node SDK: captures INBOUND_ENTRY, resolves MOCKED integration, and records REAL_CALL fallback', async () => {
  const telemetryEvents: Array<Record<string, any>> = [];
  const resolveCalls: Array<Record<string, any>> = [];
  let realServiceReceivedHeaders: http.IncomingHttpHeaders = {};

  // 1. Start Mock Platform Server (/scenarios/:id, /resolve, /telemetry)
  const mockPlatformServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      if (req.url?.startsWith('/scenarios/')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            id: 'scn_checkout_pix',
            version: 2,
            bindings: {},
          })
        );
        return;
      }

      if (req.url === '/resolve' && req.method === 'POST') {
        const parsed = JSON.parse(body);
        resolveCalls.push(parsed);

        // Mock only the /v1/payments/authorize call
        if (parsed.request?.path === '/v1/payments/authorize') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              matched: true,
              selectedMockId: 'mck_pix_201',
              response: {
                status: 201,
                headers: { 'Content-Type': 'application/json' },
                body: {
                  transactionId: 'tx_mock_pix_123',
                  status: 'APPROVED_BY_MOCK',
                },
              },
            })
          );
          return;
        }

        // Not matched -> SDK should fallback to REAL_CALL
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ matched: false }));
        return;
      }

      if (req.url === '/telemetry' && req.method === 'POST') {
        telemetryEvents.push(JSON.parse(body));
        res.writeHead(202, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      res.writeHead(404);
      res.end();
    });
  });

  await new Promise<void>((resolve) => mockPlatformServer.listen(0, '127.0.0.1', resolve));
  const platformPort = (mockPlatformServer.address() as any).port;

  // 2. Start Real Downstream Service (for the unmocked inventory integration)
  const realInventoryServer = http.createServer((req, res) => {
    realServiceReceivedHeaders = req.headers;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ reserved: true, source: 'REAL_INVENTORY_SERVICE' }));
  });

  await new Promise<void>((resolve) => realInventoryServer.listen(0, '127.0.0.1', resolve));
  const inventoryPort = (realInventoryServer.address() as any).port;

  try {
    const sdkOptions: MockSDKOptions = {
      platformUrl: `http://127.0.0.1:${platformPort}`,
      apiKey: 'sdk-test-key',
      serviceName: 'checkout-api-node',
      alwaysTryMock: true,
      fallbackMode: 'MOCK_THEN_REAL',
    };

    const middleware = createScenarioInboundMiddleware(sdkOptions);
    const mockAwareFetch = createMockAwareFetch(sdkOptions);

    // 3. Simulate Consumer API Server using Inbound Middleware + Outbound Fetch
    const consumerServer = http.createServer((req, res) => {
      middleware(req, res, async () => {
        // Call 1: Payment (Mocked in scenario)
        const payRes = await mockAwareFetch(
          `http://127.0.0.1:${inventoryPort}/v1/payments/authorize`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ amount: 250.0, method: 'PIX' }),
          }
        );
        const paymentData = await payRes.json();

        // Call 2: Inventory (Not mocked -> calls Real Service & logs REAL_CALL)
        const invRes = await mockAwareFetch(
          `http://127.0.0.1:${inventoryPort}/v1/inventory/reserve`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sku: 'SKU-900', qty: 1 }),
          }
        );
        const inventoryData = await invRes.json();

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ paymentData, inventoryData }));
      });
    });

    await new Promise<void>((resolve) => consumerServer.listen(0, '127.0.0.1', resolve));
    const consumerPort = (consumerServer.address() as any).port;

    // 4. Execute Inbound Request with X-Scenario-Id
    const clientRes = await fetch(`http://127.0.0.1:${consumerPort}/checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Scenario-Id': 'scn_checkout_pix',
        'X-Execution-Id': 'exec_unit_node_01',
      },
      body: JSON.stringify({ orderId: 'ord_100' }),
    });

    assert.equal(clientRes.status, 200);
    const responsePayload = (await clientRes.json()) as Record<string, any>;

    assert.equal(responsePayload.paymentData.status, 'APPROVED_BY_MOCK');
    assert.equal(responsePayload.inventoryData.source, 'REAL_INVENTORY_SERVICE');

    // Verify X-Scenario-Id and X-Execution-Id were propagated to the real service
    assert.equal(realServiceReceivedHeaders['x-scenario-id'], 'scn_checkout_pix');
    assert.equal(realServiceReceivedHeaders['x-execution-id'], 'exec_unit_node_01');

    // Wait briefly for async telemetry events
    await new Promise((r) => setTimeout(r, 40));

    const modes = telemetryEvents.map((e) => e.executionMode);
    assert.ok(modes.includes('INBOUND_ENTRY'), 'Should record INBOUND_ENTRY in telemetry');
    assert.ok(modes.includes('REAL_CALL'), 'Should record REAL_CALL in telemetry');

    consumerServer.close();
  } finally {
    mockPlatformServer.close();
    realInventoryServer.close();
  }
});
