# Exemplo Java (Spring Boot) — Integração com Mock Proxy (Zero SDK)

Este projeto demonstra como uma aplicação Java 21 com Spring Boot consome APIs externas passando pelo **Mock Proxy** de forma transparente, **sem nenhuma biblioteca ou SDK**.

## Como Funciona

A JVM suporta proxies HTTP através de propriedades de sistema padrão:
```bash
-Dhttp.proxyHost=mock-proxy -Dhttp.proxyPort=8085
```
Definidas na variável `JAVA_TOOL_OPTIONS` do container Docker, qualquer cliente HTTP da JVM (`RestTemplate`, `RestClient`, `HttpURLConnection`, `OkHttp`) roteia automaticamente as chamadas de saída através do Mock Proxy.

## Como Executar

```bash
docker compose up --build
```

### Testar Interceptação:
```bash
curl -X POST http://localhost:8081/checkout -H "X-Scenario-Id: cenario_pix"
```
