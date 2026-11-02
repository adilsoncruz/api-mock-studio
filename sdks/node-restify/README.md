# Scenario Mock SDK — Node.js / Restify / Express (`@scenario-mock/node-restify-sdk`)

SDK oficial para aplicações **Node.js / TypeScript** utilizando **Restify**, **Express** ou servidores `node:http` nativos.

Utiliza `AsyncLocalStorage` (`node:async_hooks`) para propagar o `scenarioId` da requisição de entrada até qualquer chamada HTTP de saída (`fetch`, `http.request`, `https.request`, `axios`), sem necessidade de alterar assinaturas de funções.

---

## Instalação

```bash
npm install @scenario-mock/node-restify-sdk
```

---

## Como Configurar na Sua API

```typescript
import express from 'express';
import {
  createScenarioMockMiddleware,
  installOutboundFetchInterceptor,
} from '@scenario-mock/node-restify-sdk';

const app = express();
app.use(express.json());

const sdkConfig = {
  mockEngineUrl: process.env.MOCK_API_HOST || 'http://localhost:8080',
  telemetryUrl: process.env.MOCK_TELEMETRY_URL || 'http://localhost:3000/api/studio/executions',
  serviceName: 'checkout-service',
  projectId: 'prj_ecommerce',
  defaultExecutionMode: 'FAIL_OPEN' as const,
  timeoutMs: 1500,
};

// 1. Instala o interceptor Outbound no globalThis.fetch
installOutboundFetchInterceptor(sdkConfig);

// 2. Registra o middleware Inbound para capturar x-mock-scenario-id e reportar telemetria
app.use(createScenarioMockMiddleware(sdkConfig));

app.post('/checkout', async (req, res) => {
  // Qualquer fetch externo será interceptado automaticamente quando x-mock-scenario-id estiver presente!
  const paymentResp = await fetch('https://api.pagamentos.internal/v1/payments/authorize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId: req.body.orderId, metodo: 'PIX', valor: req.body.valor }),
  });

  const paymentData = await paymentResp.json();
  res.status(200).json({ status: 'PROCESSED', payment: paymentData });
});

app.listen(4000);
```

---

## Opções de Configuração (`ScenarioMockConfig`)

| Propriedade | Tipo | Obrigatório | Descrição |
| :--- | :--- | :---: | :--- |
| `mockEngineUrl` | `string` | Sim | Host da API de Mock (ex.: `http://localhost:8080`). |
| `telemetryUrl` | `string` | Não | Endpoint para envio do histórico de execução (`/api/studio/executions`). |
| `serviceName` | `string` | Não | Nome do microsserviço instrumentado. |
| `projectId` | `string` | Não | ID do projeto no Studio (ex.: `prj_ecommerce`). |
| `defaultExecutionMode` | `'FAIL_OPEN' \| 'FAIL_CLOSED'` | Não | Define se falhas no Mock Engine devem seguir para a chamada real (`FAIL_OPEN`, padrão) ou abortar (`FAIL_CLOSED`). |
| `timeoutMs` | `number` | Não | Timeout máximo em ms ao consultar `POST /resolve` (padrão: `1500`). |
| `excludedHosts` | `string[]` | Não | Lista de hosts que nunca devem ser interceptados. |

---

## Executando os Testes do SDK

Na raiz do repositório:

```bash
npm test
```

Ou diretamente:
```bash
node --import tsx --test sdks/node-restify/test/sdk.test.ts
```
