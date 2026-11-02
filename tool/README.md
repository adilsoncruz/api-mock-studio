# Scenario Mocking Platform — Web Studio App (`/tool`)

O **Web Studio App** é o plano de controle visual (Control Plane) da plataforma. Ele permite que equipes de engenharia e QA organizem seus domínios por **Projetos** e **Catálogo de APIs**, orquestrem **Cenários de Teste**, definam **Mocks com regras avançadas de matching**, simulem chamadas em tempo real e inspecionem o **Histórico de Execuções** detalhado (o que foi mockado vs. o que foi chamada real).

---

## Principais Funcionalidades

### 1. Projetos & Catálogo de APIs
- Organização direta e simplificada por **Projetos** de negócio (ex.: *E-commerce*, *Pagamentos*, *Clientes*, *Pedidos*) e **Catálogo de APIs** (rotas de entrada e dependências externas).
- Visão consolidada da quantidade de cenários, APIs e mocks ativos em cada projeto.

### 2. Busca Global estilo Command Palette (`Ctrl+K` / `Cmd+K`)
- Atalho global em qualquer tela (`Ctrl+K` no Windows/Linux ou `Cmd+K` no macOS) para saltar instantaneamente para qualquer **API**, **Projeto**, **Cenário** ou seção da plataforma.
- Navegação completa por teclado (`↑`, `↓`, `Enter`, `Esc`).

### 3. Gestão de Cenários e Versionamento Imutável
- Agrupamento de múltiplos mocks de diferentes dependências sob um único `scenarioId` (ex.: `scn_checkout_pix_aprovado`).
- Suporte a **Publicação Imutável**: ao publicar uma versão de cenário, ela recebe incremento de versão e trava contra edições acidentais para garantir reprodutibilidade em pipelines de CI/CD.
- Políticas de retenção configuráveis (`TTL` com expiração automática ou `PERMANENT`).

### 4. Registro de Mocks & Interpolação Dinâmica
- Regras de combinação por **Host**, **Método HTTP**, **Path** (`EXACT`, `PREFIX`, `REGEX`), **Headers**, **Query Params** e **Body Fields** via `JSONPath` (ex.: `$.pagamento.metodo == "PIX"`).
- Respostas com suporte a **interpolação dinâmica** extraindo dados da própria requisição interceptada (ex.: `{{$.cliente.id}}`, `{{header.x-correlation-id}}`, `{{scenarioId}}`).
- Simulação de latência (`delayMs`) e falhas HTTP (`422`, `500`, `504`).

### 5. Histórico de Execuções (Telemetria Inbound + Outbound)
- Visualização completa de cada execução de teste disparada pelas aplicações instrumentadas com o SDK:
  - **Requisição de Entrada (Inbound)**: Método, rota, headers, payload recebido e status final retornado pela API.
  - **Timeline de Integrações (Outbound Calls)**: Lista ordenada de todas as chamadas externas feitas durante aquela requisição, indicando claramente quais foram **`MOCKED`** (com ID e nome do mock aplicado) e quais foram **`REAL_PASSTHROUGH`** (chamada real para o destino), incluindo latência individual e payloads.

### 6. Configurações da Plataforma
- Na aba **Configurações**, o usuário configura exclusivamente o **Host da API de Mock** (ex.: `http://localhost:8080` ou `https://mock-engine.internal.org`), utilizado pelos SDKs e pelo motor de resolução.

---

## Arquitetura Técnica

- **Frontend**: React 19, TypeScript, Tailwind CSS 4, Lucide Icons, Vite.
- **Backend BFF (`server.ts` + `studioApi.ts`)**: Node.js + Express, servindo a API `/api/studio/*` e proxy `/api/engine/*` para o motor Go.
- **Persistência**:
  - **MongoDB** (quando `MONGODB_URI` está configurada) para persistência de usuários, projetos, catálogo de APIs, cenários, mocks, configurações e histórico de execuções.
  - Fallback automático em memória com dados iniciais realistas quando executado sem instância MongoDB externa.

---

## Modelo de Dados no MongoDB

### Coleção `users`
| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Identificador interno do MongoDB |
| `id` | `string` | UUID único do usuário |
| `email` | `string` | E-mail corporativo (único, lowercase) |
| `name` | `string` | Nome de exibição do usuário |
| `role` | `'ADMIN' \| 'EDITOR' \| 'VIEWER'` | Perfil de permissão na plataforma |
| `passwordHash` | `string` | Senha com hash seguro (`scrypt` + salt aleatório) |
| `createdAt` | `string` | Data/hora de criação em formato ISO-8601 |
| `lastLoginAt` | `string` | Data/hora do último login em formato ISO-8601 |

Outras coleções gerenciadas pelo Studio:
- `projects`: Projetos de negócio (E-commerce, Pagamentos, Clientes, Pedidos, etc.).
- `apis`: Catálogo de APIs e endpoints registrados.
- `scenarios`: Cenários de teste e vínculo de mocks.
- `mocks`: Definições de mocks, matchers e templates de resposta.
- `executions`: Rastro completo de cada teste executado (inbound + chamadas outbound mockadas e reais).
- `settings`: Configurações da plataforma (como o host da API de mock).

---

## Variáveis de Ambiente (`.env`)

| Variável | Padrão | Descrição |
| :--- | :--- | :--- |
| `PORT` | `3000` | Porta HTTP onde o servidor Express + Vite escuta |
| `GO_API_URL` | `http://localhost:8080` | URL interna da API Go de resolução de mocks |
| `MONGODB_URI` | *(opcional)* | String de conexão do MongoDB (`mongodb://...` ou `mongodb+srv://...`) |
| `MONGODB_DB_NAME` | `scenario_mock_platform` | Nome do banco de dados no MongoDB |

---

## Scripts Disponíveis

Na raiz do repositório:

```bash
# Inicia o servidor de desenvolvimento (Express + Vite Middleware na porta 3000)
npm run dev

# Compila o bundle de produção do frontend em /tool/dist
npm run build

# Executa a verificação de tipos TypeScript
npm run lint

# Inicia o servidor em modo produção
npm start
```
