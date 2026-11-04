# ==============================================================================
# Dockerfile: Node.js Express encapsulado com Mock Proxy (Port-Shift Wrapper)
# ==============================================================================
FROM node:20-alpine

WORKDIR /app

# Copia arquivo de configuração do mock e código da aplicação
COPY package*.json ./
RUN npm install --production
COPY server.js ./
COPY mock-proxy.yml ./

# Copia o binário estático do Mock Proxy da imagem pública oficial
COPY --from=ghcr.io/scenario-mock/mock-proxy:latest /app/mock-proxy /usr/local/bin/mock-proxy

# Porta pública oficial do serviço (o Access Group da sua empresa aponta para cá)
EXPOSE 4000

# O wrapper lê mock-proxy.yml automaticamente:
# - Se mock.enabled: true  -> encapsula entrada (:4000) e saída (:8085)
# - Se mock.enabled: false -> executa aplicação direta sem proxy
ENTRYPOINT ["mock-proxy", "wrap", "--"]
CMD ["node", "server.js"]
