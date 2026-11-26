package mitm

import (
	"crypto/rand"
	"crypto/rsa"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/pem"
	"fmt"
	"math/big"
	"net"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type CAConfig struct {
	CADir        string
	Organization string
	CommonName   string
	ValidityDays int
}

type CAManager struct {
	config    CAConfig
	caCert    *x509.Certificate
	caKey     *rsa.PrivateKey
	certCache sync.Map // map[string]*tls.Certificate
	certMu    sync.Mutex
}

// NewCAManager loads or creates a CA authority and initializes the certificate cache.
func NewCAManager(cfg CAConfig) (*CAManager, error) {
	if cfg.CADir == "" {
		cfg.CADir = "./certs"
	}
	if cfg.Organization == "" {
		cfg.Organization = "Scenario Mock Platform CA"
	}
	if cfg.CommonName == "" {
		cfg.CommonName = "Scenario Mock Local Root CA"
	}
	if cfg.ValidityDays <= 0 {
		cfg.ValidityDays = 3650 // 10 years
	}

	mgr := &CAManager{
		config: cfg,
	}

	if err := mgr.loadOrCreateCA(); err != nil {
		return nil, fmt.Errorf("failed to initialize CA: %w", err)
	}

	return mgr, nil
}

func (m *CAManager) loadOrCreateCA() error {
	if err := os.MkdirAll(m.config.CADir, 0755); err != nil {
		return fmt.Errorf("failed to create certs dir: %w", err)
	}

	certPath := filepath.Join(m.config.CADir, "ca.crt")
	keyPath := filepath.Join(m.config.CADir, "ca.key")

	certExists := fileExists(certPath)
	keyExists := fileExists(keyPath)

	if certExists && keyExists {
		return m.loadCA(certPath, keyPath)
	}

	return m.generateCA(certPath, keyPath)
}

func fileExists(path string) bool {
	info, err := os.Stat(path)
	return err == nil && !info.IsDir()
}

func (m *CAManager) loadCA(certPath, keyPath string) error {
	certPEM, err := os.ReadFile(certPath)
	if err != nil {
		return err
	}
	block, _ := pem.Decode(certPEM)
	if block == nil || block.Type != "CERTIFICATE" {
		return fmt.Errorf("invalid CA certificate PEM in %s", certPath)
	}
	caCert, err := x509.ParseCertificate(block.Bytes)
	if err != nil {
		return err
	}

	keyPEM, err := os.ReadFile(keyPath)
	if err != nil {
		return err
	}
	keyBlock, _ := pem.Decode(keyPEM)
	if keyBlock == nil {
		return fmt.Errorf("invalid CA private key PEM in %s", keyPath)
	}
	caKey, err := x509.ParsePKCS1PrivateKey(keyBlock.Bytes)
	if err != nil {
		// Try PKCS8 if PKCS1 fails
		parsedKey, errPkcs8 := x509.ParsePKCS8PrivateKey(keyBlock.Bytes)
		if errPkcs8 != nil {
			return fmt.Errorf("failed to parse CA private key: %v (pkcs8: %v)", err, errPkcs8)
		}
		rsaKey, ok := parsedKey.(*rsa.PrivateKey)
		if !ok {
			return fmt.Errorf("CA private key is not RSA")
		}
		caKey = rsaKey
	}

	m.caCert = caCert
	m.caKey = caKey
	return nil
}

func (m *CAManager) generateCA(certPath, keyPath string) error {
	caKey, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		return fmt.Errorf("failed to generate CA private key: %w", err)
	}

	serialNumberLimit := new(big.Int).Lsh(big.NewInt(1), 128)
	serialNumber, err := rand.Int(rand.Reader, serialNumberLimit)
	if err != nil {
		return fmt.Errorf("failed to generate serial number: %w", err)
	}

	now := time.Now()
	template := x509.Certificate{
		SerialNumber: serialNumber,
		Subject: pkix.Name{
			Organization: []string{m.config.Organization},
			CommonName:   m.config.CommonName,
		},
		NotBefore:             now.Add(-1 * time.Hour),
		NotAfter:              now.Add(time.Duration(m.config.ValidityDays) * 24 * time.Hour),
		KeyUsage:              x509.KeyUsageCertSign | x509.KeyUsageCRLSign | x509.KeyUsageDigitalSignature,
		BasicConstraintsValid: true,
		IsCA:                  true,
		MaxPathLen:            2,
	}

	certDER, err := x509.CreateCertificate(rand.Reader, &template, &template, &caKey.PublicKey, caKey)
	if err != nil {
		return fmt.Errorf("failed to create CA certificate: %w", err)
	}

	certOut, err := os.OpenFile(certPath, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0644)
	if err != nil {
		return err
	}
	defer certOut.Close()
	if err := pem.Encode(certOut, &pem.Block{Type: "CERTIFICATE", Bytes: certDER}); err != nil {
		return err
	}

	keyOut, err := os.OpenFile(keyPath, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer keyOut.Close()
	if err := pem.Encode(keyOut, &pem.Block{Type: "RSA PRIVATE KEY", Bytes: x509.MarshalPKCS1PrivateKey(caKey)}); err != nil {
		return err
	}

	parsedCert, err := x509.ParseCertificate(certDER)
	if err != nil {
		return err
	}

	m.caCert = parsedCert
	m.caKey = caKey
	return nil
}

// GetCertificate returns or dynamically generates a certificate for the specified serverName.
func (m *CAManager) GetCertificate(serverName string) (*tls.Certificate, error) {
	host := serverName
	if h, _, err := net.SplitHostPort(serverName); err == nil {
		host = h
	}
	host = strings.TrimSpace(host)
	if host == "" {
		host = "localhost"
	}

	if val, ok := m.certCache.Load(host); ok {
		return val.(*tls.Certificate), nil
	}

	m.certMu.Lock()
	defer m.certMu.Unlock()

	// Double-check after acquiring lock to avoid duplicate key generation
	if val, ok := m.certCache.Load(host); ok {
		return val.(*tls.Certificate), nil
	}

	cert, err := m.generateHostCert(host)
	if err != nil {
		return nil, err
	}

	m.certCache.Store(host, cert)
	return cert, nil
}

func (m *CAManager) generateHostCert(host string) (*tls.Certificate, error) {
	privKey, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		return nil, fmt.Errorf("failed to generate host key: %w", err)
	}

	serialNumberLimit := new(big.Int).Lsh(big.NewInt(1), 128)
	serialNumber, err := rand.Int(rand.Reader, serialNumberLimit)
	if err != nil {
		return nil, fmt.Errorf("failed to generate serial number: %w", err)
	}

	now := time.Now()
	template := x509.Certificate{
		SerialNumber: serialNumber,
		Subject: pkix.Name{
			Organization: []string{m.config.Organization},
			CommonName:   host,
		},
		NotBefore:   now.Add(-1 * time.Hour),
		NotAfter:    now.Add(365 * 24 * time.Hour), // 1 year for generated certs
		KeyUsage:    x509.KeyUsageDigitalSignature | x509.KeyUsageKeyEncipherment,
		ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth, x509.ExtKeyUsageClientAuth},
	}

	if ip := net.ParseIP(host); ip != nil {
		template.IPAddresses = []net.IP{ip}
	} else {
		template.DNSNames = []string{host}
	}

	certDER, err := x509.CreateCertificate(rand.Reader, &template, m.caCert, &privKey.PublicKey, m.caKey)
	if err != nil {
		return nil, fmt.Errorf("failed to sign host cert for %s: %w", host, err)
	}

	tlsCert := &tls.Certificate{
		Certificate: [][]byte{certDER, m.caCert.Raw},
		PrivateKey:  privKey,
	}

	return tlsCert, nil
}

// TLSConfig returns a *tls.Config configured to dynamically resolve certificates for any client SNI.
func (m *CAManager) TLSConfig(fallbackHost string) *tls.Config {
	return &tls.Config{
		GetCertificate: func(hello *tls.ClientHelloInfo) (*tls.Certificate, error) {
			target := hello.ServerName
			if target == "" {
				target = fallbackHost
			}
			return m.GetCertificate(target)
		},
	}
}
