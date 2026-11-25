# Exemplo Node.js (Express) — Integração com Mock Proxy (Zero SDK)

Este projeto demonstra como uma aplicação Node.js consome APIs externas passando pelo **Mock Proxy** de forma transparente, sem nenhuma biblioteca ou SDK proprietário.

## Como Executar

1. Instale as dependências:
   ```bash
   npm install
   ```

2. Inicie a aplicação com a variável padrão de proxy HTTP:
   ```bash
   HTTP_PROXY=http://localhost:8085 PAYMENT_SERVICE_URL=http://localhost:8082/v1/payments/authorize node server.js
   ```

## Testar Interceptação

```bash
# Com mock via cenário
curl -X POST http://localhost:4000/checkout -H "X-Scenario-Id: cenario_pix"

# Chamada direta sem cenário (vai para a API real se existir)
curl -X POST http://localhost:4000/checkout
```
