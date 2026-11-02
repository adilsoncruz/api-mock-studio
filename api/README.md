# Scenario Mocking Platform — Go Mock Engine API (`/api`)

O diretório `/api` contém o motor de resolução de mocks em **Go 1.22**, projetado para baixíssima latência (`< 2ms` p99) no caminho crítico das chamadas HTTP interceptadas pelos SDKs.

---

## Responsabilidades

1. **Resolução Determinística de Mocks (`POST /resolve`)**:
   - Avalia todos os mocks ativos vinculados ao `scenarioId` informado (e mocks globais de fallback).
   - Descarta automaticamente mocks expirados por `TTL`.
   - Aplica algoritmo determinístico de pontuação por **Especificidade** + **Prioridade**.
2. **Interpolação Dinâmica (`DirectEngine`)**:
   - Substitui placeholders dinâmicos nos headers e no body da resposta usando valores extraídos da própria requisição interceptada.
3. **Gestão de Cenários e Mocks**:
   - CRUD de cenários, publicação imutável com controle de versão e CRUD de mocks.

---

## Algoritmo de Resolução (Specificity + Priority)

Quando o SDK envia uma requisição para `POST /resolve`, o motor filtra e classifica os mocks candidatos seguindo estas regras:

1. **Filtro de Expiração e Escopo**:
   - Mocks com `expiresAt < now` são ignorados.
   - Mocks pertencentes ao `scenarioId` ativo recebem precedência (+1000 pontos de especificidade) sobre mocks globais.
2. **Critérios Obrigatórios de Match**:
   - **Host**: Comparação case-insensitive com o host de destino.
   - **Método HTTP**: Comparação exata (`GET`, `POST`, `PUT`, `DELETE`, etc.).
   - **Path**: Suporta os operadores:
     - `EXACT` (+100 pontos)
     - `REGEX` (+60 pontos)
     - `PREFIX` (+40 pontos)
   - **Headers**: Todos os headers configurados no mock devem coincidir (+25 pontos por header).
   - **Query Params**: Todos os query params configurados devem coincidir (+20 pontos por parâmetro).
   - **Body Fields (JSONPath)**: Cada expressão JSONPath configurada (ex.: `$.pagamento.metodo`, `$.itens.0.sku`) é extraída do payload de entrada e comparada (`EXACT`, `JSONPATH` ou `REGEX`), somando +50 pontos por campo validado.
3. **Desempate Determinístico**:
   - Maior **Specificity Score** vence.
   - Em caso de empate na especificidade, vence o maior valor de **`priority`**.
   - Persistindo empate, vence o `id` lexicograficamente menor (garantindo 100% de determinismo).

---

## Interpolação Dinâmica de Respostas

O motor suporta variáveis dinâmicas tanto nos **Headers** quanto no **Body** do mock:

- `{{scenarioId}}`: ID do cenário resolvido.
- `{{request.method}}`: Método HTTP da chamada interceptada.
- `{{request.path}}`: Path da chamada interceptada.
- `{{request.host}}`: Host de destino da chamada interceptada.
- `{{header.<nome-do-header>}}`: Valor de um cabeçalho da requisição (ex.: `{{header.x-correlation-id}}`).
- `{{query.<nome-da-query>}}`: Valor de um query param da requisição (ex.: `{{query.page}}`).
- `{{$.caminho.json}}`: Qualquer campo do JSON de entrada via notação de caminho (ex.: `{{$.cliente.documento}}`).

---

## Endpoints da API

| Método | Rota | Descrição |
| :--- | :--- | :--- |
| `GET` | `/healthz` ou `/health` | Healthcheck do serviço (`200 OK`) |
| `GET` | `/scenarios` | Lista todos os cenários cadastrados |
| `POST` | `/scenarios` | Cria um novo cenário |
| `GET` | `/scenarios/{id}` | Busca um cenário pelo ID |
| `POST` | `/scenarios/{id}/publish` | Publica o cenário (incrementa `version` e define `immutable = true`) |
| `GET` | `/mocks` | Lista todos os mocks cadastrados |
| `POST` | `/mocks` | Cria um novo mock (aplica política `TTL` ou `PERMANENT`) |
| `GET` | `/mocks/{id}` | Busca um mock pelo ID |
| `DELETE` | `/mocks/{id}` | Remove um mock pelo ID |
| `POST` | `/resolve` ou `/mock/resolve` | Resolve qual mock deve responder a uma chamada interceptada pelo SDK |

### Exemplo de Chamada `POST /resolve`

```bash
curl -X POST http://localhost:8080/resolve \
  -H "Content-Type: application/json" \
  -d '{
    "scenarioId": "scn_checkout_pix",
    "request": {
      "host": "api.pagamentos.internal",
      "method": "POST",
      "path": "/v1/payments/authorize",
      "headers": {
        "x-correlation-id": "corr-9912"
      },
      "body": {
        "clienteId": "cli-7788",
        "metodo": "PIX",
        "valor": 250.00
      }
    }
  }'
```

---

## Executando com Docker e Docker Compose

### Build e execução da imagem Docker

```bash
cd api

# Build multi-stage (executa go test automaticamente durante o build)
docker build -t scenario-mock-api:latest .

# Executar container na porta 8080
docker run --rm -p 8080:8080 scenario-mock-api:latest
```

Para pular a execução dos testes durante o build da imagem:
```bash
docker build --build-arg RUN_TESTS=false -t scenario-mock-api:latest .
```

### Stack Completa com Docker Compose (API + DynamoDB Local + Redis)

```bash
cd api
docker compose up --build
```

---

## Executando os Testes Localmente

```bash
cd api
go test -v ./...
```

A suíte cobre:
- `internal/resolver/resolver_test.go`: Especificidade, prioridade, JSONPath aninhado, expiração por TTL e desempate determinístico.
- `internal/engine/direct_engine_test.go`: Interpolação dinâmica de variáveis JSONPath, headers, query params e metadados da requisição.
- `cmd/server/main_test.go`: Fluxo HTTP completo de ponta a ponta (`/healthz`, criação/publicação de cenário, criação de mock e resolução `/resolve`).
