# Scenario Mock SDK — Go `net/http` (`github.com/org/scenario-mock-platform/sdks/go-http`)

SDK oficial em **Go** para captura de contexto inbound (`InboundScenarioMiddleware`) e interceptação de chamadas HTTP outbound via `http.RoundTripper` (`OutboundInterceptTransport`).

Zero dependências externas — construído 100% sobre a biblioteca padrão `net/http` do Go.

---

## Instalação

```bash
go get github.com/org/scenario-mock-platform/sdks/go-http
```

---

## Como Configurar na Sua API Go

```go
package main

import (
	"bytes"
	"encoding/json"
	"net/http"

	mockhttp "github.com/org/scenario-mock-platform/sdks/go-http"
)

func main() {
	cfg := mockhttp.Config{
		MockEngineURL: "http://localhost:8080",
		TelemetryURL:  "http://localhost:3000/api/studio/executions",
		ServiceName:   "order-api",
		ProjectID:     "prj_pedidos",
		FailOpen:      true,
	}

	// 1. Cliente HTTP instrumentado com o RoundTripper Outbound do SDK
	httpClient := &http.Client{
		Transport: mockhttp.NewOutboundInterceptTransport(cfg, http.DefaultTransport),
	}

	mux := http.NewServeMux()
	mux.HandleFunc("POST /orders", func(w http.ResponseWriter, r *http.Request) {
		// Importante: passar r.Context() na chamada outbound para propagar o cenário e gravar o passo
		payload, _ := json.Marshal(map[string]any{"orderId": "ord-123", "metodo": "PIX"})
		req, _ := http.NewRequestWithContext(
			r.Context(),
			http.MethodPost,
			"https://api.pagamentos.internal/v1/payments/authorize",
			bytes.NewReader(payload),
		)
		req.Header.Set("Content-Type", "application/json")

		resp, err := httpClient.Do(req)
		if err != nil {
			http.Error(w, err.Error(), http.StatusBadGateway)
			return
		}
		defer resp.Body.Close()

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(resp.StatusCode)
	})

	// 2. Envolve o handler HTTP com o middleware Inbound do SDK
	handler := mockhttp.InboundScenarioMiddleware(cfg, mux)
	http.ListenAndServe(":8090", handler)
}
```

---

## Fluxo de Funcionamento

1. **`InboundScenarioMiddleware`**:
   - Extrai o header `x-mock-scenario-id` da requisição recebida.
   - Injeta um `ScenarioExecutionContext` no `r.Context()` da requisição.
   - Ao término do handler, envia assincronamente o relatório de execução (requisição inbound + lista de chamadas outbound `MOCKED` e `REAL_PASSTHROUGH`) para `TelemetryURL`.
2. **`OutboundInterceptTransport`**:
   - Intercepta cada chamada `httpClient.Do(req)`.
   - Quando há um cenário ativo no `req.Context()`, consulta `POST /resolve` no Mock Engine.
   - Se houver match (`matched: true`), constrói e devolve um `*http.Response` sintético sem tocar na rede real.
   - Se não houver match (`matched: false`), delega ao `BaseTransport` (`http.DefaultTransport`) e registra a chamada real.

---

## Executando os Testes

```bash
cd sdks/go-http
go test -v ./...
```
