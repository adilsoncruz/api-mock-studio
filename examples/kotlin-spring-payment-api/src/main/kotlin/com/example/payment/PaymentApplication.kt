package com.example.payment

import io.mockplatform.spring.outbound.ScenarioRestClientInterceptor
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.runApplication
import org.springframework.context.annotation.Bean
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.client.RestTemplate

@SpringBootApplication
class PaymentApplication {

    @Bean
    fun restTemplate(scenarioRestClientInterceptor: ScenarioRestClientInterceptor): RestTemplate {
        return RestTemplate().apply {
            interceptors.add(scenarioRestClientInterceptor)
        }
    }
}

@RestController
class PaymentController(private val restTemplate: RestTemplate) {

    @PostMapping("/payments/process")
    fun processPayment(@RequestBody payload: Map<String, Any>): Map<String, Any> {
        // O ScenarioRestClientInterceptor intercepta a chamada de saída:
        // 1. Consulta a API de Mock (/resolve) com o X-Scenario-Id capturado pelo ScenarioInboundFilter
        // 2. Se houver mock no cenário -> retorna a resposta mockada (SyntheticMockHttpResponse)
        // 3. Se não houver -> executa a chamada real propagando X-Scenario-Id
        val antifraudRes = restTemplate.postForObject(
            "https://api.antifraude.internal/v1/risk/analyze",
            payload,
            Map::class.java
        ) ?: emptyMap<String, Any>()

        return mapOf(
            "paymentStatus" to "AUTHORIZED",
            "antifraud" to antifraudRes
        )
    }
}

fun main(args: Array<String>) {
    runApplication<PaymentApplication>(*args)
}
