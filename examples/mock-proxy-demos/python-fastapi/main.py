import os
import requests
from fastapi import FastAPI, Header, Response

app = FastAPI(title="Python Consumer Demo (Mock Proxy)")

PAYMENT_SERVICE_URL = os.getenv(
    "PAYMENT_SERVICE_URL", "http://payment-service:8082/v1/payments/authorize"
)

@app.post("/checkout")
def checkout(x_scenario_id: str | None = Header(default=None, alias="X-Scenario-Id")):
    print(f"[Python Consumer] Checkout called with X-Scenario-Id: {x_scenario_id}")

    headers = {"Content-Type": "application/json"}
    if x_scenario_id:
        headers["X-Scenario-Id"] = x_scenario_id

    payload = {
        "orderId": "order_py_202",
        "amount": 399.90,
        "currency": "BRL"
    }

    # requests automatically honors HTTP_PROXY / HTTPS_PROXY environment variables
    resp = requests.post(PAYMENT_SERVICE_URL, json=payload, headers=headers, timeout=5)

    return {
        "checkoutStatus": "COMPLETED",
        "language": "Python (FastAPI + Requests)",
        "paymentDetails": resp.json() if resp.headers.get("content-type") == "application/json" else resp.text
    }

@app.get("/health")
def health():
    return {"status": "UP"}
