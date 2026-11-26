package server

import (
	"context"
	"net"
	"testing"
	"time"
)

func TestStartProxy_PortConflictFails(t *testing.T) {
	// Occupy a TCP port first
	occupied, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("failed to bind port: %v", err)
	}
	defer occupied.Close()

	occupiedAddr := occupied.Addr().String()

	cfg := &Config{}
	cfg.Proxy.Listeners.Ingress.Enabled = true
	cfg.Proxy.Listeners.Ingress.Address = occupiedAddr
	cfg.Proxy.Listeners.Ingress.Upstream = "http://127.0.0.1:8081"
	cfg.Proxy.Listeners.Egress.Enabled = false

	// Attempting to StartProxy on occupied port must fail synchronously
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	runner, err := StartProxy(ctx, cfg)
	if err == nil {
		runner.Shutdown(1 * time.Second)
		t.Fatalf("expected StartProxy to fail on occupied port %s, but succeeded", occupiedAddr)
	}
}

func TestStartProxy_GracefulShutdownMultipleCalls(t *testing.T) {
	cfg := &Config{}
	cfg.Proxy.Listeners.Ingress.Enabled = true
	cfg.Proxy.Listeners.Ingress.Address = "127.0.0.1:0"
	cfg.Proxy.Listeners.Ingress.Upstream = "http://127.0.0.1:8081"
	cfg.Proxy.Listeners.Egress.Enabled = true
	cfg.Proxy.Listeners.Egress.Address = "127.0.0.1:0"

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	runner, err := StartProxy(ctx, cfg)
	if err != nil {
		t.Fatalf("failed to start proxy: %v", err)
	}

	// Calling Shutdown multiple times must not panic or block (sync.Once protection)
	runner.Shutdown(500 * time.Millisecond)
	runner.Shutdown(500 * time.Millisecond)
}
