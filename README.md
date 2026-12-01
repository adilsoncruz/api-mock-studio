[![Go Version](https://img.shields.io/badge/Go-1.24-00ADD8?logo=go&logoColor=white)](proxy/go.mod) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE) [![Mode](https://img.shields.io/badge/Proxy-Ingress%20%2B%20Egress-10B981)](#architecture) [![Docker Image](https://img.shields.io/badge/Docker-GHCR-2496ED?logo=docker&logoColor=white)](https://ghcr.io/adilsoncruz/mock-proxy) [![Platform](https://img.shields.io/badge/Platform-Linux%20%7C%20macOS-lightgrey)](install.sh)

# Mock Proxy (Zero-SDK Transparent Proxy)

High-performance Go transparent proxy for **scenario-driven (`X-Scenario-Id`) and default route API mocking** across both inbound (Ingress) and outbound (Egress) traffic.

Built for product teams to simulate third-party integrations and distributed dependencies **without installing SDKs, provisioning databases, or waiting on infrastructure approvals**.

---

## Table of Contents

- [Key Features](#key-features)
- [Architecture](#architecture)
- [Quick Start](#quick-start)
- [Scenario-Driven Mocking (`X-Scenario-Id`)](#scenario-driven-mocking-x-scenario-id)
- [Mock Rule Specification](#mock-rule-specification)
- [Deployment & Environments](#deployment--environments)
- [Configuration Reference](#configuration-reference)
- [Development & Testing](#development--testing)
- [License](#license)

---

## Key Features

- **Zero-SDK Integration:** Works with Node.js, Java/Kotlin, Python, Go, C#, and PHP without adding libraries or changing application code.
- **Zero Database Overhead:** Stores rules in an atomic in-memory cache—no MongoDB, Redis, or DynamoDB required.
- **Full Ingress + Egress Coverage:** Wraps your process via Port-Shift Ingress (`:8080` / `:443`) and automatically injects `HTTP_PROXY`, TLS CA trust, and JVM proxy flags for outbound calls (`:8085`).
- **Scenario-Driven Testing:** Run concurrent happy-path, business-error, and timeout flows against the same endpoint using the `X-Scenario-Id` header.
- **Flexible Mock Sources:** Load definitions from local JSON/YAML files, auto-synced AWS SSM Parameter Store, or a central Studio Control Plane.
- **Zero-Overhead Production Bypass:** Set `MOCK_ENABLED=false` to skip the proxy completely and exec your application directly on its public port.

---

## Architecture

Mock Proxy encapsulates your application inside the same process or container using a **Port-Shift Ingress Wrapper**:

![Mock Proxy Architecture](docs/architecture-diagram.png)

1. **Ingress Proxy (`:8080` HTTP / `:443` HTTPS):** Listens on the service's public port. If an inbound route matches a mock, it responds immediately; otherwise, it forwards traffic to the internal application port (`:8081`).
2. **Application (`:8081`):** Runs unmodified while automatically receiving `PORT=8081`, `SERVER_PORT=8081`, `HTTP_PROXY`/`HTTPS_PROXY=http://127.0.0.1:8085`, CA certificate trust (`SSL_CERT_FILE`, `NODE_EXTRA_CA_CERTS`, `REQUESTS_CA_BUNDLE`, `CURL_CA_BUNDLE`), and JVM proxy flags (`JAVA_TOOL_OPTIONS`).
3. **Egress Forward Proxy (`:8085`):** Intercepts outbound HTTP/HTTPS calls to external APIs or internal microservices.

### Outbound Integration Interception

![Outbound Integration Mock Flow](docs/internal-integrations-mock.png)

- **Scenario Match (`X-Scenario-Id`):** When a request carries a scenario header, Egress serves the mock bound to that scenario.
- **Default Match (No Header):** Requests without `X-Scenario-Id` match rules where `scenarioId` is `""` or `"*"`.
- **Host Allowlist (`allowedHosts`):** Restricts outbound interception to explicitly allowed hosts or wildcards (e.g., `*.payments.com,api.bureau.com`); all other outbound traffic passes straight through to real endpoints.
- **Automatic Pass-Through:** If no active rule matches, the request is forwarded transparently to the real upstream service.

<details>
<summary><strong>Architectural Trade-off: Sidecar Wrapper vs. Centralized API Gateway</strong></summary>

In a mature enterprise platform, edge/inbound mocking is cleanly handled at an **API Gateway** or **Service Mesh** (Kong, Traefik, AWS API Gateway, Envoy/Istio). However, gateway-only mocking hits practical day-to-day constraints for engineering squads:

| Dimension | Centralized API Gateway / Mesh | Mock Proxy (Standalone Wrapper) |
| :--- | :--- | :--- |
| **Interception Scope** | **Ingress only.** Cannot intercept outbound (Egress) calls to third-party APIs. | **Ingress + Egress.** Intercepts both inbound requests and outbound HTTP/HTTPS calls. |
| **Team Autonomy** | Requires Cloud/Infra approval for plugins, gateway pipelines, or mesh policies. | **Full autonomy.** Runs locally or inside the service container with no extra infra. |
| **Local Parity** | Hard to replicate faithfully on `localhost`. | Identical behavior locally (`mock-proxy wrap`) and in Docker/Kubernetes. |
| **Operational Cost** | Extra gateway maintenance across dev/staging environments. | Single lightweight Go binary, zero database, file or AWS SSM config. |

> **Summary:** Mock Proxy acts as a tactical accelerator for end-to-end Ingress + Egress simulation. For purely inbound enterprise mocking at scale, it can coexist with or evolve toward API Gateway plugins.

</details>

---

## Quick Start

### 1. Install or Build

**Pre-built binary (Linux / macOS — amd64 & arm64):**

```bash
curl -fsSL https://raw.githubusercontent.com/adilsoncruz/api-mock-studio-standalone/main/install.sh | sh
```

**Or build from source (requires Go 1.24+):**

```bash
cd proxy
go build -o bin/mock-proxy ./cmd/mock-proxy
```

### 2. Wrap Your Application

Create a `mocks.json` file (see the [Scenario example](#multi-scenario-mocksjson) below) and launch your application through `mock-proxy wrap`:

```bash
# Node.js
mock-proxy wrap -f mocks.json -- npm run dev

# Java / Spring Boot
mock-proxy wrap -f mocks.json -- java -jar target/app.jar

# Python
mock-proxy wrap -f mocks.json -- uvicorn main:app --port 8081

# Go
mock-proxy wrap -f mocks.json -- ./bin/my-service
```

---

## Scenario-Driven Mocking (`X-Scenario-Id`)

Scenario-driven mocking lets teams test multiple outcomes (approval, business rejection, latency/timeout) **against the same endpoint** without code changes or test-data resets.

1. A client (automated test, frontend, `curl`, or upstream service) sends `X-Scenario-Id: <scenario_name>`.
2. **Ingress** captures the scenario context and forwards the request to your application.
3. When your application makes outbound calls through **Egress**, the proxy resolves and returns the mock matching that active scenario.

### Multi-Scenario `mocks.json`

```json
[
  {
    "id": "mock-payment-approved",
    "name": "Approved Payment",
    "scenarioId": "payment_approved",
    "method": "POST",
    "endpoint": "/v1/payments",
    "targetHost": "api.payments.example.com",
    "status": "ACTIVE",
    "response": {
      "status": 200,
      "headers": { "Content-Type": "application/json" },
      "body": "{\"status\":\"APPROVED\",\"authorizationCode\":\"AUTH_9876\"}"
    }
  },
  {
    "id": "mock-payment-insufficient-funds",
    "name": "Declined — Insufficient Funds",
    "scenarioId": "insufficient_funds",
    "method": "POST",
    "endpoint": "/v1/payments",
    "targetHost": "api.payments.example.com",
    "status": "ACTIVE",
    "response": {
      "status": 422,
      "headers": { "Content-Type": "application/json" },
      "body": "{\"code\":\"INSUFFICIENT_FUNDS\",\"message\":\"Insufficient balance in source account\"}"
    }
  },
  {
    "id": "mock-payment-timeout",
    "name": "Acquirer Gateway Timeout (504)",
    "scenarioId": "gateway_timeout",
    "method": "POST",
    "endpoint": "/v1/payments",
    "targetHost": "api.payments.example.com",
    "status": "ACTIVE",
    "response": {
      "status": 504,
      "headers": { "Content-Type": "application/json" },
      "body": "{\"error\":\"Gateway timeout while contacting acquirer\"}",
      "delayMs": 2000
    }
  },
  {
    "id": "mock-payment-default",
    "name": "Default Payment Fallback (No Scenario Header)",
    "scenarioId": "",
    "method": "POST",
    "endpoint": "/v1/payments",
    "targetHost": "api.payments.example.com",
    "status": "ACTIVE",
    "response": {
      "status": 200,
      "headers": { "Content-Type": "application/json" },
      "body": "{\"status\":\"APPROVED\",\"mode\":\"DEFAULT_OFFLINE_MOCK\"}"
    }
  }
]
```

### Triggering Scenarios

```bash
# Happy path
curl -X POST http://localhost:8080/checkout \
  -H "X-Scenario-Id: payment_approved" \
  -H "Content-Type: application/json" \
  -d '{"amount": 150.00}'

# Business error (422)
curl -X POST http://localhost:8080/checkout \
  -H "X-Scenario-Id: insufficient_funds" \
  -H "Content-Type: application/json" \
  -d '{"amount": 150.00}'

# Resilience / retry test (504 with 2s simulated latency)
curl -X POST http://localhost:8080/checkout \
  -H "X-Scenario-Id: gateway_timeout" \
  -H "Content-Type: application/json" \
  -d '{"amount": 150.00}'

# No scenario header -> serves default rule ("scenarioId": "")
curl -X POST http://localhost:8080/checkout \
  -H "Content-Type: application/json" \
  -d '{"amount": 150.00}'
```

---

## Mock Rule Specification

In addition to matching by `scenarioId`, `method`, `endpoint`, and `targetHost`, rules support `priority` ordering and advanced conditional evaluation via `matchingGroups`.

### Conditional Matching Example (`matchingGroups`)

```json
{
  "id": "mock-high-value-pix",
  "name": "High-Value Instant Transfer Review",
  "scenarioId": "payment_flow",
  "method": "POST",
  "endpoint": "/v1/payments",
  "targetHost": "api.payments.example.com",
  "status": "ACTIVE",
  "priority": 10,
  "matchingGroups": [
    {
      "logicalOperator": "AND",
      "conditions": [
        {
          "source": "BODY",
          "field": "amount",
          "operator": "GREATER_THAN",
          "expectedValue": "1000",
          "required": true
        },
        {
          "source": "BODY",
          "field": "paymentMethod",
          "operator": "EQUALS",
          "expectedValue": "PIX",
          "required": true
        }
      ]
    }
  ],
  "response": {
    "status": 201,
    "headers": { "Content-Type": "application/json" },
    "body": "{\"status\":\"MANUAL_REVIEW\",\"highValueFlag\":true}",
    "delayMs": 20
  }
}
```

### Supported Operators & Sources

| Operator | Behavior | Example |
| :--- | :--- | :--- |
| `EQUALS` | Case-insensitive equality (default) | `paymentMethod == "PIX"` |
| `NOT_EQUALS` | Case-insensitive inequality | `customerType != "INDIVIDUAL"` |
| `CONTAINS` | Case-insensitive substring match | `email` contains `@company.com` |
| `REGEX` | Regular expression match | `taxId` matches `^\d{11}$` |
| `GREATER_THAN` | Numeric greater-than comparison | `amount > 1000` |
| `LESS_THAN` | Numeric less-than comparison | `installments < 12` |
| `EXISTS` | Checks whether the field is present | Header `X-Idempotency-Key` exists |

**Supported `source` values:**
- `BODY` / `BODY_JSONPATH` — JSON body fields, including dot-notation nested paths (e.g., `customer.address.zipCode`).
- `HEADER` — HTTP request headers.
- `QUERY_PARAM` / `QUERY` — URL query string parameters (e.g., `?tier=premium&active=true`).
- `METHOD` — HTTP method (`GET`, `POST`, etc.).
- `ENDPOINT` / `PATH` — Request path.

---

## Deployment & Environments

### 1. Docker — Multi-Stage Build (Recommended)

Copy the static binary from the official container image into your application image:

```dockerfile
FROM node:20-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .

COPY --from=ghcr.io/adilsoncruz/mock-proxy:latest /app/mock-proxy /usr/local/bin/mock-proxy
COPY mock-proxy.yml ./

EXPOSE 8080
ENTRYPOINT ["mock-proxy", "wrap", "--"]
CMD ["node", "server.js"]
```

### 2. Docker — Branch-Gated Installer (Corporate CI)

When developers cannot customize `docker build` arguments in a shared CI pipeline, use `install.sh`. It auto-detects OS/architecture (`linux`/`darwin`, `amd64`/`arm64`) and checks the active Git branch (`GIT_BRANCH`, `GITHUB_REF_NAME`, `CI_COMMIT_REF_NAME`, or local `.git`):

- **Production/Release branches (`main`, `master`, `release/*`, `hotfix/*`):** Deletes local `mocks.json` / `mocks.yaml`, skips binary installation, and exits `0` so production images remain completely clean.
- **Development/Feature branches (`develop`, `feature/*`):** Downloads the matching `mock-proxy` binary and keeps mock files intact.

```dockerfile
FROM node:20-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .

RUN curl -fsSL https://raw.githubusercontent.com/adilsoncruz/api-mock-studio-standalone/main/install.sh | sh

EXPOSE 8080
ENTRYPOINT ["/bin/sh", "-c", "if [ -f /usr/local/bin/mock-proxy ]; then exec mock-proxy wrap -f mocks.json -- node server.js; else exec node server.js; fi"]
```

### 3. Staging / Shared Environments (AWS SSM Parameter Store)

Update mocks dynamically across shared environments **without new commits, image builds, or redeploys**:

1. Set the SSM environment variables on your Deployment or ECS Task:
   ```yaml
   env:
     - name: SSM_SERVICE
       value: "payments"
     - name: AWS_REGION
       value: "us-east-1"
   ```
2. Mock Proxy polls `/apps/payments/mocks` and hot-reloads its in-memory cache automatically (within 30 seconds).
3. Update mock rules anytime via AWS CLI:
   ```bash
   aws ssm put-parameter \
     --name "/apps/payments/mocks" \
     --type "String" \
     --value file://mocks.json \
     --overwrite
   ```

<details>
<summary><strong>Testing AWS SSM Locally with LocalStack</strong></summary>

1. Start LocalStack with SSM enabled:
   ```bash
   docker run -d --name localstack -p 4566:4566 -e SERVICES=ssm localstack/localstack
   ```
2. Push your mock file to LocalStack:
   ```bash
   aws --endpoint-url=http://localhost:4566 ssm put-parameter \
     --name "/apps/payments/mocks" \
     --type "String" \
     --value file://mocks.json \
     --region us-east-1
   ```
3. Run `mock-proxy` against LocalStack:
   ```bash
   export AWS_ENDPOINT_URL=http://localhost:4566
   export AWS_REGION=us-east-1
   export AWS_ACCESS_KEY_ID=test
   export AWS_SECRET_ACCESS_KEY=test
   mock-proxy wrap --ssm-service payments -- npm run dev
   ```

</details>

### 4. Production Bypass

Disable the proxy when promoting the same container image to production:

```yaml
env:
  - name: MOCK_ENABLED
    value: "false"
```

When disabled, `mock-proxy wrap` does not start Ingress or Egress listeners and executes your application directly on its original port with zero CPU/memory overhead.

---

## Configuration Reference

`mock-proxy wrap` resolves settings in order of precedence: **CLI flags > Environment variables > YAML config file (`mock-proxy.yml`) > Defaults**.

### CLI Flags & Environment Variables

| CLI Flag (`wrap`) | Environment Variable(s) | Default | Description |
| :--- | :--- | :--- | :--- |
| — | `MOCK_ENABLED`, `MOCK_PROXY_ENABLED` | `true` | Set to `false` to bypass the proxy and exec the app directly |
| `-port` | — | `8080` | Public HTTP Ingress port |
| `-tls-port` | `TLS_PORT` | `443` | Public HTTPS/TLS Ingress port (auto-generated certificate) |
| `-app-port` | — | `8081` | Internal port where the wrapped application listens |
| `-egress-port` | — | `8085` | Local Egress Forward Proxy port (`HTTP_PROXY`) |
| `-f`, `-mocks-file` | `MOCKS_FILE`, `MOCK_PROXY_FILE` | `""` | Path to local JSON or YAML mock definitions file |
| `-allowed-hosts` | `MOCK_ALLOWED_HOSTS` | `""` | Comma-separated outbound host allowlist/wildcards (e.g., `*.payments.com,api.bureau.com`) |
| `-config` | — | auto (`mock-proxy.yml`) | Path to YAML configuration file |
| `-ssm-service` | `SSM_SERVICE`, `MOCK_PROXY_SSM_SERVICE` | `""` | Service name in AWS SSM Parameter Store |
| `-ssm-prefix` | `SSM_PREFIX` | `/apps` | SSM parameter prefix (`<prefix>/<service>/mocks`) |
| `-ssm-region` | `AWS_REGION` | `us-east-1` | AWS region for SSM queries |
| — | `AWS_ENDPOINT_URL` | `""` | Custom AWS endpoint URL (e.g., LocalStack) |
| `-studio-url` | `STUDIO_URL` | `""` | Central Studio Control Plane URL (empty in standalone mode) |
| `-project-id` | `STUDIO_PROJECT_ID` | `proj_demo` | Project ID when connected to Studio Control Plane |
| — | `PROXY_TLS_INSECURE_SKIP_VERIFY` | `false` | Set to `true` to skip upstream TLS verification during forwarding |

> **Note:** `mock-proxy wrap` automatically injects `PORT`, `SERVER_PORT`, `HTTP_PROXY`, `HTTPS_PROXY`, CA certificate env vars, and `JAVA_TOOL_OPTIONS` into the child process.

### YAML Configuration (`mock-proxy.yml`)

```yaml
mock:
  enabled: true                 # Set to false in production for native bypass
  mocksFile: "mocks.json"       # Or configure ssm.service / studioUrl
  allowedHosts:
    - "*.payments.example.com"
  scenarioHeader: "X-Scenario-Id"
  ingress:
    publicPort: "8080"
    appPort: "8081"
  egress:
    port: "8085"
```

---

## Development & Testing

```bash
cd proxy

# Build binary
go build -o bin/mock-proxy ./cmd/mock-proxy

# Run unit, integration, and concurrency test suites
go test -v ./...

# Smoke-test the wrapper locally
./bin/mock-proxy wrap -f examples/mocks.json -- node -e "console.log('App running under Mock Proxy!')"

# Or run in standalone daemon mode
./bin/mock-proxy -config configs/config.yaml
```

For multi-service and multi-hop demos, see [`examples/`](examples/). For deep architectural details, see [`mock-proxy-technical-spec.md`](mock-proxy-technical-spec.md).

---

## License

This project is licensed under the [MIT License](LICENSE).
