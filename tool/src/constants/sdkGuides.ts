import type { SdkLanguage } from '../types';

export interface SdkGuideDefinition {
  title: string;
  subtitle: string;
  sdkArtifact: string;
  sdkPackage: string;
  contextMechanism: string;
  httpInterceptor: string;
  installTitle: string;
  installCode: string;
  configTitle: string;
  configCode: string;
  usageTitle: string;
  usageCode: string;
}

export function buildSdkGuides(activeScenId: string): Record<SdkLanguage, SdkGuideDefinition> {
  return {
    KOTLIN: {
      title: 'Kotlin — Spring Boot 3 (RestClient / WebClient + Coroutines)',
      subtitle:
        'Adicione o starter io.mockplatform:scenario-mock-kotlin-spring-sdk no build.gradle.kts para interceptar chamadas HTTP sem alterar as URLs reais das APIs externas.',
      sdkArtifact: 'implementation("io.mockplatform:scenario-mock-kotlin-spring-sdk:1.4.0")',
      sdkPackage: 'io.mockplatform.spring.*',
      contextMechanism: 'ScenarioInboundFilter + ScenarioContextHolder (ThreadLocal / CoroutineContext)',
      httpInterceptor:
        'ScenarioRestClientInterceptor (RestClient / RestTemplate) & ScenarioMockExchangeFilter (WebClient)',
      installTitle: '1. Adicionar o SDK nas Dependências (build.gradle.kts / pom.xml)',
      installCode: `// ============================================================================
// Opção A: Gradle Kotlin DSL (build.gradle.kts)
// ============================================================================
plugins {
    kotlin("jvm") version "1.9.24"
    kotlin("plugin.spring") version "1.9.24"
    id("org.springframework.boot") version "3.3.2"
    id("io.spring.dependency-management") version "1.1.6"
}

repositories {
    mavenCentral()
}

dependencies {
    // 👉 1. DEPENDÊNCIA DO SDK SCENARIO MOCK (AutoConfiguration + Interceptors HTTP)
    implementation("io.mockplatform:scenario-mock-kotlin-spring-sdk:1.4.0")

    // Dependências padrão da aplicação Spring Boot
    implementation("org.springframework.boot:spring-boot-starter-web")
    implementation("org.springframework.boot:spring-boot-starter-webflux")
    implementation("com.fasterxml.jackson.module:jackson-module-kotlin")
}

// ============================================================================
// Opção B: Maven (pom.xml)
// ============================================================================
/*
<dependency>
    <groupId>io.mockplatform</groupId>
    <artifactId>scenario-mock-kotlin-spring-sdk</artifactId>
    <version>1.4.0</version>
</dependency>
*/`,
      configTitle: '2. Configuração do SDK (application.yml + Registro no RestClient / WebClient)',
      configCode: `# src/main/resources/application.yml
mock:
  platform:
    enabled: true
    base-url: "http://localhost:3000/api"
    api-key: "dev-sdk-key"
    fallback-mode: MOCK_THEN_REAL      # MOCK_THEN_REAL | MOCK_ONLY | REAL_ONLY
    always-try-mock: false             # se false, só consulta mock quando houver X-Scenario-Id
    always-try-mock-by:
      - "pdf-service.example.com"
      - "payment.example.com"

// src/main/kotlin/com/example/checkout/config/ScenarioMockConfig.kt
package com.example.checkout.config

// 👉 Classes importadas diretamente da dependência io.mockplatform:scenario-mock-kotlin-spring-sdk
import io.mockplatform.spring.autoconfigure.MockPlatformAutoConfiguration
import io.mockplatform.spring.inbound.ScenarioInboundFilter
import io.mockplatform.spring.outbound.ScenarioRestClientInterceptor
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.context.annotation.Import
import org.springframework.web.client.RestClient

@Configuration
@Import(MockPlatformAutoConfiguration::class)
class ScenarioMockConfig(
    private val scenarioRestClientInterceptor: ScenarioRestClientInterceptor
) {
    // O ScenarioInboundFilter já é registrado automaticamente pelo SDK para capturar X-Scenario-Id.
    // Basta plugar o ScenarioRestClientInterceptor do SDK no seu RestClient:
    @Bean
    fun externalApiRestClient(builder: RestClient.Builder): RestClient {
        return builder
            .requestInterceptor(scenarioRestClientInterceptor) // <-- Interceptor do SDK Scenario Mock
            .build()
    }
}`,
      usageTitle: '3. Como Usar no Código da Aplicação (Sem Alterar URLs de Produção)',
      usageCode: `package com.example.checkout.service

import io.mockplatform.spring.context.ScenarioContextHolder
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.web.client.RestClient
import org.springframework.web.client.body

@Service
class CheckoutService(
    private val externalApiRestClient: RestClient // RestClient instrumentado pelo SDK
) {
    private val log = LoggerFactory.getLogger(CheckoutService::class.java)

    fun processCheckout(request: CheckoutRequest): CheckoutReceipt {
        // Opcional: consultar qual X-Scenario-Id está ativo no contexto atual do SDK
        val currentScenario = ScenarioContextHolder.getContext()?.scenarioId ?: "NONE (REAL_API)"
        log.info("Executando checkout com X-Scenario-Id={}", currentScenario)

        // 1. Chamada para Payment API (se NÃO estiver no cenário, o SDK encaminha para a API Real)
        val payment = externalApiRestClient.post()
            .uri("https://payment.example.com/payments?channel=MOBILE&region=BR")
            .header("X-Client-Type", request.clientTier)
            .body(
                mapOf(
                    "customerId" to request.customerId,
                    "amount" to request.amount,
                    "currency" to "BRL"
                )
            )
            .retrieve()
            .body<PaymentResponse>()!!

        // 2. Chamada para PDF Generator API
        // No cenário "${activeScenId}", o ScenarioRestClientInterceptor do SDK intercepta esta chamada
        // e retorna o mock configurado (ex: HTTP 500 PDF_GENERATION_FAILED) sem chamar o serviço real!
        val pdfReceipt = externalApiRestClient.post()
            .uri("https://pdf-service.example.com/v1/pdf/generate")
            .body(
                mapOf(
                    "paymentId" to payment.id,
                    "customerId" to request.customerId,
                    "template" to "RECEIPT_PDF"
                )
            )
            .retrieve()
            .body<PdfReceiptResponse>()!!

        return CheckoutReceipt(paymentId = payment.id, pdfUrl = pdfReceipt.url)
    }
}`,
    },
    JAVA: {
      title: 'Java 21 — Spring Boot 3 (RestTemplate / RestClient / OpenFeign)',
      subtitle:
        'Captura o X-Scenario-Id via OncePerRequestFilter (ThreadLocal seguro) e intercepta chamadas HTTP em RestTemplate, RestClient ou clientes Feign.',
      sdkArtifact: '<artifactId>scenario-mock-java-spring-sdk</artifactId>',
      sdkPackage: 'io.mockplatform.spring.*',
      contextMechanism: 'OncePerRequestFilter + ScenarioContextHolder (ThreadLocal)',
      httpInterceptor: 'ScenarioRestClientInterceptor / ScenarioFeignInterceptor',
      installTitle: '1. Adicionar o SDK nas Dependências (pom.xml / build.gradle)',
      installCode: `<!-- ========================================================================== -->
<!-- Opção A: Maven (pom.xml)                                                   -->
<!-- ========================================================================== -->
<dependencies>
    <!-- 👉 1. DEPENDÊNCIA OFICIAL DO SDK SCENARIO MOCK PARA JAVA + SPRING -->
    <dependency>
        <groupId>io.mockplatform</groupId>
        <artifactId>scenario-mock-java-spring-sdk</artifactId>
        <version>1.4.0</version>
    </dependency>

    <!-- Dependências padrão Spring Boot / OpenFeign -->
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-web</artifactId>
    </dependency>
</dependencies>

// ============================================================================
// Opção B: Gradle Groovy / Kotlin (build.gradle)
// ============================================================================
// implementation("io.mockplatform:scenario-mock-java-spring-sdk:1.4.0")`,
      configTitle: '2. Configuração do RestClient / OpenFeign no Spring Boot',
      configCode: `package com.example.checkout.config;

import io.mockplatform.spring.ScenarioFeignInterceptor;
import io.mockplatform.spring.ScenarioRestClientInterceptor;
import io.mockplatform.spring.MockPlatformProperties;
import io.mockplatform.spring.FallbackMode;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

import java.util.List;

@Configuration
public class HttpClientConfig {

    @Bean
    public MockPlatformProperties mockPlatformProperties() {
        return new MockPlatformProperties(
            true,
            "http://localhost:3000/api",
            "dev-sdk-key",
            false,
            List.of("pdf-service.example.com", "payment.example.com"),
            FallbackMode.MOCK_THEN_REAL
        );
    }

    @Bean
    public RestClient externalRestClient(MockPlatformProperties props) {
        return RestClient.builder()
            // O Interceptor do SDK extrai Host, Method, Path, Query, Headers e Body (JSON/XML)
            // e verifica se o cenário ativo possui mock antes de abrir conexão real
            .requestInterceptor(new ScenarioRestClientInterceptor(props))
            .build();
    }
}`,
      usageTitle: '3. Como Usar no Service (Código Limpo sem Condicionais de Teste)',
      usageCode: `package com.example.checkout.service;

import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import java.util.Map;

@Service
public class PaymentOrchestratorService {

    private final RestClient restClient;

    public PaymentOrchestratorService(RestClient externalRestClient) {
        this.restClient = externalRestClient;
    }

    public ReceiptDto executePaymentFlow(String customerId, double amount) {
        // 1. Segue para a API Real se não estiver mockada no cenário
        PaymentDto payment = restClient.post()
            .uri("https://payment.example.com/payments?channel=MOBILE&region=BR")
            .header("X-Client-Type", "premium")
            .body(Map.of("customerId", customerId, "amount", amount, "currency", "BRL"))
            .retrieve()
            .body(PaymentDto.class);

        // 2. Interceptado pelo SDK quando X-Scenario-Id = "${activeScenId}"
        return restClient.post()
            .uri("https://pdf-service.example.com/v1/pdf/generate")
            .body(Map.of("paymentId", payment.id(), "customerId", customerId))
            .retrieve()
            .body(ReceiptDto.class);
    }
}`,
    },
    GO: {
      title: 'Golang — net/http RoundTripper & Context Middleware',
      subtitle:
        'Implementa http.RoundTripper nativo da standard library. Qualquer http.Client da aplicação passa a resolver mocks por cenário de forma transparente.',
      sdkArtifact: 'go get github.com/mockplatform/sdk-go@v1.4.0',
      sdkPackage: 'github.com/mockplatform/sdk-go',
      contextMechanism: 'context.Context (InboundMiddleware)',
      httpInterceptor: 'http.RoundTripper customizado (OutboundTransport)',
      installTitle: '1. Adicionar o SDK no go.mod (Go Modules)',
      installCode: `# 1. Instale o módulo do SDK no seu projeto Go:
go get github.com/mockplatform/sdk-go@v1.4.0

# 2. No seu arquivo go.mod ficará registrado:
module github.com/example/checkout-service

go 1.22

require (
    github.com/mockplatform/sdk-go v1.4.0 // 👉 SDK Scenario Mock
)`,
      configTitle: '2. Configuração do Middleware Inbound e http.Client',
      configCode: `package main

import (
	"net/http"
	"time"

	mockplatform "github.com/mockplatform/sdk-go"
)

func main() {
	// 1. Configura o OutboundTransport (RoundTripper) do SDK apontando para o Control Plane
	sdkTransport := mockplatform.NewOutboundTransport(mockplatform.SDKConfig{
		PlatformURL:     "http://localhost:3000/api",
		APIKey:          "dev-sdk-key",
		Fallback:        mockplatform.FallbackMockThenReal, // MOCK_THEN_REAL | MOCK_ONLY | REAL_ONLY
		AlwaysTryMock:   false,
		AlwaysTryMockBy: []string{"pdf-service.example.com", "payment.example.com"},
		BaseTransport:   http.DefaultTransport,
	})

	// 2. Cria um *http.Client cujo Transport é o RoundTripper do SDK
	httpClient := &http.Client{
		Transport: sdkTransport,
		Timeout:   10 * time.Second,
	}

	mux := http.NewServeMux()
	mux.HandleFunc("POST /checkout", makeCheckoutHandler(httpClient))

	// 3. O InboundMiddleware captura X-Scenario-Id na entrada e injeta no req.Context()
	http.ListenAndServe(":8080", mockplatform.InboundMiddleware(mux))
}`,
      usageTitle: '3. Como Usar nas Chamadas HTTP (Propagando ctx)',
      usageCode: `package main

import (
	"bytes"
	"io"
	"net/http"
)

func makeCheckoutHandler(httpClient *http.Client) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context() // Contém o X-Scenario-Id capturado pelo mockplatform.InboundMiddleware

		// O código de negócio usa a URL real de produção:
		payload := []byte(\`{"customerId":"123","amount":459.90,"currency":"BRL","template":"RECEIPT_PDF"}\`)
		req, _ := http.NewRequestWithContext(
			ctx,
			http.MethodPost,
			"https://pdf-service.example.com/v1/pdf/generate",
			bytes.NewReader(payload),
		)
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Client-Type", "premium")

		// O OutboundTransport do SDK intercepta a chamada:
		// - Se o cenário "${activeScenId}" tiver mock para pdf.generate, retorna o http.Response simulado!
		// - Caso contrário, executa o http.DefaultTransport para a API real.
		resp, err := httpClient.Do(req)
		if err != nil {
			http.Error(w, err.Error(), http.StatusBadGateway)
			return
		}
		defer resp.Body.Close()

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(resp.StatusCode)
		io.Copy(w, resp.Body)
	}
}`,
    },
    NODE: {
      title: 'Node.js / TypeScript — Express, Fastify, Restify (Axios & Fetch)',
      subtitle:
        'Usa AsyncLocalStorage nativo do Node.js para propagar o X-Scenario-Id sem precisar passar parâmetros extras pelas funções, interceptando Axios ou global fetch.',
      sdkArtifact: 'npm install @mockplatform/sdk-node',
      sdkPackage: '@mockplatform/sdk-node',
      contextMechanism: 'node:async_hooks (AsyncLocalStorage)',
      httpInterceptor: 'createMockAwareFetch / Axios Interceptor',
      installTitle: '1. Adicionar o SDK no package.json (npm / pnpm / yarn)',
      installCode: `# 1. Instale o pacote oficial do SDK no seu serviço Node.js / TypeScript:
npm install @mockplatform/sdk-node axios

# 2. No seu package.json ficará registrado:
{
  "name": "checkout-service",
  "dependencies": {
    "@mockplatform/sdk-node": "^1.4.0",
    "axios": "^1.7.0",
    "express": "^4.19.2"
  }
}`,
      configTitle: '2. Configuração do Middleware e Fetch / Axios Wrapper',
      configCode: `import express from 'express';
import {
  createScenarioInboundMiddleware,
  createMockAwareFetch,
  type MockSDKOptions,
} from '@mockplatform/sdk-node';

// 1. Configuração do SDK
const sdkOptions: MockSDKOptions = {
  platformUrl: process.env.SCENARIO_MOCK_URL ?? 'http://localhost:3000/api',
  apiKey: 'dev-sdk-key',
  fallbackMode: 'MOCK_THEN_REAL', // 'MOCK_THEN_REAL' | 'MOCK_ONLY' | 'REAL_ONLY'
  alwaysTryMock: false,
  alwaysTryMockBy: ['pdf-service.example.com', 'payment.example.com'],
};

// 2. Cria o fetch instrumentado pelo SDK (ou substitui globalThis.fetch)
export const sdkFetch = createMockAwareFetch(sdkOptions);

const app = express();
app.use(express.json());

// 3. Middleware inbound que lê X-Scenario-Id e salva no AsyncLocalStorage
app.use(createScenarioInboundMiddleware(sdkOptions));`,
      usageTitle: '3. Como Usar nos Services TypeScript',
      usageCode: `import { sdkFetch } from './config/httpClient';

export async function processCustomerCheckout(input: {
  customerId: string;
  amount: number;
  currency: string;
}) {
  // 1. Chamada normal para a API de Pagamentos
  // Se payment.create NÃO estiver no cenário, vai direto para a API real:
  const paymentRes = await sdkFetch(
    'https://payment.example.com/payments?channel=MOBILE&region=BR',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Type': 'premium',
      },
      body: JSON.stringify({
        customerId: input.customerId,
        amount: input.amount,
        currency: input.currency,
        paymentMethod: { type: 'CREDIT_CARD', installments: 3 },
      }),
    }
  );
  const paymentData = await paymentRes.json();

  // 2. Chamada para o Gerador de PDF
  // Quando o header X-Scenario-Id: "${activeScenId}" está presente,
  // o SDK resolve o mock no Control Plane e retorna o status/body configurado:
  const pdfRes = await sdkFetch(
    'https://pdf-service.example.com/v1/pdf/generate',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paymentId: paymentData.transactionId,
        customerId: input.customerId,
        template: 'RECEIPT_PDF',
      }),
    }
  );

  return {
    payment: paymentData,
    receiptPdf: await pdfRes.json(),
  };
}`,
    },
    PYTHON: {
      title: 'Python — FastAPI / Flask (HTTPX & Requests)',
      subtitle:
        'Propaga X-Scenario-Id automaticamente via contextvars (compatível com async/await no FastAPI) e intercepta chamadas via Custom Transport no HTTPX ou Session Adapter no Requests.',
      sdkArtifact: 'pip install mockplatform-sdk',
      sdkPackage: 'mockplatform_sdk',
      contextMechanism: 'contextvars.ContextVar (ASGI Middleware)',
      httpInterceptor: 'httpx.AsyncBaseTransport / requests.adapters.HTTPAdapter',
      installTitle: '1. Adicionar o SDK nas Dependências (requirements.txt / pyproject.toml)',
      installCode: `# 1. Instale via pip ou poetry:
pip install mockplatform-sdk httpx fastapi

# 2. No seu requirements.txt:
mockplatform-sdk==1.4.0   # 👉 SDK Oficial Scenario Mock para Python
httpx==0.27.0
fastapi==0.112.0`,
      configTitle: '2. Configuração no FastAPI + HTTPX AsyncClient',
      configCode: `from fastapi import FastAPI
import httpx
from mockplatform_sdk import ScenarioMockSDK, FallbackMode
from mockplatform_sdk.fastapi import ScenarioContextMiddleware
from mockplatform_sdk.httpx import ScenarioMockAsyncTransport

app = FastAPI()

# 1. Inicializa o SDK
sdk = ScenarioMockSDK(
    control_plane_url="http://localhost:3000/api",
    fallback_mode=FallbackMode.MOCK_THEN_REAL,
    always_try_mock=False,
    always_try_mock_by=["pdf-service.example.com", "payment.example.com"],
)

# 2. Middleware ASGI captura X-Scenario-Id na entrada e fixa na ContextVar
app.add_middleware(ScenarioContextMiddleware, sdk=sdk)

# 3. Cliente HTTPX com Transport instrumentado pelo SDK
http_client = httpx.AsyncClient(
    transport=ScenarioMockAsyncTransport(sdk=sdk, wrapped=httpx.AsyncHTTPTransport())
)`,
      usageTitle: '3. Como Usar nas Rotas / Services Python',
      usageCode: `@app.post("/checkout")
async def checkout_endpoint(payload: dict):
    # 1. Chamada para Payment Service (segue para API real se não estiver no cenário)
    payment_resp = await http_client.post(
        "https://payment.example.com/payments",
        params={"channel": "MOBILE", "region": "BR"},
        headers={"X-Client-Type": "premium"},
        json={
            "customerId": payload["customerId"],
            "amount": payload["amount"],
            "currency": "BRL",
        },
    )
    payment_data = payment_resp.json()

    # 2. Chamada para PDF Service (interceptada pelo SDK no cenário "${activeScenId}")
    pdf_resp = await http_client.post(
        "https://pdf-service.example.com/v1/pdf/generate",
        json={
            "paymentId": payment_data.get("transactionId"),
            "customerId": payload["customerId"],
            "template": "RECEIPT_PDF",
        },
    )

    return {
        "paymentStatus": payment_resp.status_code,
        "pdfStatus": pdf_resp.status_code,
        "pdfBody": pdf_resp.json(),
    }`,
    },
  };
}

export function buildScenarioCurlCommand(activeScenId: string): string {
  return `curl -X POST http://localhost:8080/checkout \\
  -H "Content-Type: application/json" \\
  -H "X-Scenario-Id: ${activeScenId}" \\
  -H "X-Client-Type: premium" \\
  -d '{
    "customerId": "123",
    "amount": 459.90,
    "currency": "BRL",
    "paymentMethod": {
      "type": "CREDIT_CARD",
      "installments": 3
    }
  }'`;
}
