# Mock Proxy --- Especificação Técnica

**Produto:** API Mock Studio\
**Componente:** Mock Proxy\
**Status:** Proposta técnica para implementação\
**Linguagem recomendada:** Go\
**Escopo:** exclusivamente o proxy. O Mock Studio API já existe e é
tratado como sistema externo.

------------------------------------------------------------------------

## 1. Objetivo

O Mock Proxy é um componente de infraestrutura responsável por
interceptar tráfego HTTP/HTTPS de aplicações em ambientes não
produtivos, consultar a configuração de mocks disponibilizada pelo Mock
Studio e decidir entre:

1.  Retornar uma resposta mockada.
2.  Encaminhar a requisição ao serviço real.
3.  Aplicar a política configurada quando não houver correspondência ou
    ocorrer uma falha.

O proxy deve ser independente da linguagem e do framework das aplicações
consumidoras. Deve funcionar com aplicações Java, Kotlin, Go, Node.js,
Python e outras que utilizem protocolos suportados, sem SDK ou alteração
no código-fonte.

O documento não especifica nem redesenha o Mock Studio API, seu banco de
dados ou sua interface administrativa.

## 2. Objetivos e não objetivos

### 2.1 Objetivos

-   Interceptar requisições HTTP de entrada (ingress).
-   Interceptar chamadas HTTP de saída (egress).
-   Fazer matching por método, host, path, query, headers e body,
    conforme a configuração recebida do Mock Studio.
-   Retornar status, headers, body e delay configurados no mock.
-   Encaminhar ao destino real quando a política permitir.
-   Identificar projeto e cenário da requisição.
-   Manter cache local das configurações necessárias ao matching.
-   Registrar o resultado da interceptação sem bloquear o caminho
    crítico.
-   Preservar semântica HTTP tanto quanto possível.
-   Permitir execução em Docker em ambientes não produtivos.

### 2.2 Não objetivos

-   Implementar CRUD de projetos, cenários ou mocks.
-   Implementar banco de dados de mocks.
-   Substituir o Mock Studio API.
-   Exigir SDKs específicos para Java, Kotlin, Go ou Node.
-   Alterar API Gateway ou infraestrutura compartilhada como
    pré-requisito do MVP.
-   Prometer interceptação de qualquer protocolo de rede no MVP.
-   Inferir causalidade entre requisições concorrentes apenas observando
    pacotes de rede.

## 3. Princípios arquiteturais

1.  **Separação de responsabilidades:** o proxy processa tráfego; o Mock
    Studio mantém e administra as definições.
2.  **Data plane independente:** uma requisição não deve exigir uma
    consulta síncrona ao Mock Studio API ou ao banco de dados.
3.  **Cache local versionado:** o proxy carrega snapshots de
    configuração e os atualiza de forma atômica.
4.  **Fallback explícito:** nunca encaminhar silenciosamente para a API
    real após erro interno de matching sem uma política que permita
    isso.
5.  **Contexto isolado:** o cenário aplicado deve ser resolvido por
    requisição ou por uma identidade de execução isolada, nunca por
    variável global compartilhada.
6.  **Segurança por padrão:** mascarar segredos, limitar payloads e
    restringir destinos de forwarding.
7.  **Compatibilidade gradual:** iniciar com HTTP e adicionar HTTPS MITM
    com uma política explícita de certificados e confiança.

## 4. Arquitetura lógica

``` text
                    HTTP / HTTPS Traffic
                            |
                            v
                  +---------------------+
                  |     Proxy Server    |
                  |                     |
                  | Ingress |  Egress   |
                  +---------------------+
                            |
                            v
                  +---------------------+
                  | Request Normalizer  |
                  +---------------------+
                            |
                            v
                  +---------------------+
                  | Context Resolver    |
                  +---------------------+
                            |
                            v
                  +---------------------+
                  | Mock Matcher        |
                  +---------------------+
                            |
                            v
                  +---------------------+
                  | Decision Engine     |
                  +---------------------+
                      /           \
                     /             \
              MATCH /               \ NO MATCH
                   v                 v
          +----------------+  +----------------+
          | Mock Handler   |  | Forward Handler|
          +----------------+  +----------------+
                   \                 /
                    \               /
                     v             v
                  +---------------------+
                  | Traffic Recorder    |
                  +---------------------+
```

### 4.1 Ingress Proxy

Recebe requisições destinadas à aplicação protegida pelo proxy. Para
cada requisição:

