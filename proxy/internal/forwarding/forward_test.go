package forwarding

import (
	"bufio"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestEgressForwarder_HandleConnect_MutualClose(t *testing.T) {
	// 1. Upstream TCP server that echoes back
	echoListener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("failed to listen: %v", err)
	}
	defer echoListener.Close()

	go func() {
		conn, err := echoListener.Accept()
		if err != nil {
			return
		}
		defer conn.Close()

		reader := bufio.NewReader(conn)
		for {
			line, err := reader.ReadString('\n')
			if err != nil {
				return
			}
			_, _ = conn.Write([]byte("ECHO:" + line))
		}
	}()

	fwd := NewEgressForwarder()

	// 2. HTTP Server handling CONNECT
	proxyServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fwd.HandleConnect(w, r)
	}))
	defer proxyServer.Close()

	// 3. Client connects to proxyServer and sends CONNECT
	clientConn, err := net.Dial("tcp", proxyServer.Listener.Addr().String())
	if err != nil {
		t.Fatalf("failed to connect to proxy: %v", err)
	}

	connectReq := "CONNECT " + echoListener.Addr().String() + " HTTP/1.1\r\nHost: " + echoListener.Addr().String() + "\r\n\r\n"
	_, err = clientConn.Write([]byte(connectReq))
	if err != nil {
		t.Fatalf("failed to send CONNECT: %v", err)
	}

	reader := bufio.NewReader(clientConn)
	statusLine, err := reader.ReadString('\n')
	if err != nil {
		t.Fatalf("failed to read CONNECT response: %v", err)
	}
	if !strings.Contains(statusLine, "200") {
		t.Fatalf("unexpected CONNECT status: %s", statusLine)
	}
	// Read blank line
	_, _ = reader.ReadString('\n')

	// Send data through tunnel
	_, _ = clientConn.Write([]byte("hello\n"))
	respLine, err := reader.ReadString('\n')
	if err != nil {
		t.Fatalf("failed to read echoed data: %v", err)
	}
	if respLine != "ECHO:hello\n" {
		t.Fatalf("unexpected echo response: %q", respLine)
	}

	// Close client conn and ensure no leak
	_ = clientConn.Close()

	// Verify CloseAllTunnels executes cleanly
	fwd.CloseAllTunnels()
}
