# ==============================================================================
# Dockerfile: Go Consumer encapsulado com Mock Proxy (Port-Shift Wrapper)
# ==============================================================================
FROM golang:1.23-alpine AS app-builder
WORKDIR /app
COPY go.mod ./
COPY main.go ./
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-w -s" -o go-consumer main.go

FROM alpine:3.20
WORKDIR /app
RUN apk --no-cache add ca-certificates tzdata

COPY --from=app-builder /app/go-consumer /app/go-consumer
COPY examples/mock-proxy-demos/go-http/mock-proxy.yml /app/mock-proxy.yml

# Copia o binário estático do Mock Proxy da imagem pública oficial
COPY --from=ghcr.io/scenario-mock/mock-proxy:latest /app/mock-proxy /usr/local/bin/mock-proxy

# Porta pública oficial do serviço
EXPOSE 3000

# O wrapper lê mock-proxy.yml automaticamente
ENTRYPOINT ["mock-proxy", "wrap", "--"]
CMD ["/app/go-consumer"]
