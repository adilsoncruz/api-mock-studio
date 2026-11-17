# ==============================================================================
# Dockerfile: Fake Microservices com Mock Proxy Wrap Embutido
# Constrói o mock-proxy e a aplicação de demonstração
# ==============================================================================

# Stage 1: Compilar o mock-proxy
FROM golang:1.23-alpine AS proxy-builder
WORKDIR /src/proxy
COPY proxy/go.mod proxy/go.sum ./
RUN go mod download
COPY proxy/ ./
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /bin/mock-proxy ./cmd/mock-proxy

# Stage 2: Compilar a aplicação simulada (api1, api2, api3)
FROM golang:1.23-alpine AS app-builder
WORKDIR /src/app
COPY examples/multi-service-demo/go.mod ./
COPY examples/multi-service-demo/main.go ./
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /bin/service-app .

# Stage 3: Imagem final de execução
FROM alpine:3.20 AS runtime
RUN apk add --no-cache ca-certificates tzdata curl
WORKDIR /app

# Copia os binários compilados
COPY --from=proxy-builder /bin/mock-proxy /usr/local/bin/mock-proxy
COPY --from=app-builder /bin/service-app /app/service-app

# Variáveis padrão
ENV SERVICE_NAME=api1 \
    PORT=8081 \
    STUDIO_URL=http://studio-api:3001 \
    STUDIO_PROJECT_ID=proj_demo

# Porta de Ingress exposta pelo mock-proxy wrap
EXPOSE 8080

# Inicia o mock-proxy no modo wrap encapsulando o binário Go
ENTRYPOINT ["mock-proxy", "wrap", "--", "/app/service-app"]
