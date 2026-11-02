plugins {
    kotlin("jvm") version "1.9.24"
    kotlin("plugin.spring") version "1.9.24"
    id("org.springframework.boot") version "3.3.2" apply false
    id("io.spring.dependency-management") version "1.1.6"
}

group = "io.mockplatform"
version = "1.0.0"

java {
    toolchain {
        languageVersion.set(JavaLanguageVersion.of(21))
    }
}

repositories {
    mavenCentral()
}

dependencies {
    // Dependência do SDK Scenario Mock para projetos consumidores Kotlin + Spring Boot:
    // implementation("io.mockplatform:scenario-mock-kotlin-spring-sdk:1.4.0")

    implementation("org.springframework.boot:spring-boot-autoconfigure:3.3.2")
    implementation("org.springframework:spring-web:6.1.11")
    implementation("org.springframework:spring-webmvc:6.1.11")
    implementation("com.fasterxml.jackson.module:jackson-module-kotlin:2.17.2")
    implementation("com.github.ben-manes.caffeine:caffeine:3.1.8")
}
