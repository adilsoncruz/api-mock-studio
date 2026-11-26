package recorder

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"
)

type TelemetryEvent struct {
	TraceID             string            `json:"traceId,omitempty"`
	ExecutionID         string            `json:"executionId,omitempty"`
	ScenarioID          string            `json:"scenarioId"`
	ExecutionMode       string            `json:"executionMode"` // MOCKED, REAL_CALL, INBOUND_ENTRY
	Method              string            `json:"method"`
	Scheme              string            `json:"scheme,omitempty"`
	Protocol            string            `json:"protocol,omitempty"`
	Host                string            `json:"host,omitempty"`
	Endpoint            string            `json:"endpoint"`
	HttpStatus          int               `json:"httpStatus"`
	DurationMs          int64             `json:"durationMs"`
	SelectedMockId      string            `json:"selectedMockId,omitempty"`
	SelectedMockName    string            `json:"selectedMockName,omitempty"`
	MatchingResult      string            `json:"matchingResult,omitempty"`
	ResolutionStrategy  string            `json:"resolutionStrategy,omitempty"`
	Score               float64           `json:"score,omitempty"`
	EvaluatedRulesCount int               `json:"evaluatedRulesCount,omitempty"`
	ParentEndpoint      string            `json:"parentEndpoint,omitempty"`
	OriginApiId         string            `json:"originApiId,omitempty"`
	RequestHeaders      map[string]string `json:"requestHeaders,omitempty"`
	RequestBody         string            `json:"requestBody,omitempty"`
	ResponseHeaders     map[string]string `json:"responseHeaders,omitempty"`
	ResponseBody        string            `json:"responseBody,omitempty"`
	DiagnosticSummary   string            `json:"diagnosticSummary,omitempty"`
}

type TrafficRecorder struct {
	studioURL  string
	eventQueue chan TelemetryEvent
	httpClient *http.Client
}

func NewTrafficRecorder(studioURL string, queueSize int) *TrafficRecorder {
	if queueSize <= 0 {
		queueSize = 10000
	}
	return &TrafficRecorder{
		studioURL:  strings.TrimRight(studioURL, "/"),
		eventQueue: make(chan TelemetryEvent, queueSize),
		httpClient: &http.Client{Timeout: 3 * time.Second},
	}
}

func (tr *TrafficRecorder) Start(ctx context.Context) {
	go func() {
		for {
			select {
			case <-ctx.Done():
				return
			case event := <-tr.eventQueue:
				tr.sendTelemetry(event)
			}
		}
	}()
}

// Stop drains pending telemetry events up to the specified timeout or until the queue is empty.
func (tr *TrafficRecorder) Stop(timeout time.Duration) {
	deadline := time.Now().Add(timeout)
	for {
		select {
		case event := <-tr.eventQueue:
			tr.sendTelemetry(event)
			if time.Now().After(deadline) {
				return
			}
		default:
			return
		}
	}
}

// Record queues an event without blocking the critical path.
func (tr *TrafficRecorder) Record(event TelemetryEvent) {
	select {
	case tr.eventQueue <- event:
	default:
		log.Printf("[Recorder] Warning: queue full, dropping telemetry event for %s %s", event.Method, event.Endpoint)
	}
}

func (tr *TrafficRecorder) sendTelemetry(event TelemetryEvent) {
	// Standalone/Offline mode: output structured log without HTTP calls
	if tr.studioURL == "" {
		mockInfo := ""
		if event.SelectedMockId != "" {
			mockInfo = fmt.Sprintf(" [Mock: %s (%s)]", event.SelectedMockName, event.SelectedMockId)
		}
		log.Printf("[Traffic] [%s] %s %s -> HTTP %d (%dms)%s",
			event.ExecutionMode, event.Method, event.Endpoint, event.HttpStatus, event.DurationMs, mockInfo)
		return
	}

	url := fmt.Sprintf("%s/api/studio/request-history/telemetry", tr.studioURL)
	payloadBytes, err := json.Marshal(event)
	if err != nil {
		return
	}

	req, err := http.NewRequest(http.MethodPost, url, bytes.NewReader(payloadBytes))
	if err != nil {
		return
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := tr.httpClient.Do(req)
	if err != nil {
		log.Printf("[Recorder] Failed to post telemetry: %v", err)
		return
	}
	_ = resp.Body.Close()
}