1.  Identifica o projeto associado à configuração do listener/instância.
2.  Resolve o cenário a partir do header ou da configuração padrão.
3.  Normaliza método, host, path, query, headers e body.
4.  Executa o matching.
5.  Retorna o mock ou encaminha ao upstream configurado.

Topologia lógica:

``` text
Client
  |
  v
Mock Proxy :8080
  |
  +-- mock encontrado --> resposta mockada
  |
  +-- sem mock --------> upstream da aplicação
                              |
                              v
                         Application
```

O Ingress exige que o consumidor acesse o endereço do proxy em vez de
acessar diretamente a aplicação. Isso pode ser configurado no Docker
Compose do ambiente de teste, por exemplo alterando a porta publicada ou
adicionando um reverse proxy.

### 4.2 Egress Proxy

Recebe chamadas de saída feitas pelas aplicações. A aplicação é
configurada para utilizar o endereço do proxy como proxy HTTP/HTTPS,
quando o cliente HTTP respeitar essa configuração.

Topologia lógica:

``` text
Application
    |
    | HTTP_PROXY / HTTPS_PROXY
    v
Mock Proxy :8082
    |
    +-- mock encontrado --> resposta mockada
    |
    +-- sem mock --------> destino original
```

O Egress deve suportar:

-   Requisições HTTP em formato proxy, com URL absoluta.
-   Método `CONNECT` para estabelecer túneis TLS.
-   TLS MITM opcional, quando for necessário inspecionar ou modificar o
    conteúdo HTTPS.
-   Encaminhamento direto sem inspeção, quando a política assim
    determinar.

**Limitação importante:** `HTTP_PROXY` e `HTTPS_PROXY` não são
respeitados por todos os clientes HTTP ou bibliotecas. Cada runtime e
cliente utilizado precisa ser validado. A configuração de proxy não
garante interceptação de sockets que ignorem essas variáveis.

## 5. Ingress e Egress: diferenças de implementação

  -----------------------------------------------------------------------
  Aspecto                 Ingress                 Egress
  ----------------------- ----------------------- -----------------------
  Papel                   Reverse proxy           Forward proxy

  Destino                 Upstream configurado    Destino informado pelo
                                                  cliente

  Identificação do        Configuração do         Host e porta da
  destino                 listener/rota           requisição

  Entrada HTTP            Origin-form normalmente Absolute-form
                                                  normalmente

  HTTPS                   TLS termina no proxy se CONNECT; MITM opcional
                          configurado             

  Uso típico              Proteger a API testada  Mockar integrações
                                                  externas
  -----------------------------------------------------------------------

Os dois caminhos devem reutilizar o mesmo pipeline de normalização,
resolução de contexto, matching, resposta e recording. O mecanismo de
encaminhamento é que difere.

## 6. Pipeline de processamento

### 6.1 Request Normalizer

Converte a requisição recebida em uma representação comum, independente
de ter vindo pelo Ingress ou Egress.

Estrutura conceitual:

``` go
type ProxyRequest struct {
    Direction  Direction
    ProjectID  string
    ScenarioID string
    SessionID  string
    Method     string
    Scheme     string
    Host       string
    Path       string
    RawQuery   string
    Headers    http.Header
    Body       []byte
    StartedAt  time.Time
}
```

O body deve ter limite configurável. Para payloads grandes ou streaming,
o proxy deve permitir encaminhamento sem buffering completo, mas o
matching por body só poderá ser realizado quando o conteúdo puder ser
lido dentro dos limites definidos.

### 6.2 Context Resolver

Resolve o contexto de matching nesta ordem inicial:

1.  `X-Scenario-Id` enviado na requisição, se permitido pela política.
2.  Cenário padrão configurado para o projeto/listener.
3.  Ausência de cenário: seguir política de tráfego normal.

O projeto pode ser fixado na configuração da instância do proxy,
evitando confiar em um Project ID arbitrário enviado pelo consumidor.

Headers internos de contexto devem ser validados e, quando necessário,
removidos ou sobrescritos antes de encaminhar a requisição a destinos
externos, para evitar vazamento de metadados.

### 6.3 Limitação de propagação de contexto

Um proxy de rede não consegue inferir genericamente qual requisição
inbound originou uma chamada outbound feita pelo mesmo processo.

Exemplo:

