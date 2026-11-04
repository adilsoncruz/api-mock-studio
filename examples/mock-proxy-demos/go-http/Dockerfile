FROM golang:1.23-alpine AS builder
WORKDIR /app
COPY go.mod ./
COPY main.go ./
RUN CGO_ENABLED=0 go build -ldflags="-w -s" -o consumer main.go

FROM alpine:3.20
WORKDIR /app
COPY --from=builder /app/consumer /app/consumer

EXPOSE 3000
CMD ["/app/consumer"]
