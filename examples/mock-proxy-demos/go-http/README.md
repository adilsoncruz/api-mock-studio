# Exemplo Go — Integração com Mock Proxy (Zero SDK)

Este projeto demonstra como uma aplicação em Go consome APIs externas passando pelo **Mock Proxy** de forma transparente, sem nenhuma biblioteca ou SDK proprietário.

## Como Funciona

O cliente padrão do Go (`http.DefaultClient`) lê automaticamente a variável de ambiente:
```bash
HTTP_PROXY=http://mock-proxy:8085
```

Quando a aplicação faz qualquer chamada HTTP:
1. Se a requisição contiver `X-Scenario-Id` (ex.: `cenario_pix`) e houver mock ativo, o Mock Proxy devolve o mock imediatamente.
2. Se não houver mock, o Mock Proxy encaminha para o destino real.

## Como Executar

```bash
docker compose up --build
```

### Testar Interceptação:
```bash
curl -X POST http://localhost:3000/checkout -H "X-Scenario-Id: cenario_pix"
```
