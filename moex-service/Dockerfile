FROM maven:3.9-eclipse-temurin-21 AS builder
WORKDIR /app

# Copy pom.xml for dependency caching
COPY moex-service/pom.xml .
RUN mvn dependency:go-offline -q

# Copy source
COPY moex-service/src ./src

# Build
RUN mvn package -DskipTests -q

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=builder /app/target/*.jar app.jar
EXPOSE 8081
ENTRYPOINT ["java", "-jar", "app.jar"]
