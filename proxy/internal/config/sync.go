package config

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/org/scenario-mock-platform/proxy/internal/cache"
)

type Config struct {
	StudioURL    string        `yaml:"url"`
	SyncInterval time.Duration `yaml:"syncInterval"`
}

type SyncResponse struct {
	Version int64                  `json:"version"`
	Mocks   []cache.MockDefinition `json:"mocks"`
}

type Synchronizer struct {
	cfg        Config
	localCache *cache.LocalCache
	httpClient *http.Client
}

func NewSynchronizer(cfg Config, localCache *cache.LocalCache) *Synchronizer {
	if cfg.SyncInterval == 0 {
		cfg.SyncInterval = 5 * time.Second
	}
	return &Synchronizer{
		cfg:        cfg,
		localCache: localCache,
		httpClient: &http.Client{Timeout: 5 * time.Second},
	}
}

func (s *Synchronizer) FetchOnce(ctx context.Context) error {
	baseURL := strings.TrimRight(s.cfg.StudioURL, "/")
	url := fmt.Sprintf("%s/api/proxy/mocks", baseURL)

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return fmt.Errorf("create request: %w", err)
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("do request to %s: %w", url, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("unexpected status %d from %s", resp.StatusCode, url)
	}

	var syncResp SyncResponse
	if err := json.NewDecoder(resp.Body).Decode(&syncResp); err != nil {
		return fmt.Errorf("decode sync response: %w", err)
	}

	s.localCache.Update(syncResp.Mocks, syncResp.Version)
	log.Printf("[Sync] Loaded %d mocks (version %d)", len(syncResp.Mocks), syncResp.Version)
	return nil
}

func (s *Synchronizer) Start(ctx context.Context) {
	// 1. Initial attempt
	if err := s.FetchOnce(ctx); err != nil {
		log.Printf("[Sync] Initial sync warning: %v (will retry)", err)
	}

	// 2. Periodic poll
	ticker := time.NewTicker(s.cfg.SyncInterval)
	go func() {
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				if err := s.FetchOnce(ctx); err != nil {
					log.Printf("[Sync] Poll error: %v", err)
				}
			}
		}
	}()
}
