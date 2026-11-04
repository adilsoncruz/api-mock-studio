package com.demo.proxyconsumer;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

/**
 * Standard Spring Boot application without ANY SDK.
 * JVM routes all outbound RestTemplate calls via -Dhttp.proxyHost and -Dhttp.proxyPort.
 */
@SpringBootApplication
@RestController
public class ProxyConsumerApplication {

    public static void main(String[] args) {
        SpringApplication.run(ProxyConsumerApplication.class, args);
    }

    @Value("${payment.service.url:http://payment-service:8082/v1/payments/authorize}")
    private String paymentServiceUrl;

    @Bean
    public RestTemplate restTemplate() {
        return new RestTemplate();
    }

    @PostMapping("/checkout")
    public ResponseEntity<?> checkout(
            @RequestHeader(value = "X-Scenario-Id", required = false) String scenarioId,
            RestTemplate restTemplate
    ) {
        System.out.println("[Java Spring Consumer] /checkout invoked with scenario: " + scenarioId);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (scenarioId != null && !scenarioId.isBlank()) {
            headers.set("X-Scenario-Id", scenarioId);
        }

        Map<String, Object> paymentRequest = Map.of(
                "orderId", "order_java_404",
                "amount", 1250.00,
                "currency", "BRL"
        );

        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(paymentRequest, headers);

        // Standard RestTemplate call: the JVM automatically routes this through Mock Proxy!
        Map<?, ?> paymentResult = restTemplate.postForObject(paymentServiceUrl, entity, Map.class);

        return ResponseEntity.ok(Map.of(
                "checkoutStatus", "COMPLETED",
                "language", "Java 21 (Spring Boot - Zero SDK)",
                "paymentDetails", paymentResult != null ? paymentResult : Map.of()
        ));
    }
}
