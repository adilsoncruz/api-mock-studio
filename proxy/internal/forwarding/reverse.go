package forwarding

import (
	"net/http"
	"net/http/httputil"
	"net/url"
)

type IngressForwarder struct {
	proxy *httputil.ReverseProxy
}

func NewIngressForwarder(upstreamURL string) (*IngressForwarder, error) {
	target, err := url.Parse(upstreamURL)
	if err != nil {
		return nil, err
	}

	proxy := httputil.NewSingleHostReverseProxy(target)
	return &IngressForwarder{proxy: proxy}, nil
}

func (f *IngressForwarder) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	f.proxy.ServeHTTP(w, r)
}
