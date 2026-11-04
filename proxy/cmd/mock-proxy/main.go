package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/org/scenario-mock-platform/proxy/internal/server"
)

func main() {
	if len(os.Args) > 1 && os.Args[1] == "wrap" {
		runWrap(os.Args[2:])
		return
	}

	configPath := flag.String("config", "configs/config.yaml", "Path to config file")
	flag.Parse()

	log.Printf("[Mock Proxy] Starting standalone with config: %s", *configPath)
	cfg, err := server.LoadConfig(*configPath)
	if err != nil {
		log.Fatalf("[Mock Proxy] Failed to load config: %v", err)
	}

	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()

	proxyRunner, err := server.StartProxy(ctx, cfg)
	if err != nil {
		log.Fatalf("[Mock Proxy] Startup error: %v", err)
	}

	<-ctx.Done()
	log.Println("[Mock Proxy] Shutting down gracefully...")
	proxyRunner.Shutdown(5 * time.Second)
	fmt.Println("[Mock Proxy] Stopped.")
}
