# Scenario Mocking Platform

Plataforma corporativa de **Mocking Orientado a Cenários (Scenario-Driven API Mocking)** para testes integrados, homologação determinística e simulação de dependências distribuídas em arquiteturas de microsserviços.

---

## Visão Geral

Em ambientes de microsserviços complexos, testar fluxos de ponta a ponta (como aprovação de PIX, antifraude, cálculo de frete ou falhas intermitentes de parceiros) costuma ser frágil devido à instabilidade de ambientes de terceiros e massa de dados compartilhada.

A **Scenario Mocking Platform** resolve esse problema sem exigir alterações nas URLs de integração dos serviços:
1. **Propagação de Contexto Inbound (`x-mock-scenario-id`)**: A requisição de entrada recebe o cabeçalho indicando qual cenário de teste está ativo.
2. **Interceptação Outbound Transparente via SDK**: Em cada chamada HTTP que a API faz para serviços externos ou internos, o SDK intercepta a requisição e consulta o motor de resolução (`/resolve`).
3. **Decisão Inteligente (`MOCKED` vs `REAL_PASSTHROUGH`)**:
   - Se houver um mock correspondente no cenário ativo (avaliado por Host, Método, Path, Headers, Query Params e JSONPath no Body), o SDK retorna a resposta simulada imediatamente (com interpolação dinâmica de variáveis).
   - Caso contrário, a chamada segue normalmente para o serviço real de destino (`REAL_PASSTHROUGH`).
4. **Rastreabilidade Completa (Execution History)**: Cada requisição de entrada e todas as integrações de saída (mockadas ou reais) são registradas na telemetria de execução para auditoria e depuração visual.

---

## Estrutura do Repositório (Monorepo)

```text
├── README.md                        # Documentação geral da plataforma
├── package.json                     # Scripts unificados de desenvolvimento, build e testes
├── tool/                            # Web Studio & Control Plane (React 19 + Vite + Express + MongoDB)
│   ├── README.md                    # Documentação detalhada do App Web (Studio)
│   ├── server.ts                    # Servidor Express + API Studio + Proxy para Go Engine
│   ├── studioApi.ts                 # Rotas de Projetos, Catálogo de APIs, Cenários, Execuções e Auth
│   └── src/                         # Interface visual (Dashboard, Cenários, Mocks, Simulator, Ctrl+K)
├── api/                             # Motor de Resolução de Alta Performance em Go (Go 1.22)
│   ├── README.md                    # Documentação da API Go e algoritmos de resolução
│   ├── Dockerfile                   # Build multi-stage para produção (Alpine + non-root)
│   ├── docker-compose.yml           # Stack containerizada (Go API + DynamoDB Local + Redis)
│   ├── cmd/server/                  # Entrypoint HTTP e testes E2E
│   └── internal/                    # Domínio, Resolver determinístico, Direct Engine e DynamoDB
├── sdks/                            # SDKs de Interceptação Inbound/Outbound
│   ├── README.md                    # Guia arquitetural dos SDKs
│   ├── node-restify/                # SDK para Node.js / Restify / Express + Fetch/HTTP
│   ├── go-http/                     # SDK para Go (Middleware + http.RoundTripper)
│   ├── kotlin-spring/               # SDK para Kotlin / Spring Boot 3 (RestClient + WebClient)
│   └── java-spring/                 # SDK para Java 17+ / Spring Boot (RestTemplate + Feign)
└── examples/                        # Projetos de exemplo consumindo os SDKs com testes integrados
    ├── node-checkout-api/           # Exemplo Node.js + testes automatizados
    ├── go-order-api/                # Exemplo Go + testes automatizados
    ├── kotlin-spring-payment-api/   # Exemplo Kotlin Spring Boot + testes JUnit 5
    └── java-spring-shipping-api/    # Exemplo Java Spring Boot + testes JUnit 5
```

---

## Arquitetura do Fluxo de Execução

```text
[Cliente / Teste E2E]
       │
       │ 1. POST /checkout (Header: x-mock-scenario-id: scn_checkout_pix)
       ▼
┌─────────────────────────────────────────────────────────────────┐
│ Microsserviço da Aplicação + Scenario Mock SDK                  │
│                                                                 │
│  • Filtro Inbound captura x-mock-scenario-id e request inicial  │
│  • Fluxo de negócio chama API de Pagamentos e API de Antifraude │
│  • Interceptor Outbound consulta POST /resolve no Mock Engine   │
│    ├─ Match encontrado  ──► Retorna Mock (201 Created PIX)      │
│    └─ Sem match (Miss)  ──► Segue chamada HTTP Real             │
│  • Ao finalizar, envia telemetria completa para /executions     │
└─────────────────────────────────────────────────────────────────┘
       │                                          │
       ▼ 2. POST /resolve                         ▼ 3. POST /api/studio/executions
┌──────────────────────────────┐         ┌────────────────────────────────┐
│ Go Mock Engine (:8080)       │         │ Web Studio & Control Plane     │
│ • Specificity & Priority     │         │ • Catálogo de APIs e Projetos  │
│ • JSONPath Body Matching     │         │ • Gestão de Cenários e Mocks   │
│ • Dynamic Interpolation      │         │ • Histórico de Execuções       │
└──────────────────────────────┘         └────────────────────────────────┘
```

---

## Como Executar Rapidamente

### 1. Iniciar o Web Studio App (Frontend + Backend Control Plane)

```bash
# Instalar dependências
npm install

# Iniciar em modo desenvolvimento na porta 3000
npm run dev
```
Acesse `http://localhost:3000`.

### 2. Executar a API Go via Docker

```bash
cd api

# Subir apenas a API Go
docker build -t scenario-mock-api:latest .
docker run -p 8080:8080 scenario-mock-api:latest

# Ou subir a stack completa (API Go + DynamoDB Local + Redis)
docker compose up --build
```

### 3. Executar os Testes Automatizados

```bash
# Testes do SDK Node.js e projeto de exemplo (node-checkout-api)
npm test

# Testes unitários e E2E da API Go (requer Go 1.22+ ou via Docker build)
cd api && go test -v ./...
```

---

## Documentação por Módulo

- **[Web Studio App (`/tool/README.md`)](./tool/README.md)**: Interface visual, Projetos & Catálogo de APIs, Busca Global (`Ctrl+K`), Histórico de Execuções, variáveis de ambiente e coleções do MongoDB.
- **[Go Mock Engine API (`/api/README.md`)](./api/README.md)**: Endpoints REST, algoritmo de pontuação de especificidade, interpolação dinâmica e Docker.
- **[SDKs de Integração (`/sdks/README.md`)](./sdks/README.md)**: Como instrumentar microsserviços em Node.js, Go, Kotlin e Java.
  - [SDK Node.js / Restify / Express](./sdks/node-restify/README.md)
  - [SDK Go `net/http`](./sdks/go-http/README.md)
  - [SDK Kotlin / Spring Boot](./sdks/kotlin-spring/README.md)
  - [SDK Java / Spring Boot](./sdks/java-spring/README.md)
