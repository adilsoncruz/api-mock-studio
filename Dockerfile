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
RUN ln -s /app/mock-proxy /usr/local/bin/mock-proxy
COPY configs/ /app/configs/

ARG STUDIO_URL="http://localhost:3001"
ARG STUDIO_PROJECT_ID="proj_demo"
ENV STUDIO_URL=${STUDIO_URL}
ENV STUDIO_PROJECT_ID=${STUDIO_PROJECT_ID}

EXPOSE 8080 8085

ENTRYPOINT ["/app/mock-proxy"]
CMD ["-config", "configs/config.yaml"]
