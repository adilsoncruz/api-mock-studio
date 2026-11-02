import http from 'node:http';
import {
  createScenarioInboundMiddleware,
  createMockAwareFetch,
  type MockSDKOptions,
} from '../../../sdks/node-restify/src/index.ts';

export interface CheckoutServiceConfig {
  mockApiHost: string;
  paymentsBaseUrl: string;
  inventoryBaseUrl: string;
}

/**
 * Exemplo de Microserviço de Checkout (api-ecommerce-checkout)
 * implementando o SDK (@mockplatform/node-restify-sdk):
 * 1. Captura a request de entrada (INBOUND_ENTRY) via createScenarioInboundMiddleware
 * 2. Intercepta todas as chamadas de saída via createMockAwareFetch:
 *    - Se a integração estiver no cenário -> retorna o Mock da API de Mock
 *    - Se não estiver no cenário -> faz a chamada real com X-Scenario-Id propagado e salva no histórico (REAL_CALL)
 */
export function createCheckoutServer(config: CheckoutServiceConfig) {
  const sdkOptions: MockSDKOptions = {
    platformUrl: config.mockApiHost,
    apiKey: 'checkout-service-sdk-key',
    serviceName: 'api-ecommerce-checkout',
    alwaysTryMock: true,
    fallbackMode: 'MOCK_THEN_REAL',
  };

  const inboundMiddleware = createScenarioInboundMiddleware(sdkOptions);
  const sdkFetch = createMockAwareFetch(sdkOptions);

  return http.createServer((req, res) => {
    let rawBody = '';
    req.on('data', (chunk) => (rawBody += chunk));
    req.on('end', () => {
      try {
        (req as any).body = rawBody ? JSON.parse(rawBody) : {};
      } catch {
        (req as any).body = {};
      }

      inboundMiddleware(req, res, async () => {
        if (req.method === 'POST' && req.url === '/checkout') {
          const orderPayload = (req as any).body || {};

          // Integração 1: Autorização de Pagamento (Mockada no cenário scn_checkout_pix)
          const paymentRes = await sdkFetch(
            `${config.paymentsBaseUrl}/v1/payments/authorize`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                clienteId: orderPayload.clienteId || 'cli-1001',
                metodo: orderPayload.pagamento?.metodo || 'PIX',
                valor: orderPayload.valorTotal || 199.9,
              }),
            }
          );
          const paymentResult = await paymentRes.json();

          // Integração 2: Reserva de Estoque (Não mockada no cenário -> Chamada Real + Histórico REAL_CALL)
          const inventoryRes = await sdkFetch(
            `${config.inventoryBaseUrl}/v1/inventory/reserve`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                produtos: orderPayload.produtos || [{ id: 'prod-001', quantidade: 1 }],
              }),
            }
          );
          const inventoryResult = await inventoryRes.json();

          res.writeHead(201, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              orderStatus: 'CONFIRMED',
              payment: paymentResult,
              inventory: inventoryResult,
            })
          );
          return;
        }

        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'NOT_FOUND' }));
      });
    });
  });
}
