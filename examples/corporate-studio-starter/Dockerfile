# ==============================================================================
# Dockerfile Corporativo: Exemplo de deploy do Studio na infraestrutura da empresa
# ==============================================================================
# 1. Build da aplicação com a imagem Go oficial da sua empresa
FROM golang:1.22-alpine AS builder

WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /app/studio-server main.go

# 2. Imagem final enxuta (pode ser a imagem base padrão da sua empresa)
FROM alpine:3.19

WORKDIR /app
COPY --from=builder /app/studio-server /app/studio-server
COPY studio.yml ./

# (Opcional) Copie os assets estáticos compilados do React
COPY dist/ ./dist/

EXPOSE 8080

ENTRYPOINT ["/app/studio-server"]
