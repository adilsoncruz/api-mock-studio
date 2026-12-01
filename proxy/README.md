# Mock Proxy — Go Engine

Go source code for the **Mock Proxy** standalone binary (`cmd/mock-proxy`).

> For full documentation — architecture, scenario-driven mocking (`X-Scenario-Id`), Docker integration, AWS SSM sync, and configuration reference — see the [root README](../README.md).

## Build & Test

```bash
# Build static binary
go build -o bin/mock-proxy ./cmd/mock-proxy

# Run test suite
go test -v ./...
```

## Running Locally

**Wrapper mode (auto-loads `mock-proxy.yml` or `-f mocks.json`):**

```bash
./bin/mock-proxy wrap -f examples/mocks.json -- node server.js
```

**Standalone daemon mode:**

```bash
./bin/mock-proxy -config configs/config.yaml
```
