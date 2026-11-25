# ==============================================================================
# Dockerfile: Java Spring Boot encapsulado com Mock Proxy (Port-Shift Wrapper)
# ==============================================================================
FROM eclipse-temurin:21-jre-alpine

WORKDIR /app

# Copia o artefato da aplicação Java e configuração
COPY target/*.jar app.jar
COPY mock-proxy.yml ./

# Copia o binário estático do Mock Proxy da imagem pública oficial
COPY --from=ghcr.io/scenario-mock/mock-proxy:latest /app/mock-proxy /usr/local/bin/mock-proxy

# Porta pública oficial do serviço
EXPOSE 8081

# O wrapper lê mock-proxy.yml automaticamente
ENTRYPOINT ["mock-proxy", "wrap", "--"]
CMD ["java", "-jar", "app.jar"]
