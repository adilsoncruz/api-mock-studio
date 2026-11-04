# Projetos de Exemplo — Mock Proxy (Zero SDK)

Esta pasta contém 4 aplicações completas demonstrando a interceptação transparente via **Mock Proxy** sem nenhum SDK proprietário e sem dependência de Docker:

| Linguagem / Framework | Diretório | Como Executar com Mock Proxy |
| :--- | :--- | :--- |
| **Go** (`net/http`) | [`/go-http`](./go-http) | `HTTP_PROXY=http://localhost:8085 go run main.go` |
| **Python** (`FastAPI` + `requests`) | [`/python-fastapi`](./python-fastapi) | `HTTP_PROXY=http://localhost:8085 uvicorn main:app --port 8000` |
| **Node.js** (`Express` + `fetch`) | [`/node-express`](./node-express) | `HTTP_PROXY=http://localhost:8085 node server.js` |
| **Java 21** (`Spring Boot 3`) | [`/java-spring`](./java-spring) | `mvn spring-boot:run -Dspring-boot.run.jvmArguments="-Dhttp.proxyHost=localhost -Dhttp.proxyPort=8085"` |

---

## Como Funciona

1. O **Mock Proxy** roda centralmente (ex: `localhost:8085` em Egress).
2. A aplicação executa nativamente em seu próprio ambiente (Node, Python, Go, Java).
3. Quando a aplicação chama qualquer API externa (ex: `http://localhost:8082/v1/payments/authorize`):
   - Se o cabeçalho `X-Scenario-Id` (ex.: `cenario_pix`) for enviado, o **Mock Proxy** intercepta e devolve a resposta mockada configurada no Studio.
   - Se nenhum cenário for enviado ou não houver mock correspondente, o proxy encaminha a chamada para o serviço real.
