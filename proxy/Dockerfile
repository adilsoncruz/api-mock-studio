FROM golang:1.23-alpine AS builder

WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-w -s" -o mock-proxy ./cmd/mock-proxy

FROM alpine:3.20

RUN apk --no-cache add ca-certificates tzdata
WORKDIR /app

COPY --from=builder /app/mock-proxy /app/mock-proxy
COPY configs/ /app/configs/

EXPOSE 8080 8085

ENTRYPOINT ["/app/mock-proxy"]
CMD ["-config", "configs/config.yaml"]
