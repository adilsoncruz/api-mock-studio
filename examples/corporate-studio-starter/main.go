package main

import (
	"log"
	"net/http"

	"github.com/org/scenario-mock-platform/api/pkg/studio"
)

// Exemplo de como uma empresa integra o Studio dentro do seu próprio projeto Go
// (ex: Fury no Mercado Livre, microserviço AWS ECS/EKS, ou serviço HTTP interno).
func main() {
	// 1. Carrega configurações (studio.yml ou variáveis de ambiente PORT, STORAGE_TYPE, MONGODB_URI)
	cfg := studio.LoadConfig()

	// 2. Cria o http.Handler padrão do Studio (API REST + Servidor do Frontend React embutido)
	handler, err := studio.NewHandler(studio.Options{
		Config: cfg,
	})
	if err != nil {
		log.Fatalf("Erro ao inicializar Studio: %v", err)
	}

	// 3. Executa no servidor HTTP oficial da empresa
	log.Printf("Iniciando API Mock Studio na porta :%s (banco: %s)...", cfg.Port, cfg.StorageType)
	log.Fatal(http.ListenAndServe(":"+cfg.Port, handler))
}
