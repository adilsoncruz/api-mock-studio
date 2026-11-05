# Mock Proxy (Zero-SDK Transparent Proxy)

Proxy de alta performance escrito em Go para interceptação de tráfego HTTP/HTTPS, roteamento dinâmico baseado em cenários (`X-Scenario-Id`) e isolamento de concorrência por execução (`X-Trace-Id`).

---

## 1. Padrão Oficial: Configuração no Dockerfile da Aplicação

O Mock Proxy é desenhado para rodar encapsulando a aplicação no mesmo container através do **Port-Shift Ingress Wrapper**, preservando os Access Groups corporativos (AWS Security Groups, Mercado Livre Fury, Istio mTLS) sem alterar código.

```dockerfile
# ==============================================================================
# Dockerfile: Exemplo com Mock Proxy Wrapper
# ==============================================================================
FROM node:20-alpine # ou openjdk:17, python:3.11, golang:1.22, etc.

WORKDIR /app

# 1. Código e dependências da aplicação (comportamento original mantido)
COPY package*.json ./
RUN npm install --production
COPY . .

# 2. Copia o binário estático do Mock Proxy da imagem oficial (Multi-stage build)
COPY --from=ghcr.io/scenario-mock/mock-proxy:latest /app/mock-proxy /usr/local/bin/mock-proxy

# 3. Copia a configuração local de mock (mock-proxy.yml)
COPY mock-proxy.yml ./

# 4. Expõe a porta pública oficial da sua API (ex: 8080)
EXPOSE 8080

# 5. O wrapper encapsula o comando de inicialização
ENTRYPOINT ["mock-proxy", "wrap", "--"]
CMD ["node", "server.js"] # ou ["java", "-jar", "app.jar"], ["uvicorn", "main:app"], etc.
```

### Arquivo `mock-proxy.yml` no Repositório da Aplicação:
```yaml
mock:
  enabled: true                    # Em produção: altere para false para bypass nativo
  studioUrl: "http://localhost:3001"
  projectId: "proj_demo"
  ingress:
    publicPort: 8080               # Porta pública chamada pelos clientes externos
    appPort: 8081                  # Porta interna onde sua aplicação roda
  egress:
    port: 8085                     # Interceptação de saída via HTTP_PROXY
```

---

## 2. Bypass Transparente em Produção

Ao promover o container para **Produção**:
- Configure a variável de ambiente `MOCK_ENABLED=false` (ou `mock.enabled: false` no ConfigMap).
- O `mock-proxy wrap` **desativa automaticamente** os proxies de Ingress e Egress.
- Sua aplicação é executada **diretamente na porta pública original (`:8080`)** sem nenhum consumo de CPU/memória do proxy.
- **Zero alteração de manifestos Kubernetes (`Deployment`, `Service`) entre ambientes.**

---

## 3. Desenvolvimento Local sem Docker (Opcional)

Para testar ou depurar localmente no terminal sem Docker:

```bash
# Executa lendo mock-proxy.yml no diretório atual:
mock-proxy wrap -- node server.js
```
Ou iniciando o daemon central para testes manuais:
```bash
./bin/mock-proxy -config configs/config.yaml
```
