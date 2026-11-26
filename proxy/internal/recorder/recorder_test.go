package recorder

import (
	"context"
	"testing"
	"time"
)

func TestTrafficRecorder_StopDrainsQueue(t *testing.T) {
	rec := NewTrafficRecorder("", 100)

	// Send 5 events before or while running
	for i := 0; i < 5; i++ {
		rec.Record(TelemetryEvent{
			Method:   "GET",
			Endpoint: "/test",
		})
	}

	if len(rec.eventQueue) != 5 {
		t.Fatalf("expected 5 events in queue, got %d", len(rec.eventQueue))
	}

	// Stop with timeout should drain all items
	rec.Stop(2 * time.Second)

	if len(rec.eventQueue) != 0 {
		t.Errorf("expected queue to be completely drained, got %d remaining", len(rec.eventQueue))
	}
}

func TestTrafficRecorder_StartAndStopGraceful(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	rec := NewTrafficRecorder("", 50)
	rec.Start(ctx)

	for i := 0; i < 10; i++ {
		rec.Record(TelemetryEvent{
			Method:   "POST",
			Endpoint: "/api/order",
		})
	}

	// Wait briefly for worker to consume
	time.Sleep(50 * time.Millisecond)

	// Cancel context then flush remainder
	cancel()
	rec.Stop(1 * time.Second)

	if len(rec.eventQueue) != 0 {
		t.Errorf("expected 0 events left after stop, got %d", len(rec.eventQueue))
	}
}
