package studio

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
)

// fakeGateway simula o gateway NoSQL corporativo e registra os headers recebidos.
func fakeGateway(t *testing.T, validToken string) (*httptest.Server, func() []string) {
	t.Helper()
	var mu sync.Mutex
	var seen []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		seen = append(seen, r.Header.Get("Authorization"))
		mu.Unlock()
		if r.Header.Get("Authorization") != "Bearer "+validToken {
			w.WriteHeader(http.StatusUnauthorized)
			_, _ = w.Write([]byte(`{"error":"token expired"}`))
			return
		}
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/settings":
			_, _ = w.Write([]byte(`{"workspaceName":"Corp"}`))
		case "/mocks":
			_, _ = w.Write([]byte(`[{"id":"mck_1","scenarioId":"scn","method":"GET","endpoint":"/x","status":"Ativo"}]`))
		default:
			_, _ = w.Write([]byte(`[]`))
		}
	}))
	return srv, func() []string { mu.Lock(); defer mu.Unlock(); return append([]string(nil), seen...) }
}

func newHTTPStudio(t *testing.T, gatewayURL string) http.Handler {
	t.Helper()
	h, err := NewHandler(Options{Config: Config{
		StorageType:    "http",
		HTTPBaseURL:    gatewayURL,
		HTTPTimeoutMs:  2000,
		ForwardHeaders: []string{"Authorization"},
	}})
	if err != nil {
		t.Fatal(err)
	}
	return h
}

func TestHTTPStore_ForwardsUserAuthorizationHeader(t *testing.T) {
	gw, seen := fakeGateway(t, "token-vpn-123")
	defer gw.Close()
	studio := httptest.NewServer(newHTTPStudio(t, gw.URL))
	defer studio.Close()

	req, _ := http.NewRequest(http.MethodGet, studio.URL+"/api/proxy/mocks", nil)
	req.Header.Set("Authorization", "Bearer token-vpn-123")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.StatusCode)
	}
	var body struct {
		Mocks []struct{ ID string } `json:"mocks"`
	}
	_ = json.NewDecoder(resp.Body).Decode(&body)
	if len(body.Mocks) != 1 || body.Mocks[0].ID != "mck_1" {
		t.Fatalf("unexpected mocks: %+v", body.Mocks)
	}
	for _, h := range seen() {
		if h != "Bearer token-vpn-123" {
			t.Fatalf("gateway received wrong Authorization: %q", h)
		}
	}
}

func TestHTTPStore_ExpiredTokenPropagates401(t *testing.T) {
	gw, _ := fakeGateway(t, "token-novo")
	defer gw.Close()
	studio := httptest.NewServer(newHTTPStudio(t, gw.URL))
	defer studio.Close()

	req, _ := http.NewRequest(http.MethodGet, studio.URL+"/api/studio/bootstrap", nil)
	req.Header.Set("Authorization", "Bearer token-expirado")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("expected 401 propagated from gateway, got %d", resp.StatusCode)
	}
}

func TestHTTPStore_NoHeaderNotForwarded(t *testing.T) {
	gw, seen := fakeGateway(t, "x")
	defer gw.Close()
	studio := httptest.NewServer(newHTTPStudio(t, gw.URL))
	defer studio.Close()

	resp, err := http.Get(studio.URL + "/api/proxy/mocks")
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if got := seen(); len(got) == 0 || got[0] != "" {
		t.Fatalf("expected no Authorization forwarded, got %v", got)
	}
}
