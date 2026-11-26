package mitm

import (
	"crypto/tls"
	"os"
	"sync"
	"testing"
)

func TestCAManager_ConcurrentGetCertificate(t *testing.T) {
	tempDir, err := os.MkdirTemp("", "mitm_concurrent_test_*")
	if err != nil {
		t.Fatalf("failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tempDir)

	mgr, err := NewCAManager(CAConfig{CADir: tempDir})
	if err != nil {
		t.Fatalf("NewCAManager error: %v", err)
	}

	const concurrency = 20
	const host = "api.concurrent-test.internal"
	certs := make([]*tls.Certificate, concurrency)
	errors := make([]error, concurrency)

	var wg sync.WaitGroup
	wg.Add(concurrency)

	startGate := make(chan struct{})

	for i := 0; i < concurrency; i++ {
		idx := i
		go func() {
			defer wg.Done()
			<-startGate
			cert, err := mgr.GetCertificate(host)
			certs[idx] = cert
			errors[idx] = err
		}()
	}

	// Release all goroutines at once to stress the double-checked lock
	close(startGate)
	wg.Wait()

	for i, err := range errors {
		if err != nil {
			t.Fatalf("goroutine %d failed to get cert: %v", i, err)
		}
		if certs[i] == nil {
			t.Fatalf("goroutine %d received nil cert", i)
		}
	}

	// All goroutines must share the exact same generated certificate pointer
	firstCert := certs[0]
	for i := 1; i < concurrency; i++ {
		if certs[i] != firstCert {
			t.Errorf("goroutine %d got different certificate instance (%p != %p)", i, certs[i], firstCert)
		}
	}
}