``` text
Request A: X-Scenario-Id=checkout-success --+
                                            |
                                            v
                                      Application
                                            |
Request B: X-Scenario-Id=payment-error -----+
                                            |
                    duas chamadas outbound concorrentes
                                            |
                                            v
                                       Egress Proxy
```

Se ambas as requisições utilizarem o mesmo processo, pool de conexões ou
identidade de rede, o Egress Proxy pode não distinguir a origem causal
de cada chamada.

Para manter o requisito sem SDK, as opções confiáveis são:

-   Isolar o workload por sessão/cenário, atribuindo uma identidade de
    rede distinta.
-   Usar propagação de contexto por header entre serviços, quando a
    aplicação ou infraestrutura puder fazê-la.
-   Adotar instrumentação automática do runtime como alternativa futura,
    caso seja aceitável adicionar um agente sem modificar o
    código-fonte.

A arquitetura não deve afirmar que uma identidade de rede identifica
cada requisição individual quando o processo atende múltiplos cenários
simultaneamente.

### 6.4 Mock Matcher

O Matcher recebe uma requisição normalizada e as regras disponíveis no
cache local. Não deve conhecer HTTP Server, MongoDB ou detalhes de
transporte.

Interface sugerida:

``` go
type Matcher interface {
    Match(
        ctx context.Context,
        request ProxyRequest,
    ) (*MatchResult, error)
}

type MatchResult struct {
    Matched  bool
    MockID   string
    Response *MockResponse
}

type MockResponse struct {
    StatusCode int
    Headers    http.Header
    Body       []byte
    Delay      time.Duration
}
```

Critérios de matching possíveis:

-   Método HTTP.
-   Host.
-   Path exato ou padrão suportado.
-   Query parameters.
-   Headers.
-   JSON body path.
-   Identificador direto de mock, se definido pelo contrato externo.
-   Projeto e cenário.
-   Prioridade das regras.

A semântica e os operadores de matching devem respeitar o contrato já
existente no Mock Studio. O proxy não deve inventar uma segunda
linguagem de regras.

### 6.5 Decision Engine

Centraliza a decisão de retornar mock ou encaminhar.

Resultados possíveis:

-   `MOCKED`: encontrou e retornou um mock.
-   `FORWARDED`: não encontrou mock e encaminhou ao destino real.
-   `REJECTED`: política proibiu o forwarding.
-   `MATCH_ERROR`: houve falha ao avaliar o matching.
-   `PROXY_ERROR`: falha no encaminhamento ou na resposta.

O fallback deve ser explícito e configurável. Exemplos:

-   `REAL_API`: encaminhar quando não houver mock.
-   `ERROR`: retornar erro controlado quando não houver mock.
-   `PASS_THROUGH`: encaminhar sem matching para uma rota/política
    específica.

Falhas de comunicação com o Mock Studio não devem automaticamente
provocar forwarding para a API real. O comportamento deve seguir uma
política de disponibilidade definida.

### 6.6 Mock Handler

Constrói a resposta a partir do mock selecionado:

-   Status HTTP.
-   Headers.
-   Body.
-   Delay configurado.
-   Tratamento correto de `Content-Length` e `Content-Type`.

Deve respeitar cancelamento do cliente e timeout. Não deve escrever uma
resposta depois que o cliente desconectar.

### 6.7 Forward Handler

Encaminha a requisição real preservando, quando aplicável:

-   Método.
-   Path e query.
-   Headers permitidos.
-   Body.
-   Host conforme política de upstream.
-   Contexto e cancelamento.
-   Semântica de streaming.

Deve remover headers hop-by-hop conforme as regras HTTP e evitar
encaminhar headers internos do Mock Studio para serviços externos, salvo
quando explicitamente previsto.

Para Ingress, `httputil.ReverseProxy` é uma opção adequada. Para Egress,
é necessário implementar o comportamento de forward proxy, incluindo URL
absoluta e `CONNECT`.

### 6.8 Traffic Recorder

Registra eventos de forma assíncrona, sem bloquear a resposta.

Campos conceituais:

``` json
{
  "projectId": "ecommerce",
  "scenarioId": "checkout-success",
  "sessionId": "session-123",
  "direction": "OUTBOUND",
  "method": "POST",
  "host": "payment.example.com",
  "path": "/payments",
  "outcome": "MOCKED",
  "mockId": "mock-payment-001",
  "statusCode": 201,
  "durationMs": 42,
  "timestamp": "2026-11-03T20:00:00Z"
}
```

