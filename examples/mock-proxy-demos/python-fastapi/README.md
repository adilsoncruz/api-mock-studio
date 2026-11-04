# Exemplo Python (FastAPI + Requests) — Integração com Mock Proxy (Zero SDK)

Este projeto demonstra como uma aplicação em Python consome APIs externas passando pelo **Mock Proxy** de forma transparente, sem nenhuma biblioteca ou SDK proprietário.

## Como Funciona

A biblioteca padrão `requests` (assim como `urllib` e `httpx`) lê automaticamente as variáveis:
```bash
HTTP_PROXY=http://mock-proxy:8085
http_proxy=http://mock-proxy:8085
```

## Como Executar

```bash
docker compose up --build
```

### Testar Interceptação:
```bash
curl -X POST http://localhost:8000/checkout -H "X-Scenario-Id: cenario_pix"
```
