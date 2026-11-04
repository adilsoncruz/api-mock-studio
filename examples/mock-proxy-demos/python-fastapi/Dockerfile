# ==============================================================================
# Dockerfile: Python FastAPI encapsulado com Mock Proxy (Port-Shift Wrapper)
# ==============================================================================
FROM python:3.11-slim

WORKDIR /app

# Instala dependências da aplicação
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY main.py ./
COPY mock-proxy.yml ./

# Copia o binário estático do Mock Proxy da imagem pública oficial
COPY --from=ghcr.io/scenario-mock/mock-proxy:latest /app/mock-proxy /usr/local/bin/mock-proxy

# Porta pública oficial do serviço
EXPOSE 8000

# O wrapper lê mock-proxy.yml automaticamente
ENTRYPOINT ["mock-proxy", "wrap", "--"]
CMD ["uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8001"]
