# Exemplo Go — Integração com Mock Proxy (Zero SDK)

Este projeto demonstra como uma aplicação em Go consome APIs externas passando pelo **Mock Proxy** de forma transparente, sem nenhuma biblioteca ou SDK proprietário.

## Como Executar

Execute diretamente via terminal:
```bash
HTTP_PROXY=http://localhost:8085 PAYMENT_SERVICE_URL=http://localhost:8082/v1/payments/authorize go run main.go
```

## Testar Interceptação

```bash
# Interceptado pelo Mock Proxy (cenário configurado)
curl -X POST http://localhost:3000/checkout -H "X-Scenario-Id: cenario_pix"

# Encaminhado para a API real
curl -X POST http://localhost:3000/checkout
```
