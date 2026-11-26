package server

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/org/scenario-mock-platform/proxy/internal/cache"
	"github.com/org/scenario-mock-platform/proxy/internal/config"
	proxyctx "github.com/org/scenario-mock-platform/proxy/internal/context"
	"github.com/org/scenario-mock-platform/proxy/internal/matcher"
	"github.com/org/scenario-mock-platform/proxy/internal/mitm"
	"github.com/org/scenario-mock-platform/proxy/internal/recorder"
)

type RunningProxy struct {
	servers []*http.Server
	cancel  context.CancelFunc
}

func (p *RunningProxy) Shutdown(timeout time.Duration) {
	if p.cancel != nil {
		p.cancel()
	}
	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), timeout)
	defer shutdownCancel()

	for _, s := range p.servers {
		if err := s.Shutdown(shutdownCtx); err != nil {
			log.Printf("[Mock Proxy] Server shutdown error: %v", err)
		}
	}
}

func StartProxy(ctx context.Context, cfg *Config) (*RunningProxy, error) {
	proxyCtx, cancel := context.WithCancel(ctx)

	// 1. Initialize Cache & Loaders
	localCache := cache.NewLocalCache()

	// Prioritize: 1) File, 2) SSM, 3) Studio HTTP Synchronizer
	if cfg.Proxy.MocksFile != "" {
		mocks, err := config.LoadMocksFromFile(cfg.Proxy.MocksFile)
		if err != nil {
			log.Printf("[Mock Proxy] Erro ao carregar mocks do arquivo %s: %v", cfg.Proxy.MocksFile, err)
		} else {
			localCache.Update(mocks, 1)
			log.Printf("[Mock Proxy] %d mocks carregados com sucesso do arquivo: %s", len(mocks), cfg.Proxy.MocksFile)
		}
	} else if cfg.Proxy.SSM.Service != "" || cfg.Proxy.SSM.Enabled {
		ssmLoader, err := config.NewSSMLoader(proxyCtx, config.SSMConfig{
			Service:      cfg.Proxy.SSM.Service,
			Prefix:       cfg.Proxy.SSM.Prefix,
			Region:       cfg.Proxy.SSM.Region,
			SyncInterval: cfg.Proxy.SSM.SyncInterval,
		}, localCache)
		if err != nil {
			log.Printf("[Mock Proxy] Erro ao inicializar AWS SSM Loader: %v", err)
		} else {
			ssmLoader.Start(proxyCtx)
		}
	} else if cfg.Proxy.Studio.URL != "" {
		syncInterval := cfg.Proxy.Studio.SyncInterval
		if syncInterval == 0 {
			syncInterval = 3 * time.Second
		}
		synchronizer := config.NewSynchronizer(config.Config{
			StudioURL:    cfg.Proxy.Studio.URL,
			SyncInterval: syncInterval,
		}, localCache)
		synchronizer.Start(proxyCtx)
	} else {
		log.Println("[Mock Proxy] Rodando em modo standalone (sem fonte remota de mocks configurada).")
	}

	// 2. Initialize Traffic Recorder (handles empty studioURL with structured stdout logs)
	trafficRecorder := recorder.NewTrafficRecorder(cfg.Proxy.Studio.URL, 10000)
	trafficRecorder.Start(proxyCtx)

	// 3. Initialize Context Resolver & Matcher Engine
	scenarioHeader := cfg.Proxy.Context.ScenarioHeader
	if scenarioHeader == "" {
		scenarioHeader = "X-Scenario-Id"
	}
	defaultScenario := cfg.Proxy.Context.DefaultScenarioID
	if defaultScenario == "" {
		defaultScenario = "default"
	}
	resolver := proxyctx.NewResolver(proxyctx.Config{
		HeaderName:        scenarioHeader,
		DefaultScenarioID: defaultScenario,
		ProjectID:         cfg.Proxy.Project.ID,
	})
	engine := matcher.NewEngineWithAllowedHosts(localCache, cfg.Proxy.AllowedHosts)

	var servers []*http.Server

	// 4. Start Ingress listener (Reverse Proxy)
	if cfg.Proxy.Listeners.Ingress.Enabled {
		ingSrv, err := NewIngressServer(
			cfg.Proxy.Listeners.Ingress.Address,
			cfg.Proxy.Listeners.Ingress.Upstream,
			resolver,
			engine,
			trafficRecorder,
		)
		if err != nil {
			cancel()
			return nil, fmt.Errorf("failed to create Ingress server: %w", err)
		}

		httpServer := &http.Server{
			Addr:    cfg.Proxy.Listeners.Ingress.Address,
			Handler: ingSrv,
		}
		servers = append(servers, httpServer)

		go func() {
			log.Printf("[Mock Proxy] Ingress reverse proxy listening on %s (HTTP) -> upstream %s",
				cfg.Proxy.Listeners.Ingress.Address, cfg.Proxy.Listeners.Ingress.Upstream)
			if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
				log.Printf("[Mock Proxy] Ingress server stopped: %v", err)
			}
		}()

		// Start Ingress TLS listener (HTTPS) if enabled
		if cfg.Proxy.Listeners.Ingress.TLSAddress != "" || cfg.Proxy.Listeners.Ingress.TLSEnabled {
			tlsAddr := cfg.Proxy.Listeners.Ingress.TLSAddress
			if tlsAddr == "" {
				tlsAddr = ":443"
			}

			caDir := cfg.Proxy.Listeners.Ingress.CADir
			if caDir == "" {
				caDir = cfg.Proxy.Listeners.Egress.TLS.MITM.CADir
			}
			if caDir == "" {
				caDir = "./certs"
			}

			caMgr, err := mitm.NewCAManager(mitm.CAConfig{
				CADir:        caDir,
				Organization: "Empresa Interna CA",
				CommonName:   "Empresa Interna Root CA",
			})
			if err != nil {
				log.Printf("[Mock Proxy] Aviso: Falha ao carregar CA para Ingress TLS: %v", err)
			} else {
				tlsConfig := caMgr.TLSConfig("*.empresa.interno")
				httpsServer := &http.Server{
					Addr:      tlsAddr,
					Handler:   ingSrv,
					TLSConfig: tlsConfig,
				}
				servers = append(servers, httpsServer)

				go func() {
					log.Printf("[Mock Proxy] Ingress TLS reverse proxy listening on %s (HTTPS)", tlsAddr)
					if err := httpsServer.ListenAndServeTLS("", ""); err != nil && err != http.ErrServerClosed {
						log.Printf("[Mock Proxy] Ingress TLS server stopped: %v", err)
					}
				}()
			}
		}
	}

	// 5. Start Egress listener (Forward Proxy)
	if cfg.Proxy.Listeners.Egress.Enabled {
		var caMgr *mitm.CAManager
		var hostFilter *mitm.HostFilter

		if cfg.IsMITMEnabled() {
			caDir := cfg.Proxy.Listeners.Egress.TLS.MITM.CADir
			if caDir == "" {
				caDir = "./certs"
			}
			mgr, err := mitm.NewCAManager(mitm.CAConfig{
				CADir: caDir,
			})
			if err != nil {
				log.Printf("[Mock Proxy] Failed to initialize MITM CA: %v", err)
			} else {
				caMgr = mgr
				hostFilter = mitm.NewHostFilter(cfg.Proxy.Listeners.Egress.TLS.MITM.Hosts)
				log.Printf("[Mock Proxy] TLS MITM enabled. CA in %s/ca.crt, intercepting hosts: %v",
					caDir, cfg.Proxy.Listeners.Egress.TLS.MITM.Hosts)
			}
		}

		egSrv := NewEgressServer(
			cfg.Proxy.Listeners.Egress.Address,
			resolver,
			engine,
			trafficRecorder,
			caMgr,
			hostFilter,
		)

		httpServer := &http.Server{
			Addr:    cfg.Proxy.Listeners.Egress.Address,
			Handler: egSrv,
		}
		servers = append(servers, httpServer)

		go func() {
			log.Printf("[Mock Proxy] Egress forward proxy listening on %s (HTTP_PROXY)",
				cfg.Proxy.Listeners.Egress.Address)
			if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
				log.Printf("[Mock Proxy] Egress server stopped: %v", err)
			}
		}()
	}

	return &RunningProxy{
		servers: servers,
		cancel:  cancel,
	}, nil
}
