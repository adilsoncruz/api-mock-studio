FROM maven:3.9.9-eclipse-temurin-21-alpine AS builder

WORKDIR /build
COPY pom.xml .
RUN mvn dependency:go-offline -B

COPY src ./src
RUN mvn clean package -DskipTests

FROM eclipse-temurin:21-jre-alpine

WORKDIR /app
COPY --from=builder /build/target/java-spring-proxy-demo-1.0.0.jar app.jar

EXPOSE 8081

# JVM automatically routes all outbound HTTP requests through Mock Proxy!
ENV JAVA_TOOL_OPTIONS="-Dhttp.proxyHost=mock-proxy -Dhttp.proxyPort=8085"

ENTRYPOINT ["java", "-jar", "app.jar"]
