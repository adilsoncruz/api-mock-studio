# ==============================================================================
# Dockerfile: Studio API & Web UI (Control Plane Centralizado)
# Sobe como serviço independente fora dos containers das aplicações/proxy
# ==============================================================================

# Stage 1: Build do Frontend React (SPA)
FROM node:20-alpine AS frontend-builder
WORKDIR /app/tool
COPY tool/package*.json ./
RUN npm install
COPY tool/ ./
RUN npm run build

# Stage 2: Build do Backend Go
FROM golang:1.25-alpine AS backend-builder
WORKDIR /app/api
COPY api/go.mod api/go.sum ./
RUN go mod download
COPY api/ ./
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /app/api-server ./cmd/server

# Stage 3: Container Final de Execução
FROM alpine:3.20 AS runtime
RUN apk add --no-cache ca-certificates tzdata
WORKDIR /app

# Copia binário Go e os arquivos estáticos compilados do React
COPY --from=backend-builder /app/api-server /app/api-server
COPY --from=frontend-builder /app/dist /app/dist

# Configurações padrão (sobrescritas por env vars ou studio.yml)
ENV PORT=3001 \
    STORAGE_TYPE=memory \
    STATIC_DIR=/app/dist

EXPOSE 3001

ENTRYPOINT ["/app/api-server"]
