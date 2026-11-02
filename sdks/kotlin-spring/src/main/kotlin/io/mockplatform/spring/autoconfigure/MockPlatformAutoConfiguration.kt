package io.mockplatform.spring.autoconfigure

import io.mockplatform.spring.context.ScenarioContext
import io.mockplatform.spring.inbound.ScenarioInboundFilter
import io.mockplatform.spring.outbound.ScenarioRestClientInterceptor
import org.springframework.boot.autoconfigure.AutoConfiguration
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean

enum class FallbackMode {
    MOCK_ONLY,
    MOCK_THEN_REAL,
    REAL_ONLY
}

@ConfigurationProperties(prefix = "mock.platform")
data class MockPlatformProperties(
    val enabled: Boolean = true,
    val baseUrl: String = "http://localhost:8080",
    val apiKey: String = "dev-sdk-key",
    val alwaysTryMock: Boolean = false,
    val alwaysTryMockBy: List<String> = emptyList(),
    val fallbackMode: FallbackMode = FallbackMode.MOCK_THEN_REAL,
    val integrations: Map<String, String> = emptyMap()
)

@AutoConfiguration
@EnableConfigurationProperties(MockPlatformProperties::class)
@ConditionalOnProperty(prefix = "mock.platform", name = ["enabled"], havingValue = "true", matchIfMissing = true)
class MockPlatformAutoConfiguration {

    @Bean
    fun scenarioInboundFilter(properties: MockPlatformProperties): ScenarioInboundFilter {
        return ScenarioInboundFilter { scenarioId ->
            // Loads scenario metadata & bindings from Mock API
            ScenarioContext(scenarioId = scenarioId, version = 1)
        }
    }

    @Bean
    fun scenarioRestClientInterceptor(properties: MockPlatformProperties): ScenarioRestClientInterceptor {
        return ScenarioRestClientInterceptor(properties)
    }
}
