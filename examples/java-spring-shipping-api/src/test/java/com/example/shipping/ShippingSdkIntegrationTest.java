package com.example.shipping;

import feign.Request;
import feign.RequestTemplate;
import feign.Response;
import io.mockplatform.spring.ScenarioFeignInterceptor;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

public class ShippingSdkIntegrationTest {

    @AfterEach
    void cleanup() {
        ScenarioFeignInterceptor.clear();
    }

    @Test
    void shouldPropagateScenarioHeaderAndBuildSyntheticMockResponse() {
        ScenarioFeignInterceptor interceptor = new ScenarioFeignInterceptor(
                (request, options) -> null,
                true,
                List.of("api.correios.internal"),
                "MOCK_THEN_REAL"
        );

        // 1. Define o X-Scenario-Id recebido na request de entrada
        ScenarioFeignInterceptor.setScenarioId("scn_checkout_pix");

        // 2. Verifica que o interceptor aplica o header X-Scenario-Id no RequestTemplate do Feign
        RequestTemplate template = new RequestTemplate();
        interceptor.apply(template);

        assertTrue(template.headers().containsKey(ScenarioFeignInterceptor.SCENARIO_HEADER));
        assertEquals(
                List.of("scn_checkout_pix"),
                template.headers().get(ScenarioFeignInterceptor.SCENARIO_HEADER)
        );

        // 3. Verifica a construção de resposta sintética quando o mock é resolvido pela API de Mock
        Request fakeReq = Request.create(
                Request.HttpMethod.POST,
                "https://api.correios.internal/v1/freight/quote",
                Collections.emptyMap(),
                new byte[0],
                StandardCharsets.UTF_8,
                null
        );

        Response syntheticResp = interceptor.buildSyntheticResponse(
                fakeReq,
                200,
                "{\"carrier\":\"SEDEX\",\"price\":18.90,\"mocked\":true}"
        );

        assertEquals(200, syntheticResp.status());
        assertEquals(
                List.of("DirectResponseEngine"),
                syntheticResp.headers().get("x-mock-platform-engine")
        );
    }
}
