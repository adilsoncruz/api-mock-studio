# Scenario Mocking Platform

Plataforma corporativa de **Mocking Orientado a Cenários (Scenario-Driven API Mocking)** para testes integrados, homologação determinística e simulação de dependências distribuídas em arquiteturas de microsserviços.

---

## Visão Geral & Arquitetura Zero-SDK

A plataforma adota uma abordagem **Zero-SDK via Mock Proxy**: nenhuma biblioteca proprietária precisa ser instalada ou compilada nos seus microsserviços. Qualquer linguagem ou framework (Node.js, Go, Python, Java, C#, PHP, etc.) integra-se imediatamente através do protocolo padrão de proxy HTTP (`HTTP_PROXY`).

```text
[Cliente / Teste E2E]
       │
       │ 1. POST /checkout (Headers: X-Scenario-Id: cenario_compra, X-Trace-Id: trace-123)
       ▼
┌────────────────────────────────────────────────────────────────────────┐
│ Microsserviço de Checkout (Qualquer Linguagem / Runtime)               │
│ Configurado com: HTTP_PROXY=http://localhost:8085                     │
│                                                                        │
│ • Chamada 1: GET http://localhost:8083/v1/estoque/PROD_1 (Sem Mock)    │
│ • Chamada 2: POST http://localhost:8084/v1/antifraude (Com Mock)       │
│ • Chamada 3: POST http://localhost:8082/v1/pagamentos (API Real)       │
└────────────────────────────────────────────────────────────────────────┘
       │
       ▼ (Roteado via HTTP_PROXY)
┌────────────────────────────────────────────────────────────────────────┐
│ Mock Proxy em Go (:8085 Egress / :8090 Ingress)                        │
│                                                                        │
│ • Extrai ou gera X-Trace-Id automaticamente                            │
│ • Motor em memória sincronizado com Control Plane (/api/proxy/mocks)   │
│ • Chamada com Mock ──► Retorna Mock imediatamente (MOCKED)             │
│ • Chamada sem Mock ──► Encaminha ao destino real (REAL_CALL)           │
│ • Telemetria assíncrona ──► Envia rastreamento para o MongoDB          │
└────────────────────────────────────────────────────────────────────────┘
       │                                          │
       ▼ (Encaminhamento Real)                    ▼ (Telemetria Assíncrona)
┌──────────────────────────────┐         ┌────────────────────────────────┐
│ Serviços Reais de Destino    │         │ Web Studio & Control Plane     │
│ • Estoque (:8083)            │         │ • Dashboard & Catálogo de APIs │
│ • Gateway de Pagamento(:8082)│         │ • Gestão de Cenários e Mocks   │
│   ↳ Sub-req Adquirente(:8086)│         │ • Histórico com Tracing e Host │
└──────────────────────────────┘         └────────────────────────────────┘
```

---

## Principais Recursos

1. **Zero-SDK (Transparência Total):**
   - Suporte a qualquer stack através de variáveis de ambiente (`HTTP_PROXY=http://localhost:8085`).
   - Modo **Egress (Forward Proxy na porta :8085)** e modo **Ingress (Reverse Proxy na porta :8090)**.

2. **Rastreabilidade Ponta a Ponta com Isolamento de Concorrência (`X-Trace-Id`):**
   - Header de correlação padronizado `X-Trace-Id` com auto-geração caso o chamador não forneça.
   - Preservação do contexto de trace em chamadas multi-hop e sub-requests downstream (ex: Gateway chamando Adquirente).

3. **Histórico Agrupado por Fluxos de Trace:**
   - Visualização por **Fluxos de Trace** ou **Lista Plana**.
   - Cards compactados por padrão exibindo apenas a requisição de origem, com expansão sob demanda para auditoria completa.
   - Painel lateral de detalhes com abertura sob demanda e paginação real por página (5, 10, 20, 50 itens).
   - Exibição do **Host Real de Destino** nas chamadas que seguiram para serviços reais (ex: `[localhost:8083]`, `[localhost:8082]`).

4. **Sincronização em Tempo Real:**
   - O Mock Proxy mantém cache local em memória e consulta periodicamente `/api/proxy/mocks` no Control Plane para refletir alterações instantaneamente sem reiniciar os serviços.

---

## Estrutura do Repositório

```text
├── README.md                           # Documentação geral da plataforma
├── package.json                        # Scripts unificados de build e execução
├── proxy/                              # Mock Proxy de Alta Performance em Go (Zero-SDK)
│   ├── cmd/mock-proxy/                 # Entrypoint do proxy
│   ├── configs/config.yaml             # Configurações de portas (:8085 / :8090) e sync
│   └── internal/
│       ├── context/                    # Resolução de cenário e injeção de X-Trace-Id
│       ├── engine/                     # Motor de matching e cache de mocks em memória
│       ├── recorder/                   # Fila assíncrona de telemetria para o Control Plane
│       └── server/                     # Handlers Egress (Forward HTTP/CONNECT) e Ingress
├── tool/                               # Web Studio & Control Plane (React 19 + Express + MongoDB)
│   ├── server.ts                       # Servidor Express + Vite SSR/Dev
│   ├── studioApi.ts                    # Endpoints REST (Projetos, Mocks, Cenários, Histórico)
│   ├── db.ts                           # Conexão e coleções MongoDB
│   └── src/                            # Interface visual (Dashboard, Cenários, Mocks, Histórico)
├── api/                                # Motor de Resolução Standalone em Go (Legacy/Direct)
│   ├── cmd/server/                     # Servidor HTTP do motor de regras
│   └── internal/                       # Algoritmos de especificidade e matching
└── examples/                           # Projetos de demonstração e validação ponta a ponta
    ├── multi-hop-scenario-demo/        # Demonstração completa multi-hop em Go (Checkout, Estoque, Antifraude, Pagamento)
    └── mock-proxy-demos/
        ├── node-express/               # Consumidor Node.js Express via HTTP_PROXY
        └── python-fastapi/             # Consumidor Python FastAPI via HTTP_PROXY
```

---

## Como Executar Rapidamente

### 1. Pré-requisitos
- Go 1.22+
- (Opcional) Node.js 20+ e npm (apenas se for alterar o frontend React em `tool/`)
- (Opcional) MongoDB (`localhost:27017`) — caso não use banco externo, defina `STORAGE_TYPE=memory` para rodar 100% isolado em memória.

### 2. Studio API (Control Plane — Serviço Independente)

> **Dois Recursos Separados:**
> 1. **Studio API (Control Plane):** Serviço REST centralizado que sobe no seu **próprio container isolado**, gerenciando cenários, mocks, histórico e interface visual. Fica totalmente fora do proxy e fora das aplicações.
> 2. **Mock Proxy (Data Plane):** Proxy leve que roda dentro do container da sua aplicação interceptando tráfego e consumindo a Studio API via HTTP (`studioUrl`).

#### Como Subir o Container da Studio API

Utilize o [Dockerfile](file:///Users/adilsoncruz/projects/api-mock-studio/Dockerfile) na raiz do projeto para criar o container da API do Studio:

```bash
# 1. Build da imagem isolada do Studio (compila frontend React e backend Go)
docker build -t api-mock-studio:latest .

# 2. Executar o container como serviço independente:
docker run -d --name studio-api \
  -p 3001:3001 \
  -e STORAGE_TYPE=mongodb \
  -e MONGODB_URI=mongodb://meu-mongo:27017 \
  api-mock-studio:latest

# Ou em modo 100% memória (zero infraestrutura externa de banco):
docker run -d --name studio-api -p 3001:3001 -e STORAGE_TYPE=memory api-mock-studio:latest
```
Acesse a interface em **http://localhost:3001** e a API REST em **http://localhost:3001/api/...**.

#### Execução Local Direta (Dev)
```bash
PORT=3001 go run ./api/cmd/server
```

#### Como o Usuário / Administrador Configura a Studio API

Configure via arquivo `studio.yml` ou variáveis de ambiente. Defina apenas os parâmetros do banco que a sua empresa utiliza (um ou outro):

```yaml
# Escolha apenas UM tipo de banco:

# 1. Se a empresa usa Gateway HTTP / NoSQL Corporativo (Repassa Auth da VPN/SSO sem salvar token):
studio:
  port: "8080"
  storage:
    type: "http"
    baseUrl: "https://nosql-gateway.internal.empresa.com/v1"
    forwardHeaders:
      - "Authorization"
      - "X-User-Token"
      - "Cookie"

# 2. OU se for In-Memory (Zero dependências externas):
# studio:
#   port: "8080"
#   storage:
#     type: "memory"

# 3. OU se a empresa usa MongoDB:
# studio:
#   port: "8080"
#   storage:
#     type: "mongodb"
#     uri: "mongodb://cluster.internal:27017"
#     database: "scenario_mock_platform"

# 4. OU se a empresa usa DynamoDB / NoSQL na nuvem:
# studio:
#   port: "8080"
#   storage:
#     type: "dynamodb"
#     table: "scenario_mock_platform"
```

| Variável de Ambiente | Campo no `studio.yml` | Uso | Descrição |
| :--- | :--- | :--- | :--- |
| `PORT` | `studio.port` | Comum | Porta HTTP (default: `3000`) |
| `STORAGE_TYPE` | `studio.storage.type` | Comum | `http`, `memory`, `mongodb` ou `dynamodb` |
| `STORAGE_HTTP_URL` | `studio.storage.baseUrl` | Se HTTP | URL do gateway NoSQL corporativo |
| `FORWARD_HEADERS` | `studio.storage.forwardHeaders` | Se HTTP | Headers repassados do usuário (ex: `Authorization,Cookie`) |
| `MONGODB_URI` | `studio.storage.uri` | Se MongoDB | URI de conexão do cluster |
| `MONGODB_DB_NAME` | `studio.storage.database` | Se MongoDB | Nome da base de dados |
| `DYNAMODB_TABLE` | `studio.storage.table` | Se DynamoDB | Nome da tabela Single-Table |
| `STATIC_DIR` | `studio.staticDir` | Opcional | Pasta dos assets React (default: `./dist`) |

### 3. Como Configurar o Mock Proxy na sua Aplicação (Padrão Oficial)

O Mock Proxy é adicionado diretamente ao container da sua aplicação via **Port-Shift Ingress Wrapper**.
Isso elimina qualquer alteração no código da aplicação e **preserva 100% dos Access Groups corporativos** (ex: AWS Security Groups, GCP VPC Service Controls, Istio mTLS).

#### Configuração no Dockerfile

Adicione apenas duas linhas ao Dockerfile existente de qualquer microsserviço:

```dockerfile
# 1. Imagem base habitual da sua aplicação
FROM node:20-alpine # ou openjdk:17, python:3.11-slim, golang:1.22, etc.

WORKDIR /app

# 2. Cópia habitual do código e dependências
COPY package*.json ./
RUN npm install --production
COPY . .

# 3. Copia o binário estático do Mock Proxy para o container
# Opção A: Copiar binário Linux baixado diretamente na raiz do projeto (Recomendado para CI restrito)
COPY mock-proxy /usr/local/bin/mock-proxy

# Opção B: Multi-stage build a partir da imagem pública (se houver acesso externo)
# COPY --from=ghcr.io/scenario-mock/mock-proxy:latest /app/mock-proxy /usr/local/bin/mock-proxy

# 4. Copia o arquivo mock-proxy.yml da aplicação
COPY mock-proxy.yml ./

# 5. Expõe a porta pública original do seu microsserviço (a mesma liberada no Access Group / K8s)
EXPOSE 8080

# 6. O wrapper encapsula a inicialização:
#    - Se mock.enabled: true  -> Intercepta entrada (:8080) e injeta HTTP_PROXY (:8085)
#    - Se mock.enabled: false -> Executa a aplicação direta na porta :8080 (Bypass para Produção)
ENTRYPOINT ["mock-proxy", "wrap", "--"]
CMD ["node", "server.js"] # ou ["java", "-jar", "app.jar"], ["uvicorn", "main:app"], etc.
```

#### Arquivo `mock-proxy.yml` (no repositório da aplicação):
```yaml
mock:
  enabled: true                    # Em produção: altere para false para bypass nativo
  studioUrl: "http://mock-studio.empresa.interno:3001" # DNS ou IP onde o Studio Central roda
  projectId: "proj_demo"
  ingress:
    publicPort: 8080               # Porta pública chamada pelos clientes externos
    appPort: 8081                  # Porta interna onde a aplicação roda (via variável PORT)
  egress:
    port: 8085                     # Interceptação de saída via HTTP_PROXY
```

> [!IMPORTANT]
> **Requisitos para o time evitar bloqueios na aplicação:**
> 1. **Porta dinâmica da aplicação:** A aplicação deve ler a porta da variável de ambiente `PORT` (ex: `process.env.PORT || 8080` no Node, `server.port=${PORT:8080}` no Spring Boot). Isso permite que o wrapper realize o *Port-Shift* sem conflito de porta (`EADDRINUSE`).
> 2. **DNS do Studio:** Como o Studio roda como serviço separado, configure a URL real dele em `studioUrl` (ex: `http://10.0.1.50:3001` ou DNS interno).
> 3. **Suporte HTTPS Transparente:** O wrapper injeta automaticamente as variáveis de autoridade certificadora (`NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`, `REQUESTS_CA_BUNDLE` e `JAVA_TOOL_OPTIONS`) para que chamadas `https://` para serviços mockados confiem no certificado local sem erros de TLS.

> **Bypass Automático em Produção:** Se `mock.enabled: false` (ou variável de ambiente `MOCK_ENABLED=false`), o wrapper desativa completamente o proxy e executa a aplicação direta na porta `:8080`. **Zero overhead e zero alteração nos manifestos Kubernetes entre Homologação e Produção.**

##### Exemplos Prontos por Stack:
- [Node.js Express Dockerfile](file:///Users/adilsoncruz/projects/api-mock-studio/examples/mock-proxy-demos/node-express/Dockerfile)
- [Python FastAPI Dockerfile](file:///Users/adilsoncruz/projects/api-mock-studio/examples/mock-proxy-demos/python-fastapi/Dockerfile)
- [Java Spring Boot Dockerfile](file:///Users/adilsoncruz/projects/api-mock-studio/examples/mock-proxy-demos/java-spring/Dockerfile)
- [Go HTTP Dockerfile](file:///Users/adilsoncruz/projects/api-mock-studio/examples/mock-proxy-demos/go-http/Dockerfile)

*(Opcional / Teste Local sem Docker: você também pode rodar o binário diretamente via CLI com `mock-proxy wrap -- node server.js`)*

### 4. Schema de Cenário e Mocks Esperado pelo Proxy

O `mock-proxy` consulta periodicamente o endpoint `GET /api/proxy/mocks` da Studio API (definido em `mock.studioUrl`) para manter seu cache local em memória atualizado.

#### 1. Headers de Entrada da Requisição (Invocação pelo Cliente/Teste)

| Header | Obrigatório? | Descrição |
| :--- | :--- | :--- |
| `X-Scenario-Id` | **Sim** (para mock) | Identificador do cenário ativo (ex: `cenario_pix`, `checkout_falha`). Se ausente, o proxy opera em modo passthrough (chamada real). |
| `X-Trace-Id` | Não (auto-gerado) | Identificador de correlação ponta a ponta. Se não enviado, o proxy gera automaticamente e propaga para downstream. |

#### 2. Schema JSON de Mocks Sincronizado pelo Proxy (`GET /api/proxy/mocks`)

```json
{
  "version": 1731243950000,
  "mocks": [
    {
      "id": "mck_pix_aprovado_01",
      "scenarioId": "cenario_pix",
      "projectId": "proj_demo",
      "method": "POST",
      "endpoint": "/v1/payments/authorize",
      "status": "Ativo",
      "priority": 10,
      "response": {
        "status": 200,
        "headers": {
          "Content-Type": "application/json"
        },
        "body": "{\"status\":\"APPROVED\",\"transactionId\":\"tx_99812\"}",
        "delayMs": 45
      }
    }
  ]
}
```

#### 3. Regras de Matching do Proxy

Ao interceptar uma chamada (Ingress ou Egress), o proxy avalia os critérios nesta ordem:
1. **Status:** `status == "Ativo"` ou `"ACTIVE"` (mocks pausados são ignorados).
2. **Expiração:** `expiresAt` nulo ou data futura (ignora mocks com TTL expirado).
3. **Cenário:** `scenarioId` idêntico ao valor do header `X-Scenario-Id`.
4. **Método HTTP:** `method` idêntico (ex: `POST`, `GET`).
5. **Endpoint:** `endpoint` correspondente ao path da URL (ex: `/v1/payments/authorize`).

- **Se MATCH:** Retorna a resposta mockada imediatamente com:
  - Header `X-Mock-Proxy-Resolved: <mock_id>`
  - Header `X-Scenario-Id: <scenario_id>`
  - Delay configurado (`delayMs`)
  - Envia evento de telemetria assíncrona (`POST /api/telemetry`) para o histórico do Studio.
- **Se NÃO MATCH (ou sem header `X-Scenario-Id`):** Encaminha a requisição intacta para o destino real (`REAL_CALL`), propagando os headers `X-Scenario-Id` e `X-Trace-Id`.

### 5. Executar a Demonstração Multi-Hop
Em um terceiro terminal:
```bash
go run examples/multi-hop-scenario-demo/main.go
```
Serviços iniciados:
- **Checkout Orchestrator:** `:3000`
- **Estoque (API Real):** `:8083`
- **Gateway de Pagamento (API Real que repassa cenário):** `:8082`

---

## Testando o Fluxo de Ponta a Ponta

Execute requisições de checkout passando o cenário e traces personalizados:

```bash
# Execução 1 com Trace Id explícito
curl -X POST http://localhost:3000/checkout \
  -H "Content-Type: application/json" \
  -H "X-Scenario-Id: cenario_compra_completa" \
  -H "X-Trace-Id: trace-checkout-001" \
  -d '{"orderId":"101","amount":2500,"customer":"Maria"}'

# Execução 2 simultânea / concorrente
curl -X POST http://localhost:3000/checkout \
  -H "Content-Type: application/json" \
  -H "X-Scenario-Id: cenario_compra_completa" \
  -H "X-Trace-Id: trace-checkout-002" \
  -d '{"orderId":"102","amount":4200,"customer":"João"}'

# Teste sem header (o proxy gera o trace automaticamente)
curl -i -X POST http://localhost:8085/v1/antifraude/analisar \
  -H "Host: localhost:8084" \
  -H "Content-Type: application/json" \
  -H "X-Scenario-Id: cenario_compra_completa" \
  -d '{"cpf":"123.456.789-00"}'
```

### Conferindo na Interface Web:
Abra **http://localhost:3001/history**:
- Cada execução aparece como um card de fluxo independente agrupado pelo seu `X-Trace-Id`.
- As chamadas reais exibem o host de destino (`[localhost:8083]`, `[localhost:8082]`).
- A sub-request da Adquirente (`POST /v1/adquirente/autorizar`) aparece vinculada hierarquicamente ao Gateway de Pagamento.
- Clique em **Ver todas (4)** para expandir o fluxo e em **Detalhes →** para inspecionar headers, bodies e matching.

---

## Licença

MIT License.
