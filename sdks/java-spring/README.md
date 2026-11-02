# Scenario Mock SDK — Java 17+ / Spring Boot (`com.org.scenariomock:java-spring-sdk`)

SDK oficial em **Java 17+** para aplicações **Spring Boot 3.x** utilizando `RestTemplate`, `RestClient` ou `OpenFeign`.

Fornece captura automática do cabeçalho `x-mock-scenario-id` via `OncePerRequestFilter`, interceptação de chamadas HTTP externas via `ClientHttpRequestInterceptor` e publicação assíncrona do histórico de execução (chamadas mockadas vs. chamadas reais).

---

## Instalação (`pom.xml`)

```xml
<dependency>
    <groupId>com.org.scenariomock</groupId>
    <artifactId>java-spring-sdk</artifactId>
    <version>1.0.0</version>
</dependency>
```

---

## Configuração (`application.yml`)

```yaml
scenario:
  mock:
    enabled: true
    engine-url: ${MOCK_API_HOST:http://localhost:8080}
    telemetry-url: ${MOCK_TELEMETRY_URL:http://localhost:3000/api/studio/executions}
    service-name: shipping-service
    project-id: prj_pedidos
    fail-open: true
    timeout-ms: 1500
```

---

## Como Instrumentar o `RestTemplate` ou `RestClient`

```java
package com.example.shipping.config;

import com.org.scenariomock.javasdk.ScenarioMockConfig;
import com.org.scenariomock.javasdk.ScenarioMockHttpInterceptor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestTemplate;

import java.util.List;

@Configuration
public class HttpClientConfiguration {

    @Bean
    public RestTemplate restTemplate(ScenarioMockConfig mockConfig) {
        RestTemplate restTemplate = new RestTemplate();
        restTemplate.setInterceptors(List.of(new ScenarioMockHttpInterceptor(mockConfig)));
        return restTemplate;
    }
}
```

---

## Comportamento em Tempo de Execução

1. **Requisição sem `x-mock-scenario-id`**:
   - O interceptor tem overhead zero e encaminha a chamada diretamente para o destino real.
2. **Requisição com `x-mock-scenario-id`**:
   - O `ScenarioInboundServletFilter` inicializa o contexto da execução.
   - Em cada chamada externa do `RestTemplate`/`RestClient`, o `ScenarioMockHttpInterceptor` consulta `POST /resolve`.
   - Se houver mock para aquela integração no cenário, devolve um `ClientHttpResponse` sintético com o status, headers e payload do mock (`source = MOCKED`).
   - Se não houver mock no cenário, executa a chamada real (`execution.execute(...)`) e registra `source = REAL_PASSTHROUGH`.
   - No `finally` do filtro inbound, o histórico completo da execução é enviado para o Web Studio.

---

## Exemplo Completo e Testes

Veja o projeto de exemplo em [`/examples/java-spring-shipping-api`](../../examples/java-spring-shipping-api) contendo testes de integração JUnit 5 (`ShippingSdkIntegrationTest.java`).
