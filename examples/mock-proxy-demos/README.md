# Projetos de Exemplo — Mock Proxy (Zero SDK)

Esta pasta contém 4 aplicações completas e containerizadas com Docker demonstrando a interceptação transparente via **Mock Proxy** sem nenhum SDK proprietário:

| Linguagem / Framework | Diretório | Mecanismo de Proxy HTTP |
| :--- | :--- | :--- |
| **Go** (`net/http`) | [`/go-http`](./go-http) | Variável `HTTP_PROXY=http://mock-proxy:8085` lida nativamente pelo `http.DefaultTransport`. |
| **Python** (`FastAPI` + `requests`) | [`/python-fastapi`](./python-fastapi) | Variável `HTTP_PROXY=http://mock-proxy:8085` lida nativamente pela lib `requests`. |
| **Node.js** (`Express` + `fetch`) | [`/node-express`](./node-express) | `ProxyAgent` nativo da lib `undici` (motor do `fetch` do Node 18+). |
| **Java 21** (`Spring Boot 3`) | [`/java-spring`](./java-spring) | Propriedades da JVM `-Dhttp.proxyHost=mock-proxy -Dhttp.proxyPort=8085` via `JAVA_TOOL_OPTIONS`. |

---

## Como Funciona

Cada projeto possui seu próprio `Dockerfile` e `docker-compose.yml`. Ao subir qualquer um deles:

1. A aplicação é executada em sua porta específica (Go: `3000`, Python: `8000`, Node: `4000`, Java: `8081`).
2. O serviço `mock-proxy` roda na porta `8085` (Egress).
3. Quando a aplicação chama a API de pagamento externa:
   - Se o cabeçalho `X-Scenario-Id` (ex.: `cenario_pix`) for enviado, o **Mock Proxy** intercepta e devolve a resposta mockada configurada no Studio.
   - Se nenhum cenário for enviado ou não houver mock correspondente, o proxy encaminha a chamada para o serviço real.
