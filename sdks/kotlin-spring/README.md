# Scenario Mock SDK — Kotlin / Spring Boot 3 (`com.org.scenariomock:kotlin-spring-sdk`)

SDK oficial em **Kotlin** para microsserviços **Spring Boot 3.x** (compatível com `RestClient`, `RestTemplate` e `WebClient`).

Inclui Auto-Configuração Spring Boot (`ScenarioMockAutoConfiguration`), filtro Servlet de entrada (`ScenarioInboundFilter`) e interceptor de saída (`ScenarioOutboundInterceptor`).

---

## Instalação (`build.gradle.kts`)

```kotlin
dependencies {
    implementation("com.org.scenariomock:kotlin-spring-sdk:1.0.0")
}
```

---

## Configuração (`application.yml`)

```yaml
scenario:
  mock:
    enabled: true
    engine-url: ${MOCK_API_HOST:http://localhost:8080}
    telemetry-url: ${MOCK_TELEMETRY_URL:http://localhost:3000/api/studio/executions}
    service-name: payment-orchestrator-api
    project-id: prj_pagamentos
    fail-open: true
    timeout-ms: 1500
```

---

## Como Utilizar no Spring Boot

Com a dependência no classpath, o `ScenarioInboundFilter` é registrado automaticamente para capturar o header `x-mock-scenario-id` de todas as requisições recebidas.

Para instrumentar seu `RestClient` ou `RestTemplate`, basta adicionar o `ScenarioOutboundInterceptor`:

```kotlin
import com.org.scenariomock.sdk.ScenarioMockProperties
import com.org.scenariomock.sdk.ScenarioOutboundInterceptor
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.web.client.RestClient

@Configuration
class HttpClientsConfig(
    private val properties: ScenarioMockProperties
) {
    @Bean
    fun paymentRestClient(): RestClient {
        return RestClient.builder()
            .baseUrl("https://api.bacen-dict.internal")
            .requestInterceptor(ScenarioOutboundInterceptor(properties))
            .build()
    }
}
```

---

## Exemplo Completo e Testes

Veja o projeto de exemplo em [`/examples/kotlin-spring-payment-api`](../../examples/kotlin-spring-payment-api) com testes integrados JUnit 5 validando cenários com chamadas `MOCKED` e `REAL_PASSTHROUGH`.
