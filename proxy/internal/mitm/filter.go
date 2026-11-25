package mitm

import (
	"net"
	"path/filepath"
	"strings"
)

type HostFilter struct {
	patterns []string
}

// NewHostFilter initializes a filter for determining whether a host should be MITM-intercepted.
// If patterns is empty or contains "*", all hosts match.
func NewHostFilter(patterns []string) *HostFilter {
	normalized := make([]string, 0, len(patterns))
	for _, p := range patterns {
		clean := strings.ToLower(strings.TrimSpace(p))
		if clean != "" {
			normalized = append(normalized, clean)
		}
	}
	return &HostFilter{patterns: normalized}
}

// ShouldIntercept returns true if the host matches the configured patterns.
func (f *HostFilter) ShouldIntercept(targetHost string) bool {
	if len(f.patterns) == 0 {
		return true
	}

	host := targetHost
	if h, _, err := net.SplitHostPort(targetHost); err == nil {
		host = h
	}
	host = strings.ToLower(strings.TrimSpace(host))

	for _, pattern := range f.patterns {
		if pattern == "*" {
			return true
		}
		// Exact match
		if pattern == host {
			return true
		}
		// Wildcard match (e.g. *.example.com)
		if strings.HasPrefix(pattern, "*.") {
			domainSuffix := strings.TrimPrefix(pattern, "*.")
			if host == domainSuffix || strings.HasSuffix(host, "."+domainSuffix) {
				return true
			}
		}
		// Standard filepath/glob match
		if matched, _ := filepath.Match(pattern, host); matched {
			return true
		}
	}

	return false
}
