plugins {
    kotlin("jvm") version "1.9.24"
    kotlin("plugin.spring") version "1.9.24"
    id("org.springframework.boot") version "3.3.2"
    id("io.spring.dependency-management") version "1.1.6"
}

group = "com.example.payment"
version = "1.0.0"

repositories {
    mavenCentral()
}

dependencies {
    // Dependência do SDK Scenario Mock adicionada ao projeto consumidor Kotlin + Spring Boot
    implementation("io.mockplatform:scenario-mock-kotlin-spring-sdk:1.0.0")

    implementation("org.springframework.boot:spring-boot-starter-web")
    implementation("com.fasterxml.jackson.module:jackson-module-kotlin")

    testImplementation("org.springframework.boot:spring-boot-starter-test")
}

tasks.withType<Test> {
    useJUnitPlatform()
}
