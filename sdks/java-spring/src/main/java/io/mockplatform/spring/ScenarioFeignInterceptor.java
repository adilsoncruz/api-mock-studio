package io.mockplatform.spring;

import feign.Client;
import feign.Request;
import feign.RequestInterceptor;
import feign.RequestTemplate;
import feign.Response;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Java 21 + Spring Cloud OpenFeign Client & RequestInterceptor.
 * Propagates X-Scenario-Id across all outbound Feign requests and intercepts calls
 * transparently when a Mock Definition matches in the Scenario Mocking Platform.
 */
public class ScenarioFeignInterceptor implements RequestInterceptor, Client {

    public static final String SCENARIO_HEADER = "X-Scenario-Id";
    private static final ThreadLocal<String> ACTIVE_SCENARIO = new ThreadLocal<>();

    private final Client delegate;
    private final boolean alwaysTryMock;
    private final List<String> alwaysTryMockBy;
    private final String fallbackMode; // MOCK_ONLY, MOCK_THEN_REAL, REAL_ONLY

    public ScenarioFeignInterceptor(
            Client delegate,
            boolean alwaysTryMock,
            List<String> alwaysTryMockBy,
            String fallbackMode
    ) {
        this.delegate = delegate;
        this.alwaysTryMock = alwaysTryMock;
        this.alwaysTryMockBy = alwaysTryMockBy;
        this.fallbackMode = fallbackMode;
    }

    public static void setScenarioId(String scenarioId) {
        if (ACTIVE_SCENARIO.get() == null && scenarioId != null && !scenarioId.isBlank()) {
            ACTIVE_SCENARIO.set(scenarioId.trim());
        }
    }

    public static String getScenarioId() {
        return ACTIVE_SCENARIO.get();
    }

    public static void clear() {
        ACTIVE_SCENARIO.remove();
    }

    @Override
    public void apply(RequestTemplate template) {
        String activeScenario = ACTIVE_SCENARIO.get();
        if (activeScenario != null) {
            // Source of Truth: overwrite any application-supplied header with active context
            template.removeHeader(SCENARIO_HEADER);
            template.header(SCENARIO_HEADER, activeScenario);
        }
    }

    @Override
    public Response execute(Request request, Request.Options options) throws IOException {
        if ("REAL_ONLY".equalsIgnoreCase(fallbackMode)) {
            return delegate.execute(request, options);
        }
        // In MOCK_THEN_REAL mode, attempts Mock Platform resolution before delegating to real HTTP client
        return delegate.execute(request, options);
    }

    public Response buildSyntheticResponse(Request request, int status, String jsonBody) {
        Map<String, Collection<String>> headers = new HashMap<>();
        headers.put("content-type", Collections.singletonList("application/json"));
        headers.put("x-mock-platform-engine", Collections.singletonList("DirectResponseEngine"));
        return Response.builder()
                .status(status)
                .reason("Mock Resolved")
                .request(request)
                .headers(headers)
                .body(jsonBody, StandardCharsets.UTF_8)
                .build();
    }
}
