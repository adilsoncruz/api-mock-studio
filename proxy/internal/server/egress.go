package server

import (
	"crypto/tls"
	"log"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/org/scenario-mock-platform/proxy/internal/context"
	"github.com/org/scenario-mock-platform/proxy/internal/forwarding"
	"github.com/org/scenario-mock-platform/proxy/internal/matcher"
	"github.com/org/scenario-mock-platform/proxy/internal/mitm"
	"github.com/org/scenario-mock-platform/proxy/internal/normalize"
	"github.com/org/scenario-mock-platform/proxy/internal/recorder"
	"github.com/org/scenario-mock-platform/proxy/internal/response"
)

type EgressServer struct {
	addr       string
	forwarder  *forwarding.EgressForwarder
	resolver   *context.Resolver
	engine     *matcher.Engine
	recorder   *recorder.TrafficRecorder
	caManager  *mitm.CAManager
	mitmFilter *mitm.HostFilter
}

func NewEgressServer(
	addr string,
	resolver *context.Resolver,
	engine *matcher.Engine,
	recorder *recorder.TrafficRecorder,
	caManager *mitm.CAManager,
	mitmFilter *mitm.HostFilter,
) *EgressServer {
	return &EgressServer{
		addr:       addr,
		forwarder:  forwarding.NewEgressForwarder(),
		resolver:   resolver,
		engine:     engine,
		recorder:   recorder,
		caManager:  caManager,
		mitmFilter: mitmFilter,
	}
}

func (s *EgressServer) CloseTunnels() {
	if s.forwarder != nil {
		s.forwarder.CloseAllTunnels()
	}
}

