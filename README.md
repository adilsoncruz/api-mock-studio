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
- Node.js 20+ e npm
- Go 1.22+
- MongoDB rodando localmente na porta padrão (`localhost:27017`):
  ```bash
  # Iniciar MongoDB via Docker (se não tiver instalado localmente)
  docker run -d -p 27017:27017 --name mongo-mock-studio mongo:7
  ```

### 2. Iniciar o Web Studio (Control Plane)
```bash
# Instalar dependências
npm install

# Iniciar Control Plane na porta 3001
PORT=3001 npm run dev
```
Acesse a interface em **http://localhost:3001**.

### 3. Iniciar o Mock Proxy

#### Modo A: Standalone (Daemon Central)
Em outro terminal:
```bash
cd proxy
go build -o bin/mock-proxy ./cmd/mock-proxy
./bin/mock-proxy -config configs/config.yaml
```
O proxy iniciará:
- **Egress Forward Proxy:** `http://localhost:8085` (utilizado por `HTTP_PROXY`)
- **Ingress Reverse Proxy:** `http://localhost:8090`

#### Modo B: Modo Wrapper (`mock-proxy wrap` — Encapsulamento de API)
Encapsula qualquer aplicação em qualquer linguagem sem alterar código ou Access Groups:
```bash
# Executa lendo automaticamente o arquivo mock-proxy.yml do diretório:
mock-proxy wrap -- node server.js
```
Também suporta parâmetros explícitos na CLI:
```bash
mock-proxy wrap --port 8080 --app-port 8081 -- node server.js
```

##### Arquivo `mock-proxy.yml` (Configuração Local por Serviço):
```yaml
mock:
  enabled: true                    # Em produção: altere para false para bypass nativo
  studioUrl: "http://localhost:3001"
  projectId: "proj_demo"
  ingress:
    publicPort: 8080               # Porta pública chamada pelos clientes externos
    appPort: 8081                  # Porta interna da aplicação
  egress:
    port: 8085                     # Interceptação de saída via HTTP_PROXY
```
> **Bypass em Produção:** Se `mock.enabled: false` (ou `MOCK_ENABLED=false`), o proxy desativa o Ingress/Egress e executa a aplicação 100% nativa sem qualquer interceptação. Zero alteração no Kubernetes de produção!

#### Modo C: Configuração no Dockerfile da sua Aplicação

Para empacotar o `mock-proxy` diretamente no container da sua aplicação (preservando o Access Group corporativo e sem alterar código), basta adicionar o binário e encapsular o `ENTRYPOINT`:

```dockerfile
# 1. Imagem base habitual da sua aplicação
FROM node:20-alpine # ou openjdk:17, python:3.11-slim, golang:1.22, etc.

WORKDIR /app

# 2. Cópia dos arquivos da sua aplicação (inalterado)
COPY package*.json ./
RUN npm install --production
COPY . .

# 3. Copia o binário estático oficial do Mock Proxy (Multi-stage build)
COPY --from=ghcr.io/scenario-mock/mock-proxy:latest /app/mock-proxy /usr/local/bin/mock-proxy

# 4. Copia o arquivo mock-proxy.yml da aplicação
COPY mock-proxy.yml ./

# 5. Expõe a porta pública oficial do seu microsserviço (a mesma liberada no Access Group / K8s)
EXPOSE 8080

# 6. O wrapper encapsula o comando original:
#    - Se mock.enabled: true  -> Intercepta entrada (:8080) e injeta HTTP_PROXY (:8085)
#    - Se mock.enabled: false -> Executa a aplicação direta na porta :8080 (Bypass para Prod)
ENTRYPOINT ["mock-proxy", "wrap", "--"]
CMD ["node", "server.js"] # ou ["java", "-jar", "app.jar"], ["uvicorn", "main:app"], etc.
```

##### Exemplos Prontos no Repositório:
- [Node.js Express Dockerfile](file:///Users/adilsoncruz/projects/api-mock-studio/examples/mock-proxy-demos/node-express/Dockerfile)
- [Python FastAPI Dockerfile](file:///Users/adilsoncruz/projects/api-mock-studio/examples/mock-proxy-demos/python-fastapi/Dockerfile)
- [Java Spring Boot Dockerfile](file:///Users/adilsoncruz/projects/api-mock-studio/examples/mock-proxy-demos/java-spring/Dockerfile)
- [Go HTTP Dockerfile](file:///Users/adilsoncruz/projects/api-mock-studio/examples/mock-proxy-demos/go-http/Dockerfile)

### 4. Executar a Demonstração Multi-Hop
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
