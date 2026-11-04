package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/org/scenario-mock-platform/proxy/internal/cache"
	"github.com/org/scenario-mock-platform/proxy/internal/config"
	proxyctx "github.com/org/scenario-mock-platform/proxy/internal/context"
	"github.com/org/scenario-mock-platform/proxy/internal/matcher"
	"github.com/org/scenario-mock-platform/proxy/internal/recorder"
	"github.com/org/scenario-mock-platform/proxy/internal/server"
)

func main() {
	configPath := flag.String("config", "configs/config.yaml", "Path to config file")
	flag.Parse()

	log.Printf("[Mock Proxy] Starting with config: %s", *configPath)
	cfg, err := server.LoadConfig(*configPath)
	if err != nil {
		log.Fatalf("[Mock Proxy] Failed to load config: %v", err)
	}

	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()

	// 1. Initialize Cache & Synchronizer
	localCache := cache.NewLocalCache()
	synchronizer := config.NewSynchronizer(config.Config{
		StudioURL:    cfg.Proxy.Studio.URL,
		SyncInterval: cfg.Proxy.Studio.SyncInterval,
	}, localCache)
	synchronizer.Start(ctx)

	// 2. Initialize Traffic Recorder for History / Diagnostics
	trafficRecorder := recorder.NewTrafficRecorder(cfg.Proxy.Studio.URL, 10000)
	trafficRecorder.Start(ctx)

	// 3. Initialize Context Resolver & Matcher Engine
	resolver := proxyctx.NewResolver(proxyctx.Config{
		HeaderName:        cfg.Proxy.Context.ScenarioHeader,
		DefaultScenarioID: cfg.Proxy.Context.DefaultScenarioID,
		ProjectID:         cfg.Proxy.Project.ID,
	})
	engine := matcher.NewEngine(localCache)

	var servers []*http.Server

	// 4. Start Ingress listener (Reverse Proxy)
	if cfg.Proxy.Listeners.Ingress.Enabled {
		ingSrv, err := server.NewIngressServer(
			cfg.Proxy.Listeners.Ingress.Address,
			cfg.Proxy.Listeners.Ingress.Upstream,
			resolver,
			engine,
			trafficRecorder,
		)
		if err != nil {
			log.Fatalf("[Mock Proxy] Failed to create Ingress server: %v", err)
		}

		httpServer := &http.Server{
			Addr:    cfg.Proxy.Listeners.Ingress.Address,
			Handler: ingSrv,
		}
		servers = append(servers, httpServer)

		go func() {
			log.Printf("[Mock Proxy] Ingress reverse proxy listening on %s -> upstream %s",
				cfg.Proxy.Listeners.Ingress.Address, cfg.Proxy.Listeners.Ingress.Upstream)
			if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
				log.Fatalf("[Mock Proxy] Ingress server error: %v", err)
			}
		}()
	}

	// 5. Start Egress listener (Forward Proxy)
	if cfg.Proxy.Listeners.Egress.Enabled {
		egSrv := server.NewEgressServer(
			cfg.Proxy.Listeners.Egress.Address,
			resolver,
			engine,
			trafficRecorder,
		)

		httpServer := &http.Server{
			Addr:    cfg.Proxy.Listeners.Egress.Address,
			Handler: egSrv,
		}
		servers = append(servers, httpServer)

		go func() {
			log.Printf("[Mock Proxy] Egress forward proxy listening on %s (HTTP_PROXY / CONNECT)",
				cfg.Proxy.Listeners.Egress.Address)
			if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
				log.Fatalf("[Mock Proxy] Egress server error: %v", err)
			}
		}()
	}

	<-ctx.Done()
	log.Println("[Mock Proxy] Shutting down gracefully...")

	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer shutdownCancel()

	for _, s := range servers {
		if err := s.Shutdown(shutdownCtx); err != nil {
			log.Printf("[Mock Proxy] Server shutdown error: %v", err)
		}
	}
	fmt.Println("[Mock Proxy] Stopped.")
}
