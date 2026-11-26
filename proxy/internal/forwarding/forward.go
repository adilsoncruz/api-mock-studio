package forwarding

import (
	"bytes"
	"crypto/tls"
	"io"
	"net"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"
)

type EgressForwarder struct {
	transport *http.Transport
	tunnelsMu sync.Mutex
	tunnels   map[net.Conn]struct{}
}

func NewEgressForwarder() *EgressForwarder {
	insecure := os.Getenv("PROXY_TLS_INSECURE_SKIP_VERIFY") == "true"
	return &EgressForwarder{
		tunnels: make(map[net.Conn]struct{}),
		transport: &http.Transport{
			Proxy: nil, // Direct connection to upstream
			DialContext: (&net.Dialer{
				Timeout:   10 * time.Second,
				KeepAlive: 30 * time.Second,
			}).DialContext,
			ForceAttemptHTTP2:     false,
			MaxIdleConns:          100,
			IdleConnTimeout:       90 * time.Second,
			TLSHandshakeTimeout:   10 * time.Second,
			ExpectContinueTimeout: 1 * time.Second,
			TLSClientConfig: &tls.Config{
				InsecureSkipVerify: insecure,
			},
		},
	}
}

// ForwardHTTP forwards regular HTTP/HTTPS requests to target host.
func (f *EgressForwarder) ForwardHTTP(w http.ResponseWriter, r *http.Request) (int, string, error) {
	outReq := r.Clone(r.Context())
	outReq.RequestURI = ""

	// If URL is relative, construct absolute URL from Host
	if outReq.URL.Scheme == "" {
		outReq.URL.Scheme = "http"
	}
	if outReq.URL.Host == "" {
		outReq.URL.Host = r.Host
	}

	// Remove hop-by-hop headers
	removeHopByHopHeaders(outReq.Header)

	resp, err := f.transport.RoundTrip(outReq)
	if err != nil {
		http.Error(w, "Bad Gateway: "+err.Error(), http.StatusBadGateway)
		return http.StatusBadGateway, "", err
	}
	defer resp.Body.Close()

	// Copy response headers
	for k, vv := range resp.Header {
		for _, v := range vv {
			w.Header().Add(k, v)
		}
	}
	w.WriteHeader(resp.StatusCode)

	var buf bytes.Buffer
	tee := io.TeeReader(resp.Body, &buf)
	_, _ = io.Copy(w, tee)

	return resp.StatusCode, buf.String(), nil
}

// HandleConnect handles HTTP CONNECT tunneling for HTTPS passthrough.
func (f *EgressForwarder) HandleConnect(w http.ResponseWriter, r *http.Request) {
	destConn, err := net.DialTimeout("tcp", r.Host, 10*time.Second)
	if err != nil {
		http.Error(w, err.Error(), http.StatusServiceUnavailable)
		return
	}

	hijacker, ok := w.(http.Hijacker)
	if !ok {
		_ = destConn.Close()
		http.Error(w, "Hijacking not supported", http.StatusInternalServerError)
		return
	}

	clientConn, _, err := hijacker.Hijack()
	if err != nil {
		_ = destConn.Close()
		http.Error(w, err.Error(), http.StatusServiceUnavailable)
		return
	}

	f.trackConn(destConn)
	f.trackConn(clientConn)

	var closeOnce sync.Once
	closeBoth := func() {
		closeOnce.Do(func() {
			f.untrackConn(destConn)
			f.untrackConn(clientConn)
			_ = destConn.Close()
			_ = clientConn.Close()
		})
	}
	defer closeBoth()

	// Send 200 Connection Established to client
	if _, err := clientConn.Write([]byte("HTTP/1.1 200 Connection Established\r\n\r\n")); err != nil {
		return
	}

	// Pipe bidirectionally; close both connections when either direction finishes
	var wg sync.WaitGroup
	wg.Add(1)
	go func() {
		defer wg.Done()
		defer closeBoth()
		_, _ = io.Copy(destConn, clientConn)
	}()

	_, _ = io.Copy(clientConn, destConn)
	closeBoth()
	wg.Wait()
}

func (f *EgressForwarder) trackConn(c net.Conn) {
	f.tunnelsMu.Lock()
	f.tunnels[c] = struct{}{}
	f.tunnelsMu.Unlock()
}

func (f *EgressForwarder) untrackConn(c net.Conn) {
	f.tunnelsMu.Lock()
	delete(f.tunnels, c)
	f.tunnelsMu.Unlock()
}

// CloseAllTunnels closes all active hijacked CONNECT tunnel connections.
func (f *EgressForwarder) CloseAllTunnels() {
	f.tunnelsMu.Lock()
	defer f.tunnelsMu.Unlock()
	for c := range f.tunnels {
		_ = c.Close()
	}
	f.tunnels = make(map[net.Conn]struct{})
}

func removeHopByHopHeaders(h http.Header) {
	hopHeaders := []string{
		"Connection",
		"Keep-Alive",
		"Proxy-Authenticate",
		"Proxy-Authorization",
		"Te",
		"Trailers",
		"Transfer-Encoding",
		"Upgrade",
		"Proxy-Connection",
	}
	for _, header := range hopHeaders {
		h.Del(header)
		h.Del(strings.ToLower(header))
	}
}