O registro de headers e bodies deve ser opcional, limitado e sujeito a
mascaramento. O recorder deve ter fila limitada, política de
descarte/backpressure e métricas próprias.

## 7. Comunicação com o Mock Studio existente

O proxy deve tratar o Mock Studio como sistema externo e consumir
somente os contratos já disponibilizados por ele.

A integração deve prever:

### Bootstrap

Na inicialização, o proxy obtém a configuração necessária para operar:

-   Identidade da instância.
-   Projeto associado.
-   Configurações de interceptação.
-   Cenários e mocks disponíveis para o escopo autorizado.
-   Política de fallback.

### Sincronização

O proxy mantém uma cópia local e versionada dos dados necessários ao
matching.

Para a primeira versão, pode usar polling periódico. Atualizações devem
ser aplicadas atomicamente: o proxy valida um snapshot completo antes de
substituir o snapshot ativo.

### Heartbeat

O proxy reporta seu estado operacional, versão e última sincronização
bem-sucedida, conforme o contrato existente.

### Falha de conectividade

A política deve definir:

-   Se o último snapshot válido continua sendo utilizado.
-   Por quanto tempo esse snapshot pode ser considerado válido.
-   O que acontece quando não existe snapshot inicial.
-   Se o tráfego é encaminhado, rejeitado ou tratado com erro.

Não deve existir dependência de consulta síncrona ao Mock Studio para
cada request.

## 8. Cache local

O cache deve conter somente os dados necessários ao processamento do
proxy.

Requisitos:

-   Leitura concorrente eficiente.
-   Atualização atômica.
-   Snapshot versionado.
-   Remoção de mocks expirados.
-   Invalidação ou atualização por sincronização.
-   Métricas de idade e versão do snapshot.

Uma implementação inicial pode usar estruturas imutáveis substituídas
por `atomic.Pointer` ou mecanismo equivalente, evitando locks
prolongados no caminho de leitura.

## 9. HTTPS e TLS MITM

Há dois modos distintos:

### 9.1 CONNECT Tunnel

O proxy recebe `CONNECT host:443`, abre uma conexão com o destino e cria
um túnel TCP.

Vantagens:

-   Não precisa descriptografar TLS.
-   Menor complexidade.
-   Preserva a comunicação TLS ponta a ponta.

Limitação:

-   Não consegue fazer matching por path, headers ou body HTTP dentro do
    túnel.
-   Não consegue substituir uma resposta HTTPS com base no conteúdo da
    requisição.

### 9.2 TLS MITM

O proxy termina TLS do lado do cliente e estabelece outra conexão TLS
com o destino real quando houver forwarding.

Requisitos:

-   CA própria para ambientes não produtivos.
-   Certificado raiz instalado no truststore dos runtimes/container.
-   Certificados dinâmicos por hostname.
-   Validação do certificado do servidor upstream.
-   Gestão e proteção da chave privada da CA.
-   Tratamento de SNI e ALPN.
-   Política para WebSocket, HTTP/2 e outros protocolos.
-   Exclusões para destinos que não podem ser interceptados.

A CA deve ser exclusiva para testes e nunca reutilizada em produção. TLS
pinning, mTLS e alguns protocolos podem não funcionar sem configuração
adicional.

### 9.3 Recomendação de evolução

1.  MVP com HTTP.
2.  Egress HTTPS em modo CONNECT, sem inspeção.
3.  TLS MITM para ambientes controlados.
4.  Compatibilidade ampliada com HTTP/2 e WebSocket, se necessária.

Não declarar suporte a HTTPS com matching de payload enquanto o MITM não
estiver implementado e validado.

## 10. Configuração de execução

Exemplo ilustrativo:

``` yaml
proxy:
  id: proxy-ecommerce-dev
  studio:
    url: http://mock-studio-api:3000
    syncInterval: 10s

  project:
    id: ecommerce

  listeners:
    ingress:
      enabled: true
      address: ":8080"
      upstream: "http://app:8081"

    egress:
      enabled: true
      address: ":8082"

  context:
    scenarioHeader: "X-Scenario-Id"
    defaultScenarioId: null

  fallback:
    onNoMatch: "REAL_API"
    onMatcherError: "ERROR"
    onStudioUnavailable: "USE_LAST_VALID_SNAPSHOT"

  limits:
    maxInspectableBodyBytes: 1048576
    maxConcurrentRequests: 1000
    requestTimeout: 30s

  recorder:
    enabled: true
    queueSize: 10000
    captureBodies: false
```

