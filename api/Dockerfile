# ==============================================================================
# Stage 1: Build the Go API binary
# ==============================================================================
FROM golang:1.22-alpine AS builder

# Install git and SSL certificates needed for fetching Go modules
RUN apk add --no-cache git ca-certificates tzdata

WORKDIR /build

# Cache dependencies before copying full source tree
COPY go.mod go.sum* ./
RUN go mod download

# Copy the rest of the Go API source code
COPY . .

# Run unit tests during build (optional via build arg, enabled by default)
ARG RUN_TESTS=true
RUN if [ "$RUN_TESTS" = "true" ]; then go test -v ./...; fi

# Compile a statically linked binary stripped of debug symbols
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -trimpath -ldflags="-s -w" -o /build/mock-api ./cmd/server

# ==============================================================================
# Stage 2: Minimal hardened runtime image
# ==============================================================================
FROM alpine:3.20 AS runtime

# Install CA certificates for HTTPS/AWS calls, timezone data, and wget for healthcheck
RUN apk add --no-cache ca-certificates tzdata wget && \
    addgroup -S appgroup && \
    adduser -S appuser -G appgroup

WORKDIR /app

# Copy compiled binary from builder stage
COPY --from=builder /build/mock-api /app/mock-api

# Use non-root user for security
USER appuser

# Default port and environment configuration
ENV PORT=8080 \
    AWS_REGION=us-east-1 \
    DYNAMODB_SCENARIOS_TABLE=Scenarios \
    DYNAMODB_MOCKS_TABLE=Mocks

EXPOSE 8080

# Built-in container healthcheck hitting the /healthz endpoint
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:${PORT}/healthz || exit 1

ENTRYPOINT ["/app/mock-api"]
