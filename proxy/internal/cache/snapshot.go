package cache

import (
	"sync/atomic"
	"time"
)

type MockResponse struct {
	Status  int               `json:"status"`
	Headers map[string]string `json:"headers"`
	Body    string            `json:"body"`
	DelayMs int               `json:"delayMs"`
}

type MatchingCondition struct {
	ID            string  `json:"id"`
	Source        string  `json:"source"`
	Field         string  `json:"field"`
	Operator      string  `json:"operator"`
	ExpectedValue string  `json:"expectedValue"`
	Weight        float64 `json:"weight"`
	Required      bool    `json:"required"`
}

type MatchingRuleGroup struct {
	ID              string              `json:"id"`
	Name            string              `json:"name"`
	LogicalOperator string              `json:"logicalOperator"`
	Conditions      []MatchingCondition `json:"conditions"`
	SubGroups       []MatchingRuleGroup `json:"subGroups,omitempty"`
}

type MockDefinition struct {
	ID             string              `json:"id"`
	Name           string              `json:"name,omitempty"`
	ScenarioID     string              `json:"scenarioId"`
	ProjectID      string              `json:"projectId"`
	TargetApiID    string              `json:"targetApiId,omitempty"`
	TargetHost     string              `json:"targetHost,omitempty"`
	OriginApiID    string              `json:"originApiId,omitempty"`
	OriginHost     string              `json:"originHost,omitempty"`
	Method         string              `json:"method"`
	Endpoint       string              `json:"endpoint"`
	Status         string              `json:"status"`
	Priority       int                 `json:"priority"`
	MatchingGroups []MatchingRuleGroup `json:"matchingGroups,omitempty"`
	Response       MockResponse        `json:"response"`
	ExpiresAt      *time.Time          `json:"expiresAt,omitempty"`
}

type Snapshot struct {
	Version   int64
	Timestamp time.Time
	Mocks     []MockDefinition
}

type LocalCache struct {
	ptr atomic.Pointer[Snapshot]
}

func NewLocalCache() *LocalCache {
	c := &LocalCache{}
	c.ptr.Store(&Snapshot{
		Version:   0,
		Timestamp: time.Now(),
		Mocks:     make([]MockDefinition, 0),
	})
	return c
}

func (c *LocalCache) GetSnapshot() *Snapshot {
	return c.ptr.Load()
}

func (c *LocalCache) Update(mocks []MockDefinition, version int64) {
	snap := &Snapshot{
		Version:   version,
		Timestamp: time.Now(),
		Mocks:     mocks,
	}
	c.ptr.Store(snap)
}
