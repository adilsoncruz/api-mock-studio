package config

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"strings"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	awsconfig "github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/ssm"
	"github.com/org/scenario-mock-platform/proxy/internal/cache"
)

// SSMAPI abstracts the AWS SSM Client for testability.
type SSMAPI interface {
	GetParameter(ctx context.Context, params *ssm.GetParameterInput, optFns ...func(*ssm.Options)) (*ssm.GetParameterOutput, error)
}

type SSMConfig struct {
	Service      string        `yaml:"service"`
	Prefix       string        `yaml:"prefix"`
	Region       string        `yaml:"region"`
	SyncInterval time.Duration `yaml:"syncInterval"`
}

type SSMLoader struct {
	cfg        SSMConfig
	client     SSMAPI
	localCache *cache.LocalCache
}

// NewSSMLoader creates an SSMLoader with AWS SDK v2 default credentials and configuration.
func NewSSMLoader(ctx context.Context, cfg SSMConfig, localCache *cache.LocalCache) (*SSMLoader, error) {
	if cfg.Prefix == "" {
		cfg.Prefix = "/apps"
	}
	if cfg.SyncInterval <= 0 {
		cfg.SyncInterval = 30 * time.Second
	}

	optFns := []func(*awsconfig.LoadOptions) error{}
	if cfg.Region != "" {
		optFns = append(optFns, awsconfig.WithRegion(cfg.Region))
	}

	awsCfg, err := awsconfig.LoadDefaultConfig(ctx, optFns...)
	if err != nil {
		return nil, fmt.Errorf("load aws config: %w", err)
	}

	ssmOptFns := []func(*ssm.Options){}
	if endpointURL := os.Getenv("AWS_ENDPOINT_URL"); endpointURL != "" {
		ssmOptFns = append(ssmOptFns, func(o *ssm.Options) {
			o.BaseEndpoint = aws.String(endpointURL)
		})
	}

	ssmClient := ssm.NewFromConfig(awsCfg, ssmOptFns...)
	return NewSSMLoaderWithClient(cfg, ssmClient, localCache), nil
}

// NewSSMLoaderWithClient creates an SSMLoader with an injected SSMAPI client (useful for testing).
func NewSSMLoaderWithClient(cfg SSMConfig, client SSMAPI, localCache *cache.LocalCache) *SSMLoader {
	if cfg.Prefix == "" {
		cfg.Prefix = "/apps"
	}
	if cfg.SyncInterval <= 0 {
		cfg.SyncInterval = 30 * time.Second
	}
	return &SSMLoader{
		cfg:        cfg,
		client:     client,
		localCache: localCache,
	}
}

// ParameterPath returns the SSM parameter path for service mocks.
func (s *SSMLoader) ParameterPath() string {
	prefix := strings.TrimRight(s.cfg.Prefix, "/")
	if !strings.HasPrefix(prefix, "/") {
		prefix = "/" + prefix
	}
	return fmt.Sprintf("%s/%s/mocks", prefix, s.cfg.Service)
}

// FetchOnce loads the mocks parameter from SSM and updates LocalCache.
func (s *SSMLoader) FetchOnce(ctx context.Context) error {
	path := s.ParameterPath()

	out, err := s.client.GetParameter(ctx, &ssm.GetParameterInput{
		Name:           aws.String(path),
		WithDecryption: aws.Bool(true),
	})
	if err != nil {
		return fmt.Errorf("ssm get parameter %s: %w", path, err)
	}

	if out.Parameter == nil || out.Parameter.Value == nil {
		return fmt.Errorf("ssm parameter %s is empty", path)
	}

	raw := strings.TrimSpace(*out.Parameter.Value)
	var mocks []cache.MockDefinition

	// Try root array
	if err := json.Unmarshal([]byte(raw), &mocks); err != nil {
		// Try wrapped object {"mocks": [...]}
		var wrapper FileWrapper
		if errWrapper := json.Unmarshal([]byte(raw), &wrapper); errWrapper != nil {
			return fmt.Errorf("parse ssm mocks json from %s: %w", path, err)
		}
		mocks = wrapper.Mocks
	}

	activeMocks := filterActiveMocks(mocks)
	version := int64(1)
	if out.Parameter.Version > 0 {
		version = out.Parameter.Version
	}

	s.localCache.Update(activeMocks, version)
	log.Printf("[SSM Loader] Loaded %d active mocks from %s (SSM version %d)", len(activeMocks), path, version)
	return nil
}

// Start begins periodic polling of the SSM Parameter.
func (s *SSMLoader) Start(ctx context.Context) {
	// 1. Initial attempt
	if err := s.FetchOnce(ctx); err != nil {
		log.Printf("[SSM Loader] Initial sync warning: %v (will retry)", err)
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
					log.Printf("[SSM Loader] Poll error: %v", err)
				}
			}
		}
	}()
}
