package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"os"
	"os/signal"
	"strings"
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
	mocksFile := flag.String("mocks-file", "", "Path to local JSON/YAML file with mock definitions")
	flag.StringVar(mocksFile, "f", "", "Alias for --mocks-file")
	ssmService := flag.String("ssm-service", "", "Service name in AWS SSM Parameter Store (e.g. pagamentos)")
	ssmPrefix := flag.String("ssm-prefix", "", "SSM parameters prefix (default: /apps)")
	ssmRegion := flag.String("ssm-region", "", "AWS Region for SSM (default: us-east-1 or AWS_REGION)")
	studioURL := flag.String("studio-url", "", "Studio URL (only if using central Studio control plane)")
	allowedHostsFlag := flag.String("allowed-hosts", "", "Comma-separated list of allowed hostnames/wildcards for mocking outbound egress (e.g. *.payment.com,api.external.com)")
	flag.Parse()

	var cfg *server.Config
	if _, err := os.Stat(*configPath); err == nil {
		log.Printf("[Mock Proxy] Starting with config: %s", *configPath)
		loaded, err := server.LoadConfig(*configPath)
		if err != nil {
			log.Fatalf("[Mock Proxy] Failed to load config: %v", err)
		}
		cfg = loaded
	} else {
		log.Println("[Mock Proxy] Starting standalone with default configuration")
		cfg = &server.Config{}
	}

	if *mocksFile != "" {
		cfg.Proxy.MocksFile = *mocksFile
	}
	if *ssmService != "" {
		cfg.Proxy.SSM.Service = *ssmService
	}
	if *ssmPrefix != "" {
		cfg.Proxy.SSM.Prefix = *ssmPrefix
	}
	if *ssmRegion != "" {
		cfg.Proxy.SSM.Region = *ssmRegion
	}

	// In standalone mode (file or SSM), disable studio URL unless explicitly passed
	if *studioURL != "" {
		cfg.Proxy.Studio.URL = *studioURL
	} else if *mocksFile != "" || *ssmService != "" {
		cfg.Proxy.Studio.URL = ""
	}

	if *allowedHostsFlag != "" {
		parts := strings.Split(*allowedHostsFlag, ",")
		var hosts []string
		for _, p := range parts {
			clean := strings.TrimSpace(p)
			if clean != "" {
				hosts = append(hosts, clean)
			}
		}
		if len(hosts) > 0 {
			cfg.Proxy.AllowedHosts = hosts
		}
	} else if envHosts := os.Getenv("MOCK_ALLOWED_HOSTS"); envHosts != "" {
		parts := strings.Split(envHosts, ",")
		var hosts []string
		for _, p := range parts {
			clean := strings.TrimSpace(p)
			if clean != "" {
				hosts = append(hosts, clean)
			}
		}
		if len(hosts) > 0 {
			cfg.Proxy.AllowedHosts = hosts
		}
	}

	// Ingress/Egress defaults if not configured
	if cfg.Proxy.Listeners.Ingress.Address == "" {
		cfg.Proxy.Listeners.Ingress.Enabled = true
		cfg.Proxy.Listeners.Ingress.Address = ":8080"
		cfg.Proxy.Listeners.Ingress.Upstream = "http://127.0.0.1:8081"
	}
	if cfg.Proxy.Listeners.Egress.Address == "" {
		cfg.Proxy.Listeners.Egress.Enabled = true
		cfg.Proxy.Listeners.Egress.Address = ":8085"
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
