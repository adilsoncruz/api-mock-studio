package main

import (
	"bytes"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
)

func main() {
	paymentURL := os.Getenv("PAYMENT_SERVICE_URL")
	if paymentURL == "" {
		paymentURL = "http://payment-service:8082/v1/payments/authorize"
	}

	http.HandleFunc("/checkout", func(w http.ResponseWriter, r *http.Request) {
		scenarioID := r.Header.Get("X-Scenario-Id")
		log.Printf("[Go Consumer] Handling /checkout (X-Scenario-Id: %q)", scenarioID)

		// 1. Prepare outbound payment request
		paymentPayload := map[string]interface{}{
			"orderId":  "order_go_101",
			"amount":   250.75,
			"currency": "BRL",
		}
		bodyBytes, _ := json.Marshal(paymentPayload)

		outReq, err := http.NewRequestWithContext(r.Context(), http.MethodPost, paymentURL, bytes.NewReader(bodyBytes))
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		outReq.Header.Set("Content-Type", "application/json")
		if scenarioID != "" {
			outReq.Header.Set("X-Scenario-Id", scenarioID)
		}

		// 2. Execute call: http.DefaultClient uses HTTP_PROXY environment variable automatically!
		resp, err := http.DefaultClient.Do(outReq)
		if err != nil {
			http.Error(w, "Payment call failed: "+err.Error(), http.StatusBadGateway)
			return
		}
		defer resp.Body.Close()

		respBytes, _ := io.ReadAll(resp.Body)
		var paymentResp map[string]interface{}
		_ = json.Unmarshal(respBytes, &paymentResp)

		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"checkoutStatus": "COMPLETED",
			"language":       "Go",
			"paymentDetails": paymentResp,
		})
	})

	log.Println("[Go Consumer] Listening on :3000 (HTTP_PROXY:", os.Getenv("HTTP_PROXY"), ")")
	if err := http.ListenAndServe(":3000", nil); err != nil {
		log.Fatal(err)
	}
}
