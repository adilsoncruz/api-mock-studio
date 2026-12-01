FROM golang:1.24-alpine AS builder

WORKDIR /src
COPY proxy/go.mod proxy/go.sum ./
RUN go mod download

COPY proxy/ ./
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-w -s" -o /out/mock-proxy ./cmd/mock-proxy

FROM alpine:3.21

RUN apk --no-cache add ca-certificates tzdata
WORKDIR /app

COPY --from=builder /out/mock-proxy /app/mock-proxy
RUN ln -s /app/mock-proxy /usr/local/bin/mock-proxy
COPY proxy/configs/ /app/configs/

EXPOSE 8080 443 8085

ENTRYPOINT ["/app/mock-proxy"]
CMD ["-config", "configs/config.yaml"]
