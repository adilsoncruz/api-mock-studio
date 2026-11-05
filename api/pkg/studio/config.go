package studio

import (
	"os"
	"path/filepath"
	"strings"

	"gopkg.in/yaml.v3"
)

type StorageConfig struct {
	Type     string `yaml:"type" json:"type"`
	URI      string `yaml:"uri" json:"uri"`           // Para MongoDB
	Database string `yaml:"database" json:"database"` // Para MongoDB
	Table    string `yaml:"table" json:"table"`       // Para DynamoDB

	// Suporte retrocompatível com blocos aninhados opcionais
	MongoDB  MongoDBConfig  `yaml:"mongodb" json:"mongodb"`
	DynamoDB DynamoDBConfig `yaml:"dynamodb" json:"dynamodb"`
}

type MongoDBConfig struct {
	URI      string `yaml:"uri" json:"uri"`
	Database string `yaml:"database" json:"database"`
}

type DynamoDBConfig struct {
	Table string `yaml:"table" json:"table"`
}

type StudioConfigFile struct {
	Studio struct {
		Storage   StorageConfig `yaml:"storage"`
		StaticDir string        `yaml:"staticDir"`
		Port      string        `yaml:"port"`
	} `yaml:"studio"`
}

type Config struct {
	Port          string
	StorageType   string
	MongoURI      string
	MongoDBName   string
	DynamoDBTable string
	StaticDir     string
}

// DefaultConfig returns safe fallback defaults
func DefaultConfig() Config {
	return Config{
		Port:          "3000",
		StorageType:   "mongodb",
		MongoURI:      "mongodb://localhost:27017",
		MongoDBName:   "scenario_mock_platform",
		DynamoDBTable: "scenario_mock_platform",
		StaticDir:     findDefaultStaticDir(),
	}
}

// LoadConfig loads configuration in priority order:
// 1. Environment variables (highest priority)
// 2. studio.yml / studio.yaml / config.yml
// 3. Default values
func LoadConfig() Config {
	cfg := DefaultConfig()

	// 1. Try to load from yaml file
	yamlPaths := []string{
		os.Getenv("STUDIO_CONFIG"),
		"studio.yml",
		"studio.yaml",
		"config/studio.yml",
		"config/studio.yaml",
	}

	for _, path := range yamlPaths {
		if path == "" {
			continue
		}
		data, err := os.ReadFile(path)
		if err == nil {
			var parsed StudioConfigFile
			if err := yaml.Unmarshal(data, &parsed); err == nil {
				if parsed.Studio.Port != "" {
					cfg.Port = parsed.Studio.Port
				}
				st := parsed.Studio.Storage
				if st.Type != "" {
					cfg.StorageType = st.Type
				}
				if st.URI != "" {
					cfg.MongoURI = st.URI
				} else if st.MongoDB.URI != "" {
					cfg.MongoURI = st.MongoDB.URI
				}
				if st.Database != "" {
					cfg.MongoDBName = st.Database
				} else if st.MongoDB.Database != "" {
					cfg.MongoDBName = st.MongoDB.Database
				}
				if st.Table != "" {
					cfg.DynamoDBTable = st.Table
				} else if st.DynamoDB.Table != "" {
					cfg.DynamoDBTable = st.DynamoDB.Table
				}
				if parsed.Studio.StaticDir != "" {
					cfg.StaticDir = parsed.Studio.StaticDir
				}
				break
			}
		}
	}

	// 2. Override with Environment variables
	if p := os.Getenv("PORT"); p != "" {
		cfg.Port = p
	}
	if st := os.Getenv("STORAGE_TYPE"); st != "" {
		cfg.StorageType = strings.ToLower(strings.TrimSpace(st))
	}
	if uri := os.Getenv("MONGODB_URI"); uri != "" {
		cfg.MongoURI = uri
	}
	if db := os.Getenv("MONGODB_DB_NAME"); db != "" {
		cfg.MongoDBName = db
	}
	if tbl := os.Getenv("DYNAMODB_TABLE"); tbl != "" {
		cfg.DynamoDBTable = tbl
	}
	if sd := os.Getenv("STATIC_DIR"); sd != "" {
		cfg.StaticDir = sd
	}

	return cfg
}

func findDefaultStaticDir() string {
	candidates := []string{
		"dist",
		"../dist",
		"../../dist",
		"tool/dist",
		"../tool/dist",
	}
	for _, c := range candidates {
		if fi, err := os.Stat(filepath.Join(c, "index.html")); err == nil && !fi.IsDir() {
			abs, _ := filepath.Abs(c)
			return abs
		}
	}
	return ""
}
