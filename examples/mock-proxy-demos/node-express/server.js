import express from 'express';
import { setGlobalDispatcher, ProxyAgent } from 'undici';

// Enable global HTTP_PROXY support for all standard fetch() calls in Node
const proxyUrl = process.env.HTTP_PROXY || process.env.http_proxy;
if (proxyUrl) {
  console.log(`[Node Consumer] Configuring global ProxyAgent -> ${proxyUrl}`);
  setGlobalDispatcher(new ProxyAgent(proxyUrl));
}

const app = express();
app.use(express.json());

const PAYMENT_SERVICE_URL = process.env.PAYMENT_SERVICE_URL || 'http://payment-service:8082/v1/payments/authorize';

app.post('/checkout', async (req, res) => {
  const scenarioId = req.headers['x-scenario-id'];
  console.log(`[Node Consumer] Handling /checkout (X-Scenario-Id: ${scenarioId})`);

  try {
    const paymentResp = await fetch(PAYMENT_SERVICE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(scenarioId ? { 'X-Scenario-Id': scenarioId } : {}),
      },
      body: JSON.stringify({
        orderId: 'order_node_303',
        amount: 89.90,
        currency: 'BRL',
      }),
    });

    const paymentData = await paymentResp.json().catch(() => ({}));

    res.json({
      checkoutStatus: 'COMPLETED',
      language: 'Node.js (Express + fetch)',
      paymentDetails: paymentData,
    });
  } catch (err) {
    res.status(502).json({ error: 'Payment call failed', details: err.message });
  }
});

app.get('/health', (_req, res) => res.json({ status: 'UP' }));

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`[Node Consumer] Listening on port ${port} (HTTP_PROXY: ${proxyUrl})`);
});
