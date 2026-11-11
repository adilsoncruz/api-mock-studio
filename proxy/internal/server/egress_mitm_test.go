package server

import (
	"crypto/tls"
	"crypto/x509"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/org/scenario-mock-platform/proxy/internal/cache"
	proxyctx "github.com/org/scenario-mock-platform/proxy/internal/context"
	"github.com/org/scenario-mock-platform/proxy/internal/matcher"
	"github.com/org/scenario-mock-platform/proxy/internal/mitm"
)

func TestEgressMITM_MockedHTTPS(t *testing.T) {
	// 1. Setup temporary CA directory
	tempDir, err := os.MkdirTemp("", "mitm_egress_test_*")
	if err != nil {
		t.Fatalf("failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tempDir)

	caMgr, err := mitm.NewCAManager(mitm.CAConfig{CADir: tempDir})
	if err != nil {
		t.Fatalf("failed to create CA manager: %v", err)
	}

	// 2. Setup mock cache and engine
	localCache := cache.NewLocalCache()
	localCache.Update([]cache.MockDefinition{
		{
			ID:         "mock_https_checkout",
			ScenarioID: "scen_test",
			Status:     "ACTIVE",
			Method:     "POST",
			Endpoint:   "/v1/checkout",
			Response: cache.MockResponse{
				Status: 201,
				Headers: map[string]string{
					"Content-Type":  "application/json",
					"X-Mock-Source": "MITM-Egress",
				},
				Body: `{"status":"approved","payment_id":"pay_999"}`,
			},
		},
	}, 1)

	resolver := proxyctx.NewResolver(proxyctx.Config{
		HeaderName:        "X-Scenario-Id",
		DefaultScenarioID: "scen_test",
		ProjectID:         "proj_test",
	})
	engine := matcher.NewEngine(localCache)
	hostFilter := mitm.NewHostFilter([]string{"*"})

	egressSrv := NewEgressServer(":0", resolver, engine, nil, caMgr, hostFilter)
	proxyHttpServer := httptest.NewServer(egressSrv)
	defer proxyHttpServer.Close()

	// 3. Setup client trusting the generated CA and using proxy
	caCertPEM, err := os.ReadFile(filepath.Join(tempDir, "ca.crt"))
	if err != nil {
		t.Fatalf("failed to read ca.crt: %v", err)
	}
	rootCAs := x509.NewCertPool()
	if !rootCAs.AppendCertsFromPEM(caCertPEM) {
		t.Fatalf("failed to append ca.crt to pool")
	}

	proxyURL, _ := url.Parse(proxyHttpServer.URL)
	client := &http.Client{
		Transport: &http.Transport{
			Proxy: http.ProxyURL(proxyURL),
			TLSClientConfig: &tls.Config{
				RootCAs: rootCAs,
			},
		},
		Timeout: 5 * time.Second,
	}

	// 4. Perform HTTPS request through proxy
	req, err := http.NewRequest("POST", "https://api.pagamentos.com/v1/checkout", nil)
	if err != nil {
		t.Fatalf("failed to create request: %v", err)
	}
	req.Header.Set("X-Scenario-Id", "scen_test")

	resp, err := client.Do(req)
	if err != nil {
		t.Fatalf("HTTPS client.Do failed through MITM proxy: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 201 {
		t.Errorf("expected status 201, got %d", resp.StatusCode)
	}
	if resp.Header.Get("X-Mock-Source") != "MITM-Egress" {
		t.Errorf("expected X-Mock-Source MITM-Egress, got %q", resp.Header.Get("X-Mock-Source"))
	}
	body, _ := io.ReadAll(resp.Body)
	if string(body) != `{"status":"approved","payment_id":"pay_999"}` {
		t.Errorf("unexpected body: %s", string(body))
	}
}

func TestEgressMITM_FallbackRealHTTPS(t *testing.T) {
	// 1. Setup real HTTPS upstream server
	upstreamServer := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Upstream", "RealHTTPS")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"upstream":"ok"}`))
	}))
	defer upstreamServer.Close()

	upstreamURL, _ := url.Parse(upstreamServer.URL)

	// 2. Setup CA and proxy
	tempDir, err := os.MkdirTemp("", "mitm_fallback_test_*")
	if err != nil {
		t.Fatalf("failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tempDir)

	caMgr, err := mitm.NewCAManager(mitm.CAConfig{CADir: tempDir})
	if err != nil {
		t.Fatalf("failed to create CA manager: %v", err)
	}

	localCache := cache.NewLocalCache() // empty mocks
	resolver := proxyctx.NewResolver(proxyctx.Config{
		DefaultScenarioID: "scen_test",
	})
	engine := matcher.NewEngine(localCache)
	hostFilter := mitm.NewHostFilter([]string{"*"})

	// Configure proxy to skip upstream TLS verification in test (because upstreamServer uses a test self-signed cert)
	os.Setenv("PROXY_TLS_INSECURE_SKIP_VERIFY", "true")
	defer os.Unsetenv("PROXY_TLS_INSECURE_SKIP_VERIFY")

	egressSrv := NewEgressServer(":0", resolver, engine, nil, caMgr, hostFilter)
	proxyHttpServer := httptest.NewServer(egressSrv)
	defer proxyHttpServer.Close()

	// 3. Client trusts CA
	caCertPEM, err := os.ReadFile(filepath.Join(tempDir, "ca.crt"))
	if err != nil {
		t.Fatalf("failed to read ca.crt: %v", err)
	}
	rootCAs := x509.NewCertPool()
	rootCAs.AppendCertsFromPEM(caCertPEM)

	proxyURL, _ := url.Parse(proxyHttpServer.URL)
	client := &http.Client{
		Transport: &http.Transport{
			Proxy: http.ProxyURL(proxyURL),
			TLSClientConfig: &tls.Config{
				RootCAs: rootCAs,
			},
		},
		Timeout: 5 * time.Second,
	}

	// 4. Call upstream through proxy (unmatched, should fallback to real upstream)
	req, _ := http.NewRequest("GET", upstreamServer.URL+"/real-path", nil)
	req.Host = upstreamURL.Host
	resp, err := client.Do(req)
	if err != nil {
		t.Fatalf("fallback request failed: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		t.Errorf("expected status 200 from upstream, got %d", resp.StatusCode)
	}
	if resp.Header.Get("X-Upstream") != "RealHTTPS" {
		t.Errorf("expected X-Upstream header, got %q", resp.Header.Get("X-Upstream"))
	}
	body, _ := io.ReadAll(resp.Body)
	if string(body) != `{"upstream":"ok"}` {
		t.Errorf("unexpected body: %s", string(body))
	}
}
