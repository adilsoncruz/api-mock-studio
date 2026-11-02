# Scenario Mocking Platform — SDKs de Integração (`/sdks`)

Os SDKs da **Scenario Mocking Platform** instrumentam seus microsserviços de forma transparente, sem exigir que você mude as URLs dos clientes HTTP ou escreva `if/else` de homologação no código de domínio.

---

## Como os SDKs Funcionam

Cada SDK atua em **três etapas coordenadas** durante o ciclo de vida de uma requisição:

### 1. Captura de Contexto Inbound (Middleware / Filter)
Quando sua API recebe uma chamada HTTP (ex.: `POST /checkout`), o middleware de entrada:
- Lê o cabeçalho `x-mock-scenario-id` (e opcionalmente `x-mock-execution-mode`).
- Captura os dados da requisição de entrada (método, path, headers e body).
- Armazena esse contexto de forma isolada por requisição/thread (`AsyncLocalStorage` no Node.js, `context.Context` no Go, `ThreadLocal` / `Reactor Context` na JVM).

### 2. Interceptação Outbound em Cada Integração HTTP
Quando seu serviço faz qualquer chamada HTTP para outra API (ex.: gateway de pagamento, antifraude, cálculo de frete):
- O interceptor outbound verifica se há um `scenarioId` ativo no contexto daquela requisição.
- Se houver, envia os metadados da chamada de saída (`host`, `method`, `path`, `headers`, `query`, `body`) para o endpoint `POST /resolve` do Mock Engine.
- **Caso exista mock no cenário (`matched: true`)**:
  - O SDK **curto-circuita** a chamada de rede real e devolve imediatamente o status, headers e body do mock para a sua aplicação.
  - Registra o passo no histórico como `source: "MOCKED"`.
- **Caso não exista mock no cenário (`matched: false`) ou ocorra timeout (Fail-Open)**:
  - O SDK realiza a chamada real normalmente para o serviço de destino.
  - Registra o passo no histórico como `source: "REAL_PASSTHROUGH"`.

### 3. Gravação Automática do Histórico de Execução
Ao finalizar a requisição de entrada (no evento de resposta enviada ao cliente), o SDK envia de forma assíncrona um evento consolidado (`ExecutionTelemetryEvent`) para o Control Plane (`/api/studio/executions`), contendo:
- A requisição de entrada e o status final retornado pela API.
- A lista completa e ordenada de todas as integrações de saída, detalhando o que foi **Mockado** e o que foi **Chamada Real**.

---

## Cabeçalhos Padrão Reconhecidos

| Cabeçalho | Direção | Descrição |
| :--- | :--- | :--- |
| `x-mock-scenario-id` | Inbound / Outbound | Identificador do cenário ativo (ex.: `scn_checkout_pix`). Propagado automaticamente para chamadas downstream. |
| `x-mock-execution-mode` | Inbound | Modo de falha: `FAIL_OPEN` (padrão — faz chamada real se o motor falhar) ou `FAIL_CLOSED` (retorna erro `503` se o motor estiver indisponível). |
| `x-mock-trace-id` | Inbound / Outbound | Identificador único de rastreamento da execução gerada pelo SDK. |
| `x-mock-source` | Response | Adicionado nas respostas interceptadas (`MOCKED` ou `REAL_PASSTHROUGH`). |
| `x-mock-id` | Response | ID do mock que respondeu à chamada interceptada. |

---

## SDKs Disponíveis

| Linguagem / Framework | Diretório | Mecanismo de Contexto | Clientes HTTP Suportados | Documentação |
| :--- | :--- | :--- | :--- | :--- |
| **Node.js / TypeScript** (Express / Restify) | [`/sdks/node-restify`](./node-restify) | `AsyncLocalStorage` (`node:async_hooks`) | `globalThis.fetch`, `http.request`, `https.request`, `axios` | [Ver README](./node-restify/README.md) |
| **Go (Golang)** (`net/http`) | [`/sdks/go-http`](./go-http) | `context.Context` | `http.Client` via `http.RoundTripper` customizado | [Ver README](./go-http/README.md) |
| **Kotlin / Spring Boot 3** | [`/sdks/kotlin-spring`](./kotlin-spring) | `ThreadLocal` + Reactor Context | `RestClient`, `RestTemplate`, `WebClient` | [Ver README](./kotlin-spring/README.md) |
| **Java 17+ / Spring Boot** | [`/sdks/java-spring`](./java-spring) | `ThreadLocal` (`OncePerRequestFilter`) | `RestTemplate`, `RestClient`, `OpenFeign` | [Ver README](./java-spring/README.md) |

---

## Projetos de Exemplo (`/examples`)

Para ver cada SDK funcionando na prática dentro de uma aplicação real com testes de integração automatizados:

- [`/examples/node-checkout-api`](../examples/node-checkout-api): API de Checkout em Node.js que consulta serviço de Pagamentos (Mockado no cenário) e serviço de Estoque (Chamada Real `REAL_PASSTHROUGH`), validando o histórico gravado.
- [`/examples/go-order-api`](../examples/go-order-api): API de Pedidos em Go com `InboundScenarioMiddleware` e `OutboundInterceptTransport`.
- [`/examples/kotlin-spring-payment-api`](../examples/kotlin-spring-payment-api): Microsserviço Kotlin com Spring Boot 3 e testes JUnit 5.
- [`/examples/java-spring-shipping-api`](../examples/java-spring-shipping-api): Microsserviço Java 17 com Spring Boot e testes JUnit 5.
