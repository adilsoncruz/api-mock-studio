package response

import (
	"context"
	"net/http"
	"time"

	"github.com/org/scenario-mock-platform/proxy/internal/matcher"
)

func WriteMockResponse(ctx context.Context, w http.ResponseWriter, mockResp *matcher.MockResponse) {
	if mockResp.Delay > 0 {
		select {
		case <-ctx.Done():
			return
		case <-time.After(mockResp.Delay):
		}
	}

	for k, vals := range mockResp.Headers {
		for _, v := range vals {
			w.Header().Add(k, v)
		}
	}

	status := mockResp.StatusCode
	if status == 0 {
		status = http.StatusOK
	}

	w.WriteHeader(status)
	if len(mockResp.Body) > 0 {
		_, _ = w.Write(mockResp.Body)
	}
}
