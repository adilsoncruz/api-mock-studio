# Mock Proxy (Zero-SDK Transparent Proxy)

Proxy de alta performance em Go para **intercepção e simulação de APIs orientada a cenários (`X-Scenario-Id`) ou por rota padrão**.

Desenvolvido para squads simularem integrações externas e dependências distribuídas **sem instalar SDKs, sem banco de dados (MongoDB/DynamoDB) e sem depender de aprovações de infraestrutura**.

---

## 🎯 Por que esta versão?

* **Zero SDK:** Nenhuma dependência ou biblioteca proprietária instalada no seu código (Node.js, Java, Python, Go, C#, PHP).
* **Zero Banco de Dados:** Não precisa de MongoDB nem DynamoDB. O proxy mantém cache atômico em memória.
* **100% Local ou AWS SSM:** Mocks gerenciados via arquivo local no repositório (`mocks.json`) ou via AWS SSM Parameter Store em homologação.
* **Transparência de Rede:** Intercepta a porta pública oficial (**Ingress na `:8080` / `:443`**) e redireciona saídas (**Egress via `HTTP_PROXY=:8085`**).
* **Bypass de Produção:** Com `MOCK_ENABLED=false`, o proxy não sobe e a aplicação assume a porta pública diretamente sem overhead.

---

## 🏛️ Visão Arquitetural: Sidecar Proxy vs API Gateway Centralizado

### O Cenário Ideal vs Realidade Operacional

Em uma arquitetura corporativa madura, a solução **mais elegante e nativa para Ingress** seria gerenciar mocks diretamente na borda (Edge / Ingress), utilizando um **API Gateway** (ex.: Kong, Traefik, AWS API Gateway, Envoy/Istio Service Mesh) integrado a uma plataforma central de gerenciamento de mocks (**Mock Studio**).

```
[ Cenário Ideal: Borda / API Gateway ]
Cliente ──> API Gateway (Plugin de Mock + Header Inspection) ──> Microsserviço
                 │
                 ├── [Tem Mock / Header X-Scenario-Id] ──> Responde direto da borda
                 └── [Sem Mock] ──> Encaminha para o Container real
```

### Por que o Mock Proxy (Sidecar / Wrapper) existe?

Embora o mock em API Gateway seja elegante para chamadas de entrada, ele esbarra em limitações críticas no dia a dia das squads:

| Dimensão | Solução em API Gateway / Service Mesh | Solução Mock Proxy (Standalone Wrapper) |
| :--- | :--- | :--- |
| **Escopo de Interceptação** | **Apenas Ingress** (requisições de entrada). Não intercepta chamadas de saída (Egress) para APIs de terceiros. | **Ingress + Egress**: intercepta tanto a entrada quanto chamadas de saída HTTP/HTTPS para gateways externos. |
| **Autonomia da Squad** | Depende de times de Cloud/Infra para aprovar plugins, pipelines de Gateway ou Service Mesh. | **Autonomia total**: a squad roda no container ou terminal local sem pedir permissão de infra. |
| **Desenvolvimento Local** | Difícil de reproduzir fielmente no `localhost` de cada desenvolvedor. | Roda idêntico no terminal local (`mock-proxy wrap`) e no container Docker. |
| **Custo e Complexidade** | Overhead de manter gateways corporativos em múltiplos ambientes de dev/staging. | **Zero infra extra**: binário leve em Go, zero banco de dados, configuração via arquivo ou AWS SSM. |

> **Conclusão:** O Mock Proxy standalone atua como um acelerador tático para squads simularem dependências externas e testes orientados a cenários ponta a ponta (Ingress + Egress). Em longo prazo, para cenários puramente de entrada (Ingress), a evolução natural é plugar o gerenciamento de mocks do Mock Studio diretamente em plugins de API Gateway corporativos.

---

## 🏗️ Como Funciona a Arquitetura

O proxy roda encapsulando a sua aplicação no mesmo processo ou container através do **Port-Shift Ingress Wrapper**:

![Mock Proxy Architecture](docs/architecture-diagram.png)

1. **Ingress Proxy (`:8080` / `:443`):** Recebe as requisições públicas de entrada. Se a rota de entrada for mockada, responde direto; se não, encaminha para a porta interna `:8081`.
2. **Aplicação (:8081):** Seu código roda sem nenhuma alteração, recebendo automaticamente a variável `HTTP_PROXY=http://127.0.0.1:8085`.
3. **Egress Proxy (:8085):** Intercepta todas as chamadas HTTP/HTTPS que a sua aplicação faz para APIs externas ou dependências internas.

---

## 🔄 Fluxo de Interceptação de Integrações

Quando a sua aplicação chama uma API externa (ex.: Gateway de Pagamento, Antifraude, Consulta de CEP), o Egress intercepta a saída e resolve o mock:

![Fluxo de Interceptação de Integrações](docs/internal-integrations-mock.png)

* **Com Cenário (`X-Scenario-Id`):** Se a requisição trouxer o header de cenário (ex.: `cenario_compra`), o Egress entrega o mock específico cadastrado para aquele cenário.
* **Sem Cenário (Mock de Integração Direta):** Requisições sem header de cenário são mockadas automaticamente quando a rota coincide e o mock não exige cenário específico (ou define `scenarioId: "*"` / `""`).
* **Filtro de Segurança (`allowedHosts`):** É possível configurar `allowedHosts` (via YAML, `--allowed-hosts` ou `MOCK_ALLOWED_HOSTS`). Quando configurado, **somente os hosts autorizados são interceptados para mock**; qualquer outra chamada de saída passa direto para o endpoint real.
* **Sem Mock Cadastrado:** Se a rota chamada não tiver mock correspondente, a requisição segue normalmente para a API real externa.

---

## 🎭 Como Funcionam os Cenários (`X-Scenario-Id`)

O conceito central de **Scenario-Driven Mocking** permite que a squad teste múltiplos fluxos (sucesso, saldo insuficiente, timeout, erro 500) **para a mesma rota**, sem alterar código nem banco de dados.

### 1. Como Funciona a Propagação

1. O cliente (Postman, teste automatizado, front-end ou outro microsserviço) envia o header HTTP:
   ```http
   X-Scenario-Id: saldo_insuficiente
   ```
2. O **Ingress Proxy** recebe a requisição, armazena o cenário e injeta o header no upstream.
3. Se a aplicação fizer chamadas externas (Egress), o proxy associa as requisições ao cenário ativo e entrega a resposta cadastrada correspondente.

```
Postman / Testes
     │
     │  Header: X-Scenario-Id: saldo_insuficiente
     ▼
┌──────────────────────────────────────────────┐
│  Ingress Proxy (:8080)                       │
└──────────────────────┬───────────────────────┘
                       │
                       ▼
┌──────────────────────────────────────────────┐
│  Sua Aplicação (:8081)                       │
│  (Chama POST https://api.pagamentos.com/pay) │
└──────────────────────┬───────────────────────┘
                       │
                       ▼
┌──────────────────────────────────────────────┐
│  Egress Proxy (:8085)                        │
│  Entrega mock do cenário saldo_insuficiente  │
└──────────────────────────────────────────────┘
```

---

### 2. Exemplo Prático: Múltiplos Cenários para o Mesmo Endpoint

Veja como cadastrar cenários diferentes para o mesmo endpoint (`POST /v1/pagamentos`):

```json
[
  {
    "id": "mock-pagamento-sucesso",
    "name": "Pagamento Aprovado",
    "scenarioId": "pagamento_aprovado",
    "method": "POST",
    "endpoint": "/v1/pagamentos",
    "targetHost": "api.pagamentos.com",
    "status": "ACTIVE",
    "response": {
      "status": 200,
      "headers": { "Content-Type": "application/json" },
      "body": "{\"status\":\"SUCESSO\",\"codigoAutorizacao\":\"AUTH_9876\"}"
    }
  },
  {
    "id": "mock-pagamento-saldo-insuficiente",
    "name": "Pagamento Recusado por Saldo",
    "scenarioId": "saldo_insuficiente",
    "method": "POST",
    "endpoint": "/v1/pagamentos",
    "targetHost": "api.pagamentos.com",
    "status": "ACTIVE",
    "response": {
      "status": 422,
      "headers": { "Content-Type": "application/json" },
      "body": "{\"codigo\":\"SALDO_INSUFICIENTE\",\"mensagem\":\"Saldo indisponível na conta de origem\"}"
    }
  },
  {
    "id": "mock-pagamento-timeout",
    "name": "Gateway Indisponível / Erro 504",
    "scenarioId": "gateway_timeout",
    "method": "POST",
    "endpoint": "/v1/pagamentos",
    "targetHost": "api.pagamentos.com",
    "status": "ACTIVE",
    "response": {
      "status": 504,
      "headers": { "Content-Type": "application/json" },
      "body": "{\"error\":\"Gateway Timeout ao processar adquirente\"}",
      "delayMs": 2000
    }
  },
  {
    "id": "mock-pagamento-default",
    "name": "Pagamento Mock Padrão (Sem Header de Cenário)",
    "scenarioId": "",
    "method": "POST",
    "endpoint": "/v1/pagamentos",
    "targetHost": "api.pagamentos.com",
    "status": "ACTIVE",
    "response": {
      "status": 200,
      "headers": { "Content-Type": "application/json" },
      "body": "{\"status\":\"SUCESSO\",\"modo\":\"MOCK_PADRAO_OFFLINE\"}"
    }
  }
]
```

### 3. Como Disparar Cada Cenário no Postman / Curl

* **Testar fluxo feliz:**
  ```bash
  curl -X POST http://localhost:8080/checkout \
    -H "X-Scenario-Id: pagamento_aprovado" \
    -H "Content-Type: application/json" \
    -d '{"valor": 150.00}'
  ```

* **Testar erro de negócio (Saldo Insuficiente):**
  ```bash
  curl -X POST http://localhost:8080/checkout \
    -H "X-Scenario-Id: saldo_insuficiente" \
    -H "Content-Type: application/json" \
    -d '{"valor": 150.00}'
  ```

* **Testar resiliência / retry da aplicação (Gateway Timeout com delay de 2s):**
  ```bash
  curl -X POST http://localhost:8080/checkout \
    -H "X-Scenario-Id: gateway_timeout" \
    -H "Content-Type: application/json" \
    -d '{"valor": 150.00}'
  ```

* **Executar sem header:**
  ```bash
  curl -X POST http://localhost:8080/checkout \
    -H "Content-Type: application/json" \
    -d '{"valor": 150.00}'
  # Responde o mock padrão ("scenarioId": "")
  ```

---

## 📦 Como Usar na Squad

### 1. No Desenvolvimento Local (Arquivo `mocks.json`)

Crie o arquivo de mocks na raiz do seu projeto:

```json
[
  {
    "id": "mock-pagamento-autorizado",
    "name": "Autorização de Pagamento",
    "scenarioId": "padrao",
    "method": "POST",
    "endpoint": "/pagamentos/autorizar",
    "status": "ACTIVE",
    "response": {
      "status": 201,
      "headers": {
        "Content-Type": "application/json"
      },
      "body": "{\"status\":\"APROVADO\",\"transacaoId\":\"tx_999\"}",
      "delayMs": 10
    }
  }
]
```

Suba sua aplicação envelopada pelo proxy no terminal:

```bash
# Node.js
mock-proxy wrap -f mocks.json -- npm run dev

# Java / Spring Boot
mock-proxy wrap -f mocks.json -- java -jar target/app.jar

# Python
mock-proxy wrap -f mocks.json -- uvicorn main:app --port 8081

# Go
mock-proxy wrap -f mocks.json -- ./bin/meu-servico
```

---

### 2. No Dockerfile

Existem duas abordagens recomendadas para incluir o Mock Proxy no container da aplicação:

#### Opção A: Multi-Stage Build (Recomendado para builds Docker locais ou CI com controle)
```dockerfile
# 1. Copia o binário estático do Mock Proxy da imagem oficial ou do builder
COPY --from=ghcr.io/adilsoncruz/mock-proxy:latest /app/mock-proxy /usr/local/bin/mock-proxy
COPY mock-proxy.yml ./

EXPOSE 8080
ENTRYPOINT ["mock-proxy", "wrap", "--"]
CMD ["node", "server.js"] # ou ["java", "-jar", "app.jar"], ["uvicorn", "main:app"], etc.
```

#### Opção B: Instalação via Script com Trava de Branch (Segurança para CI Corporativo)
Quando os desenvolvedores **não controlam a linha de comando do `docker build` no CI corporativo**, a instalação é feita através do script oficial (`install.sh`).

O script detecta automaticamente a **arquitetura (x86_64 / ARM64)** e a **branch do Git**:
* Se for branch de **Produção, Release ou Hotfix** (`main`, `master`, `release/*`, `hotfix/*`): o instalador **apaga o `mocks.json` / `mocks.yaml`**, não baixa o binário e sai imediatamente com código 0. A imagem de release vai para produção 100% pura.
* Se for branch de **Homologação ou Feature** (`develop`, `feature/*`): o instalador baixa o binário oficial compatível com a arquitetura e mantém as regras de mock.

```dockerfile
FROM node:20-alpine # ou openjdk:17, python:3.11, golang:1.23

WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .

# Instalador oficial (One-liner seguro com trava de branch de produção)
RUN curl -fsSL https://raw.githubusercontent.com/adilsoncruz/api-mock-studio/feat/standalone-aws-mock-proxy/install.sh | sh

EXPOSE 8080
ENTRYPOINT ["/bin/sh", "-c", "if [ -f /usr/local/bin/mock-proxy ]; then exec mock-proxy wrap -f mocks.json -- node server.js; else exec node server.js; fi"]
```

---

### 3. Em Homologação / Staging (AWS SSM Parameter Store)

Em ambientes compartilhados, a squad pode alterar os mocks **sem precisar de novo commit, build ou deploy de imagem**:

1. Configure as variáveis no Deployment/Task:
   ```yaml
   env:
     - name: SSM_SERVICE
       value: "pagamentos"
     - name: AWS_REGION
       value: "us-east-1"
   ```
2. O proxy busca e sincroniza periodicamente os mocks em: `/apps/pagamentos/mocks`.
3. Para atualizar os mocks, basta atualizar o parâmetro via AWS CLI:
   ```bash
   aws ssm put-parameter \
     --name "/apps/pagamentos/mocks" \
     --type "String" \
     --value file://mocks.json \
     --overwrite
   ```
   * O proxy atualiza o cache em memória automaticamente em até 30 segundos.

#### 💡 Testando SSM Localmente com LocalStack
Para testar o fluxo de sincronização do AWS SSM em ambiente local sem custos ou credenciais AWS reais:

1. Inicie o container do LocalStack com serviço SSM:
   ```bash
   docker run -d --name localstack -p 4566:4566 -e SERVICES=ssm localstack/localstack
   ```
2. Crie o parâmetro de mock no LocalStack:
   ```bash
   aws --endpoint-url=http://localhost:4566 ssm put-parameter \
     --name "/apps/pagamentos/mocks" \
     --type "String" \
     --value file://mocks.json \
     --region us-east-1
   ```
3. Execute o `mock-proxy` apontando para o endpoint local:
   ```bash
   export AWS_ENDPOINT_URL=http://localhost:4566
   export AWS_REGION=us-east-1
   export AWS_ACCESS_KEY_ID=test
   export AWS_SECRET_ACCESS_KEY=test
   mock-proxy wrap --ssm-service pagamentos -- npm run dev
   ```

---

### 4. Em Produção (Bypass Automático)

Para desligar o proxy ao promover a imagem para produção:
```yaml
env:
  - name: MOCK_ENABLED
    value: "false"
```
* O proxy **não sobe** e a aplicação executa diretamente na porta pública (`:8080`). Zero consumo extra de CPU/memória.

---

## ⚙️ Variáveis de Ambiente e Flags

O comando `mock-proxy wrap` suporta tanto flags de linha de comando quanto variáveis de ambiente e arquivo de configuração YAML (`mock-proxy.yml`):

| Variável | Flag CLI (`wrap`) | Padrão | Descrição |
| :--- | :--- | :--- | :--- |
| `MOCK_ENABLED` | - | `true` | Ativa ou desativa o mock proxy (em `false`, modo bypass direto sem inicializar o proxy) |
| `PORT` | `-port` | `8080` | Porta pública HTTP do Ingress chamada pelos clientes |
| `TLS_PORT` | `-tls-port` | `443` | Porta pública HTTPS/TLS com certificado gerado automaticamente |
| `APP_PORT` | `-app-port` | `8081` | Porta interna onde a aplicação real escuta |
| `EGRESS_PORT` | `-egress-port` | `8085` | Porta local do Forward Proxy (`HTTP_PROXY`) para chamadas de saída |
| `MOCKS_FILE` | `-f` / `-mocks-file` | `""` | Caminho para arquivo local JSON ou YAML com as regras de mock |
| `MOCK_ALLOWED_HOSTS` | `-allowed-hosts` | `""` | Lista separada por vírgulas de hosts/wildcards autorizados para mock de saída (ex: `*.pagamentos.com,api.serasa.com`) |
| `MOCK_CONFIG` | `-config` | auto (`mock-proxy.yml`) | Caminho opcional para arquivo de configuração YAML |
| `STUDIO_URL` | `-studio-url` | `""` | URL do Studio Control Plane central (vazio se operando em modo standalone) |
| `STUDIO_PROJECT_ID`| `-project-id` | `proj_demo` | ID do projeto no Studio Control Plane |
| `SSM_SERVICE` | `-ssm-service` | `""` | Nome do serviço para buscar mocks no AWS SSM Parameter Store |
| `SSM_PREFIX` | `-ssm-prefix` | `/apps` | Prefixo no SSM (`<prefix>/<service>/mocks`) |
| `AWS_REGION` | `-ssm-region` | `us-east-1` | Região AWS para consulta no SSM |
| `AWS_ENDPOINT_URL` | - | `""` | Endpoint customizado da AWS (usado para testes com LocalStack/Moto) |

---

## 🧪 Estrutura de um Mock

Cada mock aceita propriedades básicas (método, rota e host) e regras condicionais avançadas via `matchingGroups`:

### 1. Mock Básico (Por Rota e Método)
```json
{
  "id": "mock-simples-01",
  "name": "Consulta CEP Básica",
  "scenarioId": "padrao",
  "method": "GET",
  "endpoint": "/v1/cep/01001000",
  "targetHost": "cep.interno",
  "status": "ACTIVE",
  "priority": 1,
  "response": {
    "status": 200,
    "headers": {
      "Content-Type": "application/json"
    },
    "body": "{\"bairro\": \"Sé\", \"cidade\": \"São Paulo\"}",
    "delayMs": 50
  }
}
```

---

### 2. Mock Condicional Avançado (`matchingGroups`)

Permite avaliar campos do **Body (JSONPath)**, **Headers** ou **Query Params** antes de decidir responder o mock:

```json
{
  "id": "mock-pagamento-alto-valor",
  "name": "Pagamento Alto Valor via PIX",
  "scenarioId": "cenario_pagamento",
  "method": "POST",
  "endpoint": "/pagamentos/autorizar",
  "status": "ACTIVE",
  "priority": 10,
  "matchingGroups": [
    {
      "logicalOperator": "AND",
      "conditions": [
        {
          "source": "BODY",
          "field": "valor",
          "operator": "GREATER_THAN",
          "expectedValue": "1000",
          "required": true
        },
        {
          "source": "BODY",
          "field": "formaPagamento",
          "operator": "EQUALS",
          "expectedValue": "PIX",
          "required": true
        }
      ]
    }
  ],
  "response": {
    "status": 201,
    "headers": { "Content-Type": "application/json" },
    "body": "{\"status\":\"APROVADO_ANALISE_MANUAL\",\"limitePix\":true}",
    "delayMs": 20
  }
}
```

---

### 3. Operadores Condicionais Suportados

| Operador | O que faz | Exemplo |
| :--- | :--- | :--- |
| `EQUALS` | Igualdade de valor (case-insensitive) | `formaPagamento == "PIX"` |
| `NOT_EQUALS` | Diferente de | `tipoCliente != "PF"` |
| `CONTAINS` | Contém substring | `email` contém `@empresa.com` |
| `REGEX` | Expressão Regular | `cpf` casa com `^\d{11}$` |
| `GREATER_THAN` | Maior que (comparação numérica) | `valor > 1000` |
| `LESS_THAN` | Menor que (comparação numérica) | `parcelas < 12` |
| `EXISTS` | Presença do campo na requisição | Header `X-Idempotency-Key` existe |

* **Origens (`source`):**
  * `BODY` ou `BODY_JSONPATH`: campos no JSON da requisição (inclusive aninhados como `cliente.endereco.cep`).
  * `HEADER`: cabeçalhos HTTP da chamada.
  * `QUERY_PARAM` ou `QUERY`: parâmetros da URL (`?tipo=premium&ativo=true`).

---

## 🛠️ Build do Binário

Para compilar e testar o binário a partir do código-fonte:

```bash
# Compilar binário standalone
cd proxy
go build -o bin/mock-proxy ./cmd/mock-proxy

# Executar suíte de testes unitários e de integração/concorrência
go test -v ./...

# Testar execução local do wrapper
./bin/mock-proxy wrap -f examples/mocks.json -- node -e "console.log('App executando sob Mock Proxy!')"
```
