package storage

import (
	"context"
	"log"
	"os"
	"strings"
	"time"
)

// NewStoreFromEnv initializes the appropriate storage engine based on environment variables:
// STORAGE_TYPE=mongodb|dynamodb|memory (default: mongodb with graceful fallback to memory)
func NewStoreFromEnv(ctx context.Context) Store {
	storageType := strings.ToLower(strings.TrimSpace(os.Getenv("STORAGE_TYPE")))
	if storageType == "" {
		storageType = "mongodb"
	}

	switch storageType {
	case "memory", "inmemory", "local":
		log.Println("[INFO] Storage Engine: MemoryStore (in-memory mode)")
		return NewMemoryStore()

	case "dynamodb", "fury", "aws":
		tableName := os.Getenv("DYNAMODB_TABLE")
		if tableName == "" {
			tableName = "scenario_mock_platform"
		}
		log.Printf("[INFO] Storage Engine: DynamoDBStore (table: %s)", tableName)
		return NewDynamoDBStore(nil, tableName)

	case "http", "rest", "gateway":
		httpURL := os.Getenv("STORAGE_HTTP_URL")
		if httpURL == "" {
			httpURL = "http://localhost:9099"
		}
		log.Printf("[INFO] Storage Engine: HTTPStore (remote endpoint: %s)", httpURL)
		return NewHTTPStore(httpURL, 5*time.Second)

	case "mongodb", "mongo":
		mongoURI := os.Getenv("MONGODB_URI")
		if mongoURI == "" {
			mongoURI = "mongodb://localhost:27017"
		}
		mongoDBName := os.Getenv("MONGODB_DB_NAME")
		if mongoDBName == "" {
			mongoDBName = "scenario_mock_platform"
		}

		connCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
		defer cancel()

		store, err := NewMongoStore(connCtx, mongoURI, mongoDBName)
		if err != nil {
			log.Printf("[WARN] MongoDB connection failed (%s/%s): %v. Gracefully falling back to MemoryStore.", mongoURI, mongoDBName, err)
			return NewMemoryStore()
		}
		log.Printf("[INFO] Storage Engine: MongoStore connected to %s/%s", mongoURI, mongoDBName)
		return store

	default:
		log.Printf("[WARN] Unknown STORAGE_TYPE=%q. Defaulting to MemoryStore.", storageType)
		return NewMemoryStore()
	}
}
