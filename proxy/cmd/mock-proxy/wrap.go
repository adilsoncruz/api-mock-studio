package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"github.com/org/scenario-mock-platform/proxy/internal/server"
)

func runWrap(args []string) {
	fs := flag.NewFlagSet("wrap", flag.ExitOnError)

	portFlag := fs.String("port", "", "Public Ingress port to listen on (default from config or 8080)")
	tlsPortFlag := fs.String("tls-port", "", "Public Ingress TLS/HTTPS port to listen on (default from config, TLS_PORT or 443)")
	appPortFlag := fs.String("app-port", "", "Internal port for target application (default from config or 8081)")
	egressPortFlag := fs.String("egress-port", "", "Port for outbound HTTP_PROXY (default from config or 8085)")
	studioURLFlag := fs.String("studio-url", "", "Studio Control Plane URL (defaults to config, STUDIO_URL or empty if standalone)")
	projectIDFlag := fs.String("project-id", "", "Studio Project ID (defaults to config, STUDIO_PROJECT_ID or proj_demo)")
	configFlag := fs.String("config", "", "Optional path to config YAML file (auto-detects mock-proxy.yml)")

	mocksFileFlag := fs.String("mocks-file", "", "Path to local JSON/YAML file with mock definitions (offline mode)")
	fs.StringVar(mocksFileFlag, "f", "", "Alias for --mocks-file")
	allowedHostsFlag := fs.String("allowed-hosts", "", "Comma-separated list of allowed hostnames/wildcards for mocking outbound egress")
	ssmServiceFlag := fs.String("ssm-service", "", "Service name in AWS SSM Parameter Store (e.g. pagamentos)")
	ssmPrefixFlag := fs.String("ssm-prefix", "", "SSM parameters prefix (default: /apps)")
	ssmRegionFlag := fs.String("ssm-region", "", "AWS Region for SSM (default: us-east-1 or AWS_REGION)")

	// Separate flags from child command (look for "--")
	var flagArgs []string
	var cmdArgs []string

	for i, arg := range args {
		if arg == "--" {
			flagArgs = args[:i]
			cmdArgs = args[i+1:]
			break
		}
	}

	if len(cmdArgs) == 0 {
		// If no "--" was used, let flagset parse what it can, and remaining args are the command
		_ = fs.Parse(args)
		cmdArgs = fs.Args()
	} else {
		_ = fs.Parse(flagArgs)
	}

	if len(cmdArgs) == 0 {
		fmt.Println("Uso: mock-proxy wrap [opções] -- <comando-da-aplicação> [args...]")
		fmt.Println("\nOpções:")
		fs.PrintDefaults()
		os.Exit(1)
	}

	// 1. Discover and load configuration file
	configPath := *configFlag
	if configPath == "" {
		candidates := []string{
			"mock-proxy.yml",
			"mock-proxy.yaml",
			"config.yml",
			"configs/config.yaml",
		}
		for _, c := range candidates {
			if _, err := os.Stat(c); err == nil {
				configPath = c
				break
			}
		}
	}

	var cfg *server.Config
	if configPath != "" {
		loaded, err := server.LoadConfig(configPath)
		if err != nil {
			log.Fatalf("[Mock Proxy Wrap] Falha ao carregar config %s: %v", configPath, err)
		}
		log.Printf("[Mock Proxy Wrap] Configuração carregada de: %s", configPath)
		cfg = loaded
	} else {
		cfg = &server.Config{}
	}

	// 2. Check if mock proxy is enabled
	isEnvDisabled := strings.EqualFold(os.Getenv("MOCK_ENABLED"), "false") ||
		strings.EqualFold(os.Getenv("MOCK_PROXY_ENABLED"), "false")
	if isEnvDisabled || !cfg.IsEnabled() {
		log.Printf("[Mock Proxy Wrap] Mocks desativados (enabled: false). Executando aplicação diretamente...")
		runDirectCommand(cmdArgs)
		return
	}

	// 3. Resolve Mock Sources (Local File, AWS SSM, Studio URL)
	allowedHostsVal := *allowedHostsFlag
	if allowedHostsVal == "" {
		allowedHostsVal = os.Getenv("MOCK_ALLOWED_HOSTS")
	}
	if allowedHostsVal != "" {
		parts := strings.Split(allowedHostsVal, ",")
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

	mocksFile := *mocksFileFlag
	if mocksFile == "" {
		mocksFile = os.Getenv("MOCKS_FILE")
	}
	if mocksFile == "" {
		mocksFile = os.Getenv("MOCK_PROXY_FILE")
	}
	if mocksFile != "" {
		cfg.Proxy.MocksFile = mocksFile
	}

	ssmService := *ssmServiceFlag
	if ssmService == "" {
		ssmService = os.Getenv("SSM_SERVICE")
	}
	if ssmService == "" {
		ssmService = os.Getenv("MOCK_PROXY_SSM_SERVICE")
	}
	if ssmService != "" {
		cfg.Proxy.SSM.Service = ssmService
	}

	ssmPrefix := *ssmPrefixFlag
	if ssmPrefix == "" {
		ssmPrefix = os.Getenv("SSM_PREFIX")
	}
	if ssmPrefix != "" {
		cfg.Proxy.SSM.Prefix = ssmPrefix
	}

	ssmRegion := *ssmRegionFlag
	if ssmRegion == "" {
		ssmRegion = os.Getenv("AWS_REGION")
	}
	if ssmRegion != "" {
		cfg.Proxy.SSM.Region = ssmRegion
	}

	// Resolve Studio URL (only default to localhost:3001 if NO local file and NO SSM specified)
	studioURL := *studioURLFlag
	if studioURL == "" {
		studioURL = os.Getenv("STUDIO_URL")
	}
	if studioURL == "" && cfg.Proxy.Studio.URL != "" {
		studioURL = cfg.Proxy.Studio.URL
	}
	if studioURL == "" && cfg.Proxy.MocksFile == "" && cfg.Proxy.SSM.Service == "" {
		studioURL = "http://localhost:3001"
	}
	cfg.Proxy.Studio.URL = studioURL

	projectID := *projectIDFlag
	if projectID == "" {
		projectID = os.Getenv("STUDIO_PROJECT_ID")
	}
	if projectID == "" && cfg.Proxy.Project.ID != "" {
		projectID = cfg.Proxy.Project.ID
	}
	if projectID == "" {
		projectID = "proj_demo"
	}
	cfg.Proxy.Project.ID = projectID

	// 4. Resolve Ports (CLI flags override config file)
	inPort := *portFlag
	if inPort == "" && cfg.Proxy.Listeners.Ingress.Address != "" {
		inPort = cleanPort(cfg.Proxy.Listeners.Ingress.Address)
	}
	if inPort == "" {
		inPort = "8080"
	}

	tlsPort := *tlsPortFlag
	if tlsPort == "" && cfg.Proxy.Listeners.Ingress.TLSAddress != "" {
		tlsPort = cleanPort(cfg.Proxy.Listeners.Ingress.TLSAddress)
	}
	if tlsPort == "" && os.Getenv("TLS_PORT") != "" {
		tlsPort = cleanPort(os.Getenv("TLS_PORT"))
	}
	if tlsPort == "" {
		tlsPort = "443"
	}

	appPort := *appPortFlag
	if appPort == "" && cfg.Proxy.Listeners.Ingress.Upstream != "" {
		appPort = extractPortFromURL(cfg.Proxy.Listeners.Ingress.Upstream)
	}
	if appPort == "" {
		appPort = "8081"
	}

	egressPort := *egressPortFlag
	if egressPort == "" && cfg.Proxy.Listeners.Egress.Address != "" {
		egressPort = cleanPort(cfg.Proxy.Listeners.Egress.Address)
	}
	if egressPort == "" {
		egressPort = "8085"
	}

	cfg.Proxy.Listeners.Ingress.Enabled = true
	cfg.Proxy.Listeners.Ingress.Address = ":" + inPort
	cfg.Proxy.Listeners.Ingress.TLSEnabled = true
	cfg.Proxy.Listeners.Ingress.TLSAddress = ":" + tlsPort
	cfg.Proxy.Listeners.Ingress.Upstream = "http://127.0.0.1:" + appPort

	cfg.Proxy.Listeners.Egress.Enabled = true
	cfg.Proxy.Listeners.Egress.Address = ":" + egressPort

	if cfg.Proxy.Context.ScenarioHeader == "" {
		cfg.Proxy.Context.ScenarioHeader = "X-Scenario-Id"
	}

	// 5. Start Proxy in background
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()

	proxyRunner, err := server.StartProxy(ctx, cfg)
	if err != nil {
		log.Fatalf("[Mock Proxy Wrap] Erro ao iniciar proxy: %v", err)
	}
	defer proxyRunner.Shutdown(3 * time.Second)

	log.Printf("[Mock Proxy Wrap] Ingress ativo na porta :%s (HTTP) e :%s (HTTPS) -> encaminhando real para 127.0.0.1:%s", inPort, tlsPort, appPort)
	log.Printf("[Mock Proxy Wrap] Egress ativo na porta :%s (HTTP_PROXY)", egressPort)
	log.Printf("[Mock Proxy Wrap] Iniciando aplicação alvo: %s", strings.Join(cmdArgs, " "))

	// 6. Prepare child process with injected environment
	child := exec.Command(cmdArgs[0], cmdArgs[1:]...)
	child.Stdin = os.Stdin
	child.Stdout = os.Stdout
	child.Stderr = os.Stderr

	childEnv := os.Environ()
	childEnv = append(childEnv,
		"PORT="+appPort,
		"SERVER_PORT="+appPort,
		"HTTP_PROXY=http://127.0.0.1:"+egressPort,
		"http_proxy=http://127.0.0.1:"+egressPort,
		"HTTPS_PROXY=http://127.0.0.1:"+egressPort,
		"https_proxy=http://127.0.0.1:"+egressPort,
	)

	// Inject TLS CA certificate trust for Node.js, Python, cURL, Go
	caDir := cfg.Proxy.Listeners.Egress.TLS.MITM.CADir
	if caDir == "" {
		caDir = "./certs"
	}
	absCADir, _ := filepath.Abs(caDir)
	caCertPath := filepath.Join(absCADir, "ca.crt")
	childEnv = append(childEnv,
		"SSL_CERT_FILE="+caCertPath,
		"NODE_EXTRA_CA_CERTS="+caCertPath,
		"REQUESTS_CA_BUNDLE="+caCertPath,
		"CURL_CA_BUNDLE="+caCertPath,
	)

	// Inject JVM proxy configuration (Java / Kotlin / Spring Boot)
	javaOpts := os.Getenv("JAVA_TOOL_OPTIONS")
	proxyJavaFlags := fmt.Sprintf("-Dhttp.proxyHost=127.0.0.1 -Dhttp.proxyPort=%s -Dhttps.proxyHost=127.0.0.1 -Dhttps.proxyPort=%s", egressPort, egressPort)
	if javaOpts == "" {
		childEnv = append(childEnv, "JAVA_TOOL_OPTIONS="+proxyJavaFlags)
	} else if !strings.Contains(javaOpts, "http.proxyHost") {
		childEnv = append(childEnv, "JAVA_TOOL_OPTIONS="+javaOpts+" "+proxyJavaFlags)
	}
	child.Env = childEnv

	// 7. Start child process
	if err := child.Start(); err != nil {
		log.Fatalf("[Mock Proxy Wrap] Falha ao iniciar processo da aplicação: %v", err)
	}

	// 8. Forward signals to child
	sigChan := make(chan os.Signal, 2)
	signal.Notify(sigChan, os.Interrupt, syscall.SIGTERM)
	go func() {
		for sig := range sigChan {
			if child.Process != nil {
				_ = child.Process.Signal(sig)
			}
		}
	}()

	// 9. Wait for child to exit
	waitErr := child.Wait()
	proxyRunner.Shutdown(3 * time.Second)
	if waitErr != nil {
		if exitErr, ok := waitErr.(*exec.ExitError); ok {
			os.Exit(exitErr.ExitCode())
		}
		log.Printf("[Mock Proxy Wrap] Aplicação encerrou com erro: %v", waitErr)
		os.Exit(1)
	}

	os.Exit(0)
}

func runDirectCommand(cmdArgs []string) {
	child := exec.Command(cmdArgs[0], cmdArgs[1:]...)
	child.Stdin = os.Stdin
	child.Stdout = os.Stdout
	child.Stderr = os.Stderr
	child.Env = os.Environ()

	if err := child.Start(); err != nil {
		log.Fatalf("[Mock Proxy Wrap] Falha ao iniciar processo direto: %v", err)
	}

	sigChan := make(chan os.Signal, 2)
	signal.Notify(sigChan, os.Interrupt, syscall.SIGTERM)
	go func() {
		for sig := range sigChan {
			if child.Process != nil {
				_ = child.Process.Signal(sig)
			}
		}
	}()

	waitErr := child.Wait()
	if waitErr != nil {
		if exitErr, ok := waitErr.(*exec.ExitError); ok {
			os.Exit(exitErr.ExitCode())
		}
		os.Exit(1)
	}
	os.Exit(0)
}

func cleanPort(p string) string {
	p = strings.TrimSpace(p)
	p = strings.TrimPrefix(p, ":")
	return p
}

func extractPortFromURL(rawURL string) string {
	parts := strings.Split(rawURL, ":")
	if len(parts) >= 3 {
		portWithSlash := parts[len(parts)-1]
		return strings.Split(portWithSlash, "/")[0]
	}
	return ""
}
