# Exemplo Java (Spring Boot) — Integração com Mock Proxy (Zero SDK)

Este projeto demonstra como uma aplicação Java 21 com Spring Boot consome APIs externas passando pelo **Mock Proxy** de forma transparente, **sem nenhuma biblioteca ou SDK**.

## Como Executar

Execute com as propriedades de proxy padrão da JVM:
```bash
mvn spring-boot:run -Dspring-boot.run.jvmArguments="-Dhttp.proxyHost=localhost -Dhttp.proxyPort=8085 -DPAYMENT_SERVICE_URL=http://localhost:8082/v1/payments/authorize"
```

## Testar Interceptação

```bash
# Interceptado pelo Mock Proxy (cenário configurado)
curl -X POST http://localhost:8081/checkout -H "X-Scenario-Id: cenario_pix"

# Encaminhado para a API real
curl -X POST http://localhost:8081/checkout
```