Os nomes e formatos definitivos devem ser alinhados à configuração e aos
contratos já existentes no Mock Studio.

## 11. Estrutura do projeto Go

``` text
mock-proxy/
├── cmd/
│   └── mock-proxy/
│       └── main.go
│
├── internal/
│   ├── server/
│   │   ├── ingress.go
│   │   ├── egress.go
│   │   └── health.go
│   │
│   ├── transport/
│   │   ├── http.go
│   │   ├── connect.go
│   │   └── tls.go
│   │
│   ├── pipeline/
│   │   ├── pipeline.go
│   │   └── middleware.go
│   │
│   ├── normalize/
│   │   └── request.go
│   │
│   ├── context/
│   │   └── resolver.go
│   │
│   ├── matcher/
│   │   ├── engine.go
│   │   ├── method.go
│   │   ├── host.go
│   │   ├── path.go
│   │   ├── query.go
│   │   ├── headers.go
│   │   └── body.go
│   │
│   ├── forwarding/
│   │   ├── reverse.go
│   │   └── forward.go
│   │
│   ├── response/
│   │   └── writer.go
│   │
│   ├── config/
│   │   ├── client.go
│   │   └── sync.go
│   │
│   ├── cache/
│   │   └── snapshot.go
│   │
│   ├── recorder/
│   │   ├── queue.go
│   │   └── events.go
│   │
│   └── observability/
│       ├── metrics.go
│       └── logging.go
│
├── configs/
│   └── config.yaml
├── Dockerfile
├── go.mod
└── README.md
```

A estrutura é modular, mas a primeira versão deve ser um único binário e
processo. Não há necessidade de microserviços internos neste estágio.

## 12. Tecnologias recomendadas

  Necessidade     Tecnologia
  --------------- ----------------------------------------------------
  Linguagem       Go
  Servidor HTTP   `net/http`
  Reverse proxy   `net/http/httputil`
  Forward proxy   Implementação própria sobre `net/http` e `CONNECT`
  TLS             `crypto/tls`
  Cache           Memória local
  Sincronização   HTTP client
  Métricas        Prometheus
  Logs            `log/slog` ou biblioteca estruturada
  Container       Docker

Envoy, Cilium e eBPF ficam fora do MVP. Podem ser avaliados futuramente
para cenários de interceptação de rede mais avançados.

## 13. Segurança

O proxy deve ser tratado como componente de segurança sensível, pois
pode observar e modificar tráfego.

Controles mínimos:

-   Autenticação do proxy com o Mock Studio.
-   Validação do projeto associado à instância.
-   Proteção contra SSRF.
-   Allowlist/denylist de destinos de forwarding.
-   Bloqueio de endpoints de metadata de cloud, salvo exceção explícita.
-   Limites de tamanho de request e response.
-   Timeouts de conexão, leitura e escrita.
-   Mascaramento de `Authorization`, cookies, tokens e dados sensíveis.
-   Proteção da CA e das chaves TLS.
-   Redação de headers internos antes do forwarding.
-   Limites de concorrência e memória.
-   Execução exclusiva em ambientes não produtivos, reforçada por
    controles de implantação.

## 14. Observabilidade

Métricas recomendadas:

-   `proxy_requests_total`, por direção e resultado.
-   `proxy_request_duration_seconds`.
-   `proxy_mock_matches_total`.
-   `proxy_forwarded_requests_total`.
-   `proxy_match_errors_total`.
-   `proxy_upstream_errors_total`.
-   `proxy_active_connections`.
-   `proxy_snapshot_version`.
-   `proxy_snapshot_age_seconds`.
-   `proxy_recorder_dropped_events_total`.

Logs devem incluir identificadores de correlação, direção, destino,
resultado do matching e duração, sem registrar segredos.

Endpoints operacionais sugeridos:

-   `GET /health/live`
-   `GET /health/ready`
-   `GET /metrics`

Esses endpoints são do próprio Mock Proxy e não representam endpoints do
Mock Studio API.

## 15. Testes necessários

### Unitários

-   Resolução de cenário.
-   Normalização de URL.
-   Matching por método, host e path.
-   Matching de query e headers.
-   Matching de JSON body.
-   Prioridade de regras.
-   TTL e expiração.
-   Políticas de fallback.

### Integração

