package storage

import (
	"context"
)

type contextKey string

const forwardedHeadersKey contextKey = "forwarded_headers"

// WithForwardedHeaders armazena headers de autenticação/contexto extraídos da requisição HTTP do usuário
func WithForwardedHeaders(ctx context.Context, headers map[string]string) context.Context {
	if headers == nil {
		headers = make(map[string]string)
	}
	return context.WithValue(ctx, forwardedHeadersKey, headers)
}

// GetForwardedHeaders recupera os headers de autenticação/contexto armazenados para repasse aos storages remotos
func GetForwardedHeaders(ctx context.Context) map[string]string {
	if ctx == nil {
		return nil
	}
	val, ok := ctx.Value(forwardedHeadersKey).(map[string]string)
	if !ok || val == nil {
		return nil
	}
	// Retorna uma cópia para evitar concorrência
	cp := make(map[string]string, len(val))
	for k, v := range val {
		cp[k] = v
	}
	return cp
}
