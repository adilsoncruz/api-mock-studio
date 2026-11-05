package main

import (
	"log"
	"net/http"

	"github.com/org/scenario-mock-platform/api/pkg/studio"
)

func main() {
	cfg := studio.LoadConfig()

	handler, err := studio.NewHandler(studio.Options{
		Config: cfg,
	})
	if err != nil {
		log.Fatalf("[FATAL] Failed to initialize Studio handler: %v", err)
	}

	if cfg.StaticDir != "" {
		log.Printf("[INFO] Serving React frontend SPA from: %s", cfg.StaticDir)
	} else {
		log.Printf("[WARN] No dist folder found. Frontend SPA will not be served.")
	}

	log.Printf("[INFO] API Mock Studio Server listening on :%s (storage: %s)", cfg.Port, cfg.StorageType)
	log.Fatal(http.ListenAndServe(":"+cfg.Port, handler))
}
