import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createCheckoutServer } from '../src/server.ts';

test('E2E Consumer Project (node-checkout-api): executes Checkout flow with Mocked Payment + Real Inventory Call and saves full execution history', async () => {
  const executionHistoryLog: Array<Record<string, any>> = [];
  let realInventoryScenarioHeader = '';
  let realInventoryExecutionHeader = '';

  // 1. Mock API Server (Control + Data Plane)
  const mockApiServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      if (req.url?.startsWith('/scenarios/')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: 'scn_checkout_pix', version: 1, bindings: {} }));
        return;
      }

      if (req.url === '/resolve' && req.method === 'POST') {
        const payload = JSON.parse(body);

        // Somente a chamada de Pagamento (/v1/payments/authorize) está cadastrada no cenário
        if (payload.request?.path === '/v1/payments/authorize') {
          executionHistoryLog.push({
            executionId: payload.executionId,
            scenarioId: payload.scenarioId,
            stepOrder: payload.stepOrder,
            executionMode: 'MOCKED',
            endpoint: payload.request.path,
            selectedMockId: 'mck_pix_success_201',
          });

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              matched: true,
              selectedMockId: 'mck_pix_success_201',
              response: {
                status: 201,
                headers: { 'Content-Type': 'application/json' },
                body: {
                  chargeId: 'pix_chg_7788',
                  status: 'APPROVED',
                  source: 'MOCK_API',
                },
              },
            })
          );
          return;
        }

        // Qualquer outra integração (ex.: /v1/inventory/reserve) não tem mock no cenário
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ matched: false }));
        return;
      }

      if (req.url === '/telemetry' && req.method === 'POST') {
        const stepEvent = JSON.parse(body);
        executionHistoryLog.push(stepEvent);
        res.writeHead(202, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ recorded: true }));
        return;
      }

      res.writeHead(404);
      res.end();
    });
  });

  await new Promise<void>((r) => mockApiServer.listen(0, '127.0.0.1', r));
  const mockApiPort = (mockApiServer.address() as any).port;

  // 2. Real Inventory Upstream Service
  const realInventoryServer = http.createServer((req, res) => {
    realInventoryScenarioHeader = String(req.headers['x-scenario-id'] || '');
    realInventoryExecutionHeader = String(req.headers['x-execution-id'] || '');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        reservationId: 'res_real_5544',
        warehouse: 'SP-CD-01',
        source: 'REAL_UPSTREAM_CALL',
      })
    );
  });

  await new Promise<void>((r) => realInventoryServer.listen(0, '127.0.0.1', r));
  const inventoryPort = (realInventoryServer.address() as any).port;

  // 3. Checkout Consumer Service (using the SDK)
  const checkoutServer = createCheckoutServer({
    mockApiHost: `http://127.0.0.1:${mockApiPort}`,
    paymentsBaseUrl: `http://127.0.0.1:${inventoryPort}`,
    inventoryBaseUrl: `http://127.0.0.1:${inventoryPort}`,
  });

  await new Promise<void>((r) => checkoutServer.listen(0, '127.0.0.1', r));
  const checkoutPort = (checkoutServer.address() as any).port;

  try {
    // 4. Dispara o teste de entrada na API de Checkout com X-Scenario-Id
    const res = await fetch(`http://127.0.0.1:${checkoutPort}/checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Scenario-Id': 'scn_checkout_pix',
        'X-Execution-Id': 'exec_e2e_checkout_99',
      },
      body: JSON.stringify({
        clienteId: 'cli-1001',
        produtos: [{ id: 'prod-001', quantidade: 1 }],
        pagamento: { metodo: 'PIX' },
      }),
    });

    assert.equal(res.status, 201);
    const body = (await res.json()) as Record<string, any>;

    // Verifica que Pagamento veio do Mock e Estoque veio da Chamada Real
    assert.equal(body.orderStatus, 'CONFIRMED');
    assert.equal(body.payment.source, 'MOCK_API');
    assert.equal(body.payment.chargeId, 'pix_chg_7788');
    assert.equal(body.inventory.source, 'REAL_UPSTREAM_CALL');
    assert.equal(body.inventory.reservationId, 'res_real_5544');

    // Verifica que o SDK propagou X-Scenario-Id e X-Execution-Id para a API Real de Estoque
    assert.equal(realInventoryScenarioHeader, 'scn_checkout_pix');
    assert.equal(realInventoryExecutionHeader, 'exec_e2e_checkout_99');

    // Aguarda flush assíncrono da telemetria
    await new Promise((r) => setTimeout(r, 50));

    // Verifica que o histórico de execução salvou as 3 etapas sob o mesmo executionId:
    // 1. INBOUND_ENTRY (request de entrada)
    // 2. MOCKED (integração de pagamento mockada)
    // 3. REAL_CALL (integração de estoque real)
    const inboundStep = executionHistoryLog.find((s) => s.executionMode === 'INBOUND_ENTRY');
    const mockedStep = executionHistoryLog.find((s) => s.executionMode === 'MOCKED');
    const realCallStep = executionHistoryLog.find((s) => s.executionMode === 'REAL_CALL');

    assert.ok(inboundStep, 'Histórico deve conter a etapa INBOUND_ENTRY');
    assert.ok(mockedStep, 'Histórico deve conter a etapa MOCKED');
    assert.ok(realCallStep, 'Histórico deve conter a etapa REAL_CALL');

    assert.equal(inboundStep.executionId, 'exec_e2e_checkout_99');
    assert.equal(mockedStep.executionId, 'exec_e2e_checkout_99');
    assert.equal(realCallStep.executionId, 'exec_e2e_checkout_99');
  } finally {
    checkoutServer.close();
    realInventoryServer.close();
    mockApiServer.close();
  }
});
