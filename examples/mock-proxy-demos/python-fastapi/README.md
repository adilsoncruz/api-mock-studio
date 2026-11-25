# Exemplo Python (FastAPI + Requests) — Integração com Mock Proxy (Zero SDK)

Este projeto demonstra como uma aplicação em Python consome APIs externas passando pelo **Mock Proxy** de forma transparente, sem nenhuma biblioteca ou SDK proprietário.

## Como Executar

1. Instale as dependências:
   ```bash
   pip install -r requirements.txt
   ```

2. Inicie a aplicação com a variável padrão de proxy HTTP:
   ```bash
   HTTP_PROXY=http://localhost:8085 PAYMENT_SERVICE_URL=http://localhost:8082/v1/payments/authorize uvicorn main:app --port 8000
   ```

## Testar Interceptação

```bash
# Interceptado pelo Mock Proxy (cenário configurado)
curl -X POST http://localhost:8000/checkout -H "X-Scenario-Id: cenario_pix"

# Encaminhado para a API real
curl -X POST http://localhost:8000/checkout
```
