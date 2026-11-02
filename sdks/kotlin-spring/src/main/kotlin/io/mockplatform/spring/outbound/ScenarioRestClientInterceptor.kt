package io.mockplatform.spring.outbound

import com.fasterxml.jackson.databind.ObjectMapper
import io.mockplatform.spring.autoconfigure.FallbackMode
import io.mockplatform.spring.autoconfigure.MockPlatformProperties
import io.mockplatform.spring.context.ScenarioContextHolder
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpRequest
import org.springframework.http.HttpStatusCode
import org.springframework.http.client.ClientHttpRequestExecution
import org.springframework.http.client.ClientHttpRequestInterceptor
import org.springframework.http.client.ClientHttpResponse
import java.io.ByteArrayInputStream
import java.io.InputStream
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest as JavaHttpRequest
import java.net.http.HttpResponse as JavaHttpResponse

/**
 * Transparent Outbound Interceptor for Spring RestTemplate and RestClient.
 * Applications keep calling real URLs (e.g. https://payment.example.com/payments).
 * This interceptor:
 * 1. Enforces & propagates X-Scenario-Id from ScenarioContextHolder (even on REAL calls).
 * 2. Evaluates alwaysTryMock / alwaysTryMockBy eligibility.
 * 3. Queries the Golang Mock Platform API (/resolve) for Explicit or Dynamic match.
 * 4. Applies MOCK_ONLY, MOCK_THEN_REAL, or REAL_ONLY fallback policies.
 */
class ScenarioRestClientInterceptor(
    private val properties: MockPlatformProperties,
    private val objectMapper: ObjectMapper = ObjectMapper()
) : ClientHttpRequestInterceptor {

    private val httpClient = HttpClient.newBuilder().build()

    override fun intercept(
        request: HttpRequest,
        body: ByteArray,
        execution: ClientHttpRequestExecution
    ): ClientHttpResponse {
        val activeScenario = ScenarioContextHolder.getContext()

        // 1. Always propagate the authoritative X-Scenario-Id downstream (§6 & §7)
        if (activeScenario != null) {
            request.headers.set(ScenarioContextHolder.SCENARIO_HEADER, activeScenario.scenarioId)
        }

        // 2. Check REAL_ONLY mode
        if (!properties.enabled || properties.fallbackMode == FallbackMode.REAL_ONLY) {
            return execution.execute(request, body)
        }

        val host = request.uri.host ?: ""
        val method = request.method.name()
        val path = request.uri.path ?: "/"
        val integrationId = properties.integrations["$host:$method:$path"]

        // 3. Determine whether this outbound request should try the Mock Platform
        val hasScenarioBinding = activeScenario?.bindings?.containsKey(integrationId) == true
        val eligibleByHost = properties.alwaysTryMock ||
            properties.alwaysTryMockBy.any { it.equals(host, ignoreCase = true) }

        if (!hasScenarioBinding && !eligibleByHost && activeScenario == null) {
            return execution.execute(request, body)
        }

        val explicitMockId = if (hasScenarioBinding) {
            activeScenario?.bindings?.get(integrationId)?.mockId
        } else null

        // 4. Call Mock Platform /resolve
        return try {
            val resolved = callMockPlatformResolve(
                scenarioId = activeScenario?.scenarioId,
                scenarioVersion = activeScenario?.version,
                integrationId = integrationId,
                explicitMockId = explicitMockId,
                request = request,
                body = body
            )

            if (resolved != null && resolved.matched && resolved.response != null) {
                SyntheticMockHttpResponse(
                    statusCode = resolved.response.status,
                    headersMap = resolved.response.headers,
                    bodyBytes = objectMapper.writeValueAsBytes(resolved.response.body ?: emptyMap<String, Any>())
                )
            } else {
                handleNoMatchFallback(request, body, execution, explicitMockId != null)
            }
        } catch (ex: Exception) {
            // §34 Failure Modes: If Explicit Mock or MOCK_ONLY -> fail; if MOCK_THEN_REAL -> call Real API
            if (explicitMockId != null || properties.fallbackMode == FallbackMode.MOCK_ONLY) {
                throw IllegalStateException("Mock Platform resolution failed in strict mode: ${ex.message}", ex)
            }
            execution.execute(request, body)
        }
    }

    private fun handleNoMatchFallback(
        request: HttpRequest,
        body: ByteArray,
        execution: ClientHttpRequestExecution,
        wasExplicit: Boolean
    ): ClientHttpResponse {
        if (wasExplicit || properties.fallbackMode == FallbackMode.MOCK_ONLY) {
            throw IllegalStateException(
                "No active mock matched outbound call ${request.method} ${request.uri} under policy ${properties.fallbackMode}"
            )
        }
        return execution.execute(request, body)
    }

    private fun callMockPlatformResolve(
        scenarioId: String?,
        scenarioVersion: Int?,
        integrationId: String?,
        explicitMockId: String?,
        request: HttpRequest,
        body: ByteArray
    ): ResolveApiResponse? {
        val payload = mapOf(
            "scenarioId" to scenarioId,
            "scenarioVersion" to scenarioVersion,
            "integrationId" to integrationId,
            "explicitMockId" to explicitMockId,
            "request" to mapOf(
                "host" to request.uri.host,
                "method" to request.method.name(),
                "path" to request.uri.path,
                "headers" to request.headers.toSingleValueMap(),
                "body" to runCatching { objectMapper.readValue(body, Map::class.java) }.getOrNull()
            )
        )

        val reqJson = objectMapper.writeValueAsString(payload)
        val httpReq = JavaHttpRequest.newBuilder()
            .uri(URI.create("${properties.baseUrl.trimEnd('/')}/resolve"))
            .header("Content-Type", "application/json")
            .header("X-API-Key", properties.apiKey)
            .POST(JavaHttpRequest.BodyPublishers.ofString(reqJson))
            .build()

        val resp = httpClient.send(httpReq, JavaHttpResponse.BodyHandlers.ofString())
        if (resp.statusCode() != 200) return null
        return objectMapper.readValue(resp.body(), ResolveApiResponse::class.java)
    }
}

data class ResolveApiResponse(
    val matched: Boolean = false,
    val selectedMockId: String? = null,
    val response: ResolvedHttpPayload? = null
)

data class ResolvedHttpPayload(
    val status: Int = 200,
    val headers: Map<String, String> = emptyMap(),
    val body: Any? = null
)

class SyntheticMockHttpResponse(
    private val statusCode: Int,
    private val headersMap: Map<String, String>,
    private val bodyBytes: ByteArray
) : ClientHttpResponse {
    override fun getStatusCode(): HttpStatusCode = HttpStatusCode.valueOf(statusCode)
    override fun getStatusText(): String = "MOCK_RESOLVED"
    override fun close() {}
    override fun getBody(): InputStream = ByteArrayInputStream(bodyBytes)
    override fun getHeaders(): HttpHeaders = HttpHeaders().apply {
        headersMap.forEach { (k, v) -> add(k, v) }
        add("X-Mock-Platform-Resolved", "true")
    }
}
