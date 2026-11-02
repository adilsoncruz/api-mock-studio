package com.example.payment

import com.sun.net.httpserver.HttpServer
import io.mockplatform.spring.autoconfigure.FallbackMode
import io.mockplatform.spring.autoconfigure.MockPlatformProperties
import io.mockplatform.spring.context.ScenarioContext
import io.mockplatform.spring.context.ScenarioContextHolder
import io.mockplatform.spring.outbound.ScenarioRestClientInterceptor
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.web.client.RestTemplate
import java.net.InetSocketAddress

class PaymentApplicationTest {

    @Test
    fun `deve interceptar chamada RestTemplate via ScenarioRestClientInterceptor e retornar mock do cenario`() {
        val mockApiServer = HttpServer.create(InetSocketAddress(0), 0)
        mockApiServer.createContext("/resolve") { exchange ->
            val responseJson = """
                {
                  "matched": true,
                  "selectedMockId": "mck_antifraud_approved",
                  "response": {
                    "status": 200,
                    "headers": { "Content-Type": "application/json" },
                    "body": { "riskScore": 12, "decision": "ALLOW", "source": "MOCK_PLATFORM" }
                  }
                }
            """.trimIndent().toByteArray()
            exchange.responseHeaders.add("Content-Type", "application/json")
            exchange.sendResponseHeaders(200, responseJson.size.toLong())
            exchange.responseBody.use { it.write(responseJson) }
        }
        mockApiServer.start()

        try {
            val props = MockPlatformProperties(
                enabled = true,
                baseUrl = "http://127.0.0.1:${mockApiServer.address.port}",
                apiKey = "kotlin-test-key",
                alwaysTryMock = true,
                fallbackMode = FallbackMode.MOCK_THEN_REAL
            )

            val restTemplate = RestTemplate().apply {
                interceptors.add(ScenarioRestClientInterceptor(props))
            }

            ScenarioContextHolder.setContext(ScenarioContext(scenarioId = "scn_checkout_pix", version = 1))
            val controller = PaymentController(restTemplate)
            val result = controller.processPayment(mapOf("clienteId" to "cli-1001", "valor" to 150.0))

            assertEquals("AUTHORIZED", result["paymentStatus"])
            val antifraud = result["antifraud"] as Map<*, *>
            assertEquals("ALLOW", antifraud["decision"])
            assertEquals("MOCK_PLATFORM", antifraud["source"])
        } finally {
            ScenarioContextHolder.clear()
            mockApiServer.stop(0)
        }
    }
}
