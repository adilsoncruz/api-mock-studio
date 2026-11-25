package mitm

import (
	"crypto/tls"
	"net"
	"os"
	"path/filepath"
	"testing"
)

func TestCAManagerGenerationAndServing(t *testing.T) {
	tempDir, err := os.MkdirTemp("", "mitm_test_*")
	if err != nil {
		t.Fatalf("failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tempDir)

	cfg := CAConfig{
		CADir:        tempDir,
		Organization: "Test Org",
		CommonName:   "Test CA",
		ValidityDays: 1,
	}

	mgr, err := NewCAManager(cfg)
	if err != nil {
		t.Fatalf("NewCAManager error: %v", err)
	}

	// Verify CA files created
	if !fileExists(filepath.Join(tempDir, "ca.crt")) || !fileExists(filepath.Join(tempDir, "ca.key")) {
		t.Fatalf("CA files were not written to disk")
	}

	// Verify dynamic cert creation
	cert, err := mgr.GetCertificate("api.example.com:443")
	if err != nil {
		t.Fatalf("GetCertificate error: %v", err)
	}
	if cert == nil || len(cert.Certificate) == 0 {
		t.Fatalf("invalid generated certificate")
	}

	// Verify cache returns identical certificate
	certCached, err := mgr.GetCertificate("api.example.com")
	if err != nil {
		t.Fatalf("GetCertificate error: %v", err)
	}
	if cert != certCached {
		t.Errorf("expected cached pointer to be returned")
	}

	// Verify reload from disk
	mgr2, err := NewCAManager(cfg)
	if err != nil {
		t.Fatalf("Failed to reload existing CA: %v", err)
	}
	if mgr2.caCert.Subject.CommonName != "Test CA" {
		t.Errorf("Unexpected common name: %s", mgr2.caCert.Subject.CommonName)
	}
}

func TestHostFilter(t *testing.T) {
	tests := []struct {
		patterns []string
		host     string
		expected bool
	}{
		{patterns: []string{"*"}, host: "anything.com", expected: true},
		{patterns: []string{}, host: "default.com", expected: true},
		{patterns: []string{"api.foo.com"}, host: "api.foo.com:443", expected: true},
		{patterns: []string{"api.foo.com"}, host: "other.foo.com", expected: false},
		{patterns: []string{"*.foo.com"}, host: "api.foo.com", expected: true},
		{patterns: []string{"*.foo.com"}, host: "foo.com", expected: true},
		{patterns: []string{"*.foo.com"}, host: "sub.api.foo.com", expected: true},
		{patterns: []string{"*.foo.com"}, host: "badfoo.com", expected: false},
	}

	for _, tc := range tests {
		filter := NewHostFilter(tc.patterns)
		actual := filter.ShouldIntercept(tc.host)
		if actual != tc.expected {
			t.Errorf("HostFilter(%v).ShouldIntercept(%q) = %v; want %v", tc.patterns, tc.host, actual, tc.expected)
		}
	}
}

func TestCAManagerTLSHandshake(t *testing.T) {
	tempDir, err := os.MkdirTemp("", "mitm_tls_test_*")
	if err != nil {
		t.Fatalf("failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tempDir)

	mgr, err := NewCAManager(CAConfig{CADir: tempDir})
	if err != nil {
		t.Fatalf("NewCAManager error: %v", err)
	}

	serverTLS := mgr.TLSConfig("local.test")

	// In-memory pipe to test actual TLS handshake
	serverConn, clientConn := net.Pipe()
	defer serverConn.Close()
	defer clientConn.Close()

	errChan := make(chan error, 1)
	go func() {
		tlsServer := tls.Server(serverConn, serverTLS)
		errChan <- tlsServer.Handshake()
	}()

	clientTLS := &tls.Config{
		ServerName:         "local.test",
		InsecureSkipVerify: true, // we skip verification just to test protocol handshake
	}
	tlsClient := tls.Client(clientConn, clientTLS)
	if err := tlsClient.Handshake(); err != nil {
		t.Fatalf("client handshake failed: %v", err)
	}
	if err := <-errChan; err != nil {
		t.Fatalf("server handshake failed: %v", err)
	}
}