-   Ingress com mock encontrado.
-   Ingress sem mock e encaminhamento ao upstream.
-   Egress HTTP com mock.
-   Egress HTTP sem mock.
-   CONNECT tunnel.
-   TLS MITM.
-   Cancelamento de request.
-   Timeout de upstream.
-   Snapshot atualizado durante tráfego concorrente.
-   Falha do Mock Studio.
-   Recorder indisponível.

### Compatibilidade

Validar aplicações de exemplo com:

-   Java/Spring usando clientes HTTP comuns.
-   Kotlin/Spring.
-   Go `net/http`.
-   Node.js com clientes HTTP populares.

A compatibilidade com variáveis `HTTP_PROXY` e `HTTPS_PROXY` deve ser
testada por cliente, não presumida.

### Concorrência e isolamento

Testar duas sessões simultâneas com cenários diferentes. O teste deve
comprovar que uma chamada outbound não recebe o mock de outra sessão. Se
a aplicação for compartilhada entre sessões sem propagação de contexto,
o teste deve demonstrar e documentar a limitação em vez de presumir
isolamento.

## 16. Roadmap de implementação

### Fase 1 --- Ingress HTTP

-   Servidor HTTP.
-   Normalização.
-   Context Resolver.
-   Integração com o contrato existente do Mock Studio.
-   Cache local.
-   Matching.
-   Mock Response.
-   Forward para upstream.

**Critério de conclusão:** uma aplicação recebe tráfego pelo proxy e
pode retornar mock ou encaminhar para o upstream.

### Fase 2 --- Egress HTTP

-   Forward proxy.
-   Suporte a URL absoluta.
-   Identificação do host de destino.
-   Matching de integrações.
-   Forward para destino real.
-   Testes com clientes Java, Go e Node.

**Critério de conclusão:** aplicações configuradas para usar o proxy
conseguem mockar chamadas HTTP de saída.

### Fase 3 --- HTTPS

-   CONNECT.
-   TLS MITM.
-   CA de testes.
-   Truststore.
-   Validação upstream.
-   Testes de compatibilidade.

**Critério de conclusão:** chamadas HTTPS podem ser inspecionadas e
mockadas nos clientes e runtimes suportados.

### Fase 4 --- Contexto e isolamento

-   Resolver contexto por requisição.
-   Identidade de sessão/ambiente.
-   Estratégia de isolamento.
-   Testes de concorrência.
-   Políticas de fallback.

**Critério de conclusão:** sessões isoladas não compartilham
acidentalmente cenários.

### Fase 5 --- Recorder e hardening

-   Fila assíncrona.
-   Mascaramento.
-   Métricas.
-   Limites de memória e payload.
-   Testes de carga.
-   Docker image enxuta e execução não privilegiada sempre que possível.

## 17. Critérios de aceite do MVP

O primeiro MVP do Mock Proxy estará validado quando:

1.  Executar como container independente.
2.  Receber tráfego Ingress HTTP.
3.  Receber tráfego Egress HTTP.
4.  Identificar o cenário por header ou configuração aplicável.
5.  Consultar mocks sincronizados localmente.
6.  Retornar status, headers e body configurados.
7.  Encaminhar chamadas reais quando a política permitir.
8.  Não consultar o Mock Studio API em cada request.
9.  Funcionar com aplicações Java, Kotlin, Go e Node sem alteração no
    código-fonte, desde que os clientes HTTP utilizem o proxy
    configurado.
10. Expor health checks e métricas.
11. Ter comportamento explícito diante de falha de sincronização,
    matching e forwarding.

------------------------------------------------------------------------

## 18. Decisões arquiteturais consolidadas

  Tema            Decisão
  --------------- -------------------------------------------------
  Linguagem       Go
  Deployment      Container independente
  Processo        Um binário
  Listeners       Ingress e Egress independentes
  Matching        Módulo compartilhado
  Configuração    Consumida do Mock Studio existente
  Persistência    Não possui banco próprio
  Cache           Memória local
  Sincronização   Polling inicial
  HTTPS           CONNECT primeiro; MITM posteriormente
  Contexto        Resolução por requisição e isolamento de sessão
  Recorder        Assíncrono
  Envoy/Cilium    Fora do MVP

**Decisão central:** o Mock Proxy é um proxy HTTP/HTTPS programável,
independente da linguagem das aplicações, com matching local e
encaminhamento controlado. Seu escopo termina na interceptação e no
processamento do tráfego; a administração dos projetos, cenários e mocks
continua sendo responsabilidade exclusiva do Mock Studio existente.