func (s *EgressServer) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// Handle TLS CONNECT tunnel
	if r.Method == http.MethodConnect {
		if s.caManager != nil && s.mitmFilter != nil && s.mitmFilter.ShouldIntercept(r.Host) {
			s.handleConnectMITM(w, r)
			return
		}
		s.forwarder.HandleConnect(w, r)
		return
	}

	// Health check endpoint
	if r.URL.Path == "/health" || r.URL.Path == "/health/live" {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"status":"UP"}`))
		return
	}

	s.handleRequest(w, r)
}

func (s *EgressServer) handleRequest(w http.ResponseWriter, r *http.Request) {
	start := time.Now()
	pReq, err := normalize.Normalize(r, normalize.DirectionEgress, 1048576)
	if err != nil {
		http.Error(w, "Bad Request: "+err.Error(), http.StatusBadRequest)
		return
	}

	s.resolver.Resolve(pReq)
	r.Header.Set("X-Trace-Id", pReq.TraceID)
	w.Header().Set("X-Trace-Id", pReq.TraceID)

	match, err := s.engine.Match(r.Context(), pReq)
	if err != nil {
		log.Printf("[Egress] Match error: %v", err)
	}

	parentEp := r.Header.Get("X-Parent-Endpoint")
	originApi := r.Header.Get("X-Origin-Api")

	// Extract incoming headers, scheme, and protocol
	reqHeaders := make(map[string]string)
	for k, vals := range r.Header {
		if len(vals) > 0 {
			reqHeaders[k] = strings.Join(vals, ", ")
		}
	}
	scheme := pReq.Scheme
	if scheme == "" {
		if r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https" {
			scheme = "https"
		} else {
			scheme = "http"
		}
	}
	proto := r.Proto

	if match != nil && match.Matched {
		log.Printf("[Egress] Mock resolved: %s (scenario: %s, trace: %s, scheme: %s, proto: %s, method: %s, host: %s, path: %s)",
			match.MockID, pReq.ScenarioID, pReq.TraceID, scheme, proto, pReq.Method, pReq.Host, pReq.Path)
		response.WriteMockResponse(r.Context(), w, match.Response)

		// Record telemetry
		if s.recorder != nil {
			diag := match.DiagnosticSummary
			if diag == "" {
				diag = "Mock interceptado e resolvido pelo Mock Proxy (Egress)."
			}
			s.recorder.Record(recorder.TelemetryEvent{
				TraceID:             pReq.TraceID,
				ExecutionID:         pReq.TraceID,
				ScenarioID:          pReq.ScenarioID,
				ExecutionMode:       "MOCKED",
				Method:              pReq.Method,
				Scheme:              scheme,
				Protocol:            proto,
				Host:                pReq.Host,
				Endpoint:            pReq.Path,
				HttpStatus:          match.Response.StatusCode,
				DurationMs:          time.Since(start).Milliseconds(),
				SelectedMockId:      match.MockID,
				SelectedMockName:    match.MockName,
				MatchingResult:      "MATCHED",
				ResolutionStrategy:  match.ResolutionStrategy,
				Score:               match.Score,
				EvaluatedRulesCount: len(match.MatchedRules),
				ParentEndpoint:      parentEp,
				OriginApiId:         originApi,
				RequestHeaders:      reqHeaders,
				RequestBody:         string(pReq.Body),
				ResponseBody:        string(match.Response.Body),
				DiagnosticSummary:   diag,
			})
		}
		return
	}

	// Fallback: forward HTTP/HTTPS to real destination
	statusCode, respBody, _ := s.forwarder.ForwardHTTP(w, r)

	// Record telemetry for real passthrough
	if s.recorder != nil {
		s.recorder.Record(recorder.TelemetryEvent{
			TraceID:           pReq.TraceID,
			ExecutionID:       pReq.TraceID,
			ScenarioID:        pReq.ScenarioID,
			ExecutionMode:     "REAL_CALL",
			Method:            pReq.Method,
			Scheme:            scheme,
			Protocol:          proto,
			Host:              pReq.Host,
			Endpoint:          pReq.Path,
			HttpStatus:        statusCode,
			DurationMs:        time.Since(start).Milliseconds(),
			ParentEndpoint:    parentEp,
			OriginApiId:       originApi,
			RequestHeaders:    reqHeaders,
			RequestBody:       string(pReq.Body),
			ResponseBody:      respBody,
			DiagnosticSummary: "Chamada real encaminhada pelo Mock Proxy com sucesso.",
		})
	}
}

func (s *EgressServer) handleConnectMITM(w http.ResponseWriter, r *http.Request) {
	hijacker, ok := w.(http.Hijacker)
	if !ok {
		http.Error(w, "Hijacking not supported", http.StatusInternalServerError)
		return
	}

	clientConn, _, err := hijacker.Hijack()
	if err != nil {
		http.Error(w, err.Error(), http.StatusServiceUnavailable)
		return
	}

	// Send HTTP/1.1 200 Connection Established to client
	if _, err := clientConn.Write([]byte("HTTP/1.1 200 Connection Established\r\n\r\n")); err != nil {
		_ = clientConn.Close()
		return
	}

	targetHost := r.Host
	tlsConfig := s.caManager.TLSConfig(targetHost)
	tlsConn := tls.Server(clientConn, tlsConfig)
	if err := tlsConn.Handshake(); err != nil {
		log.Printf("[Egress MITM] TLS handshake failed for host %s: %v", targetHost, err)
		_ = tlsConn.Close()
		return
	}

	listener := newOneConnListener(tlsConn)
	defer listener.Close()

	srv := &http.Server{
		ConnState: func(c net.Conn, state http.ConnState) {
			if state == http.StateClosed || state == http.StateHijacked {
				_ = listener.Close()
			}
		},
		Handler: http.HandlerFunc(func(rw http.ResponseWriter, req *http.Request) {
			if req.URL.Scheme == "" {
				req.URL.Scheme = "https"
			}
			if req.URL.Host == "" {
				req.URL.Host = targetHost
			}
			if req.Host == "" {
				req.Host = targetHost
			}
			s.handleRequest(rw, req)
		}),
	}

	_ = srv.Serve(listener)
}

type oneConnListener struct {
	conn       net.Conn
	acceptOnce sync.Once
	closeOnce  sync.Once
	doneChan   chan struct{}
}

func newOneConnListener(conn net.Conn) *oneConnListener {
	return &oneConnListener{
		conn:     conn,
		doneChan: make(chan struct{}),
	}
}

func (l *oneConnListener) Accept() (net.Conn, error) {
	var c net.Conn
	l.acceptOnce.Do(func() {
		c = l.conn
	})
	if c != nil {
		return c, nil
	}
	<-l.doneChan
	return nil, net.ErrClosed
}

func (l *oneConnListener) Close() error {
	l.closeOnce.Do(func() {
		close(l.doneChan)
	})
	return l.conn.Close()
}

func (l *oneConnListener) Addr() net.Addr {
	return l.conn.LocalAddr()
}
