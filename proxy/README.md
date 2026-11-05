# Mock Proxy (Zero-SDK Transparent Proxy)

Proxy de alta performance escrito em Go para interceptação de tráfego HTTP/HTTPS, roteamento dinâmico baseado em cenários (`X-Scenario-Id`) e isolamento de concorrência por execução (`X-Trace-Id`).

---

## 1. Modos de Operação

### Modo A: Standalone / Sidecar Central
Executa como daemon escutando em duas portas:
- **Egress Forward Proxy (`:8085`):** Configurado nos microsserviços via `HTTP_PROXY=http://localhost:8085`. Intercepta chamadas de saída e aplica mocks ou encaminha para destinos reais.
- **Ingress Reverse Proxy (`:8090`):** Ponto de entrada para requisições de clientes ou testes integrados.

```bash
cd proxy
go build -o bin/mock-proxy ./cmd/mock-proxy
./bin/mock-proxy -config configs/config.yaml
```

---

### Modo B: Port-Shift Ingress Wrapper (`mock-proxy wrap`)
Encapsula qualquer aplicação em qualquer linguagem no mesmo container ou processo, **sem alterar uma única linha de código da aplicação** e **preservando Access Groups corporativos** (ex: AWS Security Groups, Mercado Livre Fury, Istio mTLS).

```bash
# Executa lendo mock-proxy.yml no diretório atual:
mock-proxy wrap -- node server.js
```

---

## 2. Como Configurar no Dockerfile de uma Aplicação

Para adicionar o `mock-proxy` a qualquer microsserviço existente:

```dockerfile
# ==============================================================================
# Dockerfile: Exemplo Genérico com Mock Proxy Wrapper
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

# 4. Expõe a porta pública original da sua API (ex: 8080)
EXPOSE 8080

# 5. O wrapper encapsula o comando de inicialização
ENTRYPOINT ["mock-proxy", "wrap", "--"]
CMD ["node", "server.js"] # ou seu comando original
```

### Arquivo `mock-proxy.yml` no Container:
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

## 3. Bypass Transparente em Produção

Ao promover o container para **Produção**:
- Configure a variável de ambiente `MOCK_ENABLED=false` (ou `mock.enabled: false` no ConfigMap).
- O `mock-proxy wrap` **desativa automaticamente** os proxies de Ingress e Egress.
- Sua aplicação é executada **diretamente na porta pública original (`:8080`)** sem nenhum consumo de CPU/memória do proxy.
- **Zero alteração de manifestos Kubernetes (`Deployment`, `Service`) entre ambientes.**
