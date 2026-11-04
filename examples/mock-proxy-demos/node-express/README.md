# Exemplo Node.js (Express) — Integração com Mock Proxy (Zero SDK)

Este projeto demonstra como uma aplicação Node.js consome APIs externas passando pelo **Mock Proxy** de forma transparente, sem nenhuma biblioteca ou SDK proprietário.

## Como Funciona

A aplicação configura o `ProxyAgent` nativo da biblioteca `undici` (motor oficial do `fetch` no Node.js 18+) para rotear através de:
```bash
HTTP_PROXY=http://mock-proxy:8085
```

## Como Executar

```bash
docker compose up --build
```

### Testar Interceptação:
```bash
curl -X POST http://localhost:4000/checkout -H "X-Scenario-Id: cenario_pix"
```
