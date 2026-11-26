package server

import (
	"context"
	"crypto/tls"
	"fmt"
	"log"
	"net"
	"net/http"
	"sync"
	"time"

	"github.com/org/scenario-mock-platform/proxy/internal/cache"
	"github.com/org/scenario-mock-platform/proxy/internal/config"
	proxyctx "github.com/org/scenario-mock-platform/proxy/internal/context"
	"github.com/org/scenario-mock-platform/proxy/internal/matcher"
	"github.com/org/scenario-mock-platform/proxy/internal/mitm"
	"github.com/org/scenario-mock-platform/proxy/internal/recorder"
)

type RunningProxy struct {
	servers      []*http.Server
	egressServer *EgressServer
	recorder     *recorder.TrafficRecorder
	cancel       context.CancelFunc
	shutdownOnce sync.Once
}

func (p *RunningProxy) Shutdown(timeout time.Duration) {
	p.shutdownOnce.Do(func() {
		shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), timeout)
		defer shutdownCancel()

		// 1. Drain HTTP servers in parallel
		var wg sync.WaitGroup
		for _, s := range p.servers {
			wg.Add(1)
			go func(srv *http.Server) {
				defer wg.Done()
				if err := srv.Shutdown(shutdownCtx); err != nil && err != http.ErrServerClosed {
					log.Printf("[Mock Proxy] Server shutdown error: %v", err)
				}
			}(s)
		}
		wg.Wait()

		// 2. Close active hijacked tunnels
		if p.egressServer != nil {
			p.egressServer.CloseTunnels()
		}

		// 3. Cancel background workers (SSM/synchronizer)
		if p.cancel != nil {
			p.cancel()
		}

		// 4. Flush pending telemetry queue (up to 2 seconds)
		if p.recorder != nil {
			p.recorder.Stop(2 * time.Second)
		}
	})
}

func StartProxy(ctx context.Context, cfg *Config) (*RunningProxy, error) {
	proxyCtx, cancel := context.WithCancel(ctx)

	// Track created listeners so we can clean up if any listener fails to bind
	var activeListeners []net.Listener
	cleanupListeners := func() {
		for _, ln := range activeListeners {
			_ = ln.Close()
		}
	}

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
	type serverTask struct {
		server   *http.Server
		listener net.Listener
		desc     string
	}
	var tasks []serverTask

	// 4. Setup Ingress listener (Reverse Proxy)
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

		httpLn, err := net.Listen("tcp", cfg.Proxy.Listeners.Ingress.Address)
		if err != nil {
			cancel()
			return nil, fmt.Errorf("failed to bind Ingress HTTP on %s: %w", cfg.Proxy.Listeners.Ingress.Address, err)
		}
		activeListeners = append(activeListeners, httpLn)

		httpServer := &http.Server{
			Addr:    cfg.Proxy.Listeners.Ingress.Address,
			Handler: ingSrv,
			BaseContext: func(net.Listener) context.Context {
				return proxyCtx
			},
		}
		servers = append(servers, httpServer)
		tasks = append(tasks, serverTask{
			server:   httpServer,
			listener: httpLn,
			desc:     fmt.Sprintf("Ingress reverse proxy on %s (HTTP) -> upstream %s", cfg.Proxy.Listeners.Ingress.Address, cfg.Proxy.Listeners.Ingress.Upstream),
		})

		// Setup Ingress TLS listener (HTTPS) if enabled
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
				rawTlsLn, err := net.Listen("tcp", tlsAddr)
				if err != nil {
					cleanupListeners()
					cancel()
					return nil, fmt.Errorf("failed to bind Ingress HTTPS on %s: %w", tlsAddr, err)
				}
				activeListeners = append(activeListeners, rawTlsLn)
				tlsLn := tls.NewListener(rawTlsLn, tlsConfig)

				httpsServer := &http.Server{
					Addr:      tlsAddr,
					Handler:   ingSrv,
					TLSConfig: tlsConfig,
					BaseContext: func(net.Listener) context.Context {
						return proxyCtx
					},
				}
				servers = append(servers, httpsServer)
				tasks = append(tasks, serverTask{
					server:   httpsServer,
					listener: tlsLn,
					desc:     fmt.Sprintf("Ingress TLS reverse proxy on %s (HTTPS)", tlsAddr),
				})
			}
		}
	}

	// 5. Setup Egress listener (Forward Proxy)
	var egressSrv *EgressServer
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

		egressSrv = NewEgressServer(
			cfg.Proxy.Listeners.Egress.Address,
			resolver,
			engine,
			trafficRecorder,
			caMgr,
			hostFilter,
		)

		egressLn, err := net.Listen("tcp", cfg.Proxy.Listeners.Egress.Address)
		if err != nil {
			cleanupListeners()
			cancel()
			return nil, fmt.Errorf("failed to bind Egress forward proxy on %s: %w", cfg.Proxy.Listeners.Egress.Address, err)
		}
		activeListeners = append(activeListeners, egressLn)

		httpServer := &http.Server{
			Addr:    cfg.Proxy.Listeners.Egress.Address,
			Handler: egressSrv,
			BaseContext: func(net.Listener) context.Context {
				return proxyCtx
			},
		}
		servers = append(servers, httpServer)
		tasks = append(tasks, serverTask{
			server:   httpServer,
			listener: egressLn,
			desc:     fmt.Sprintf("Egress forward proxy on %s (HTTP_PROXY)", cfg.Proxy.Listeners.Egress.Address),
		})
	}

	// 6. Start serving concurrently now that all ports are successfully bound
	for _, t := range tasks {
		task := t
		go func() {
			log.Printf("[Mock Proxy] %s listening", task.desc)
			if err := task.server.Serve(task.listener); err != nil && err != http.ErrServerClosed {
				log.Printf("[Mock Proxy] %s stopped: %v", task.desc, err)
			}
		}()
	}

	return &RunningProxy{
		servers:      servers,
		egressServer: egressSrv,
		recorder:     trafficRecorder,
		cancel:       cancel,
	}, nil
}
