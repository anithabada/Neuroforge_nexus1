# NeuroForge Nexus - Backend

Spring Boot 3.3 / Java 21 / PostgreSQL.

```bash
mvn spring-boot:run     # start on :8080 (reads ../.env)
mvn test                # H2 in-memory integration tests
mvn package             # builds target/nexus-backend-1.0.0.jar
```

## Layers
`controller` (HTTP + @PreAuthorize) -> `service` (business rules, ownership checks) -> `repository` (Spring Data JPA) -> `entity`.
`dto/Dtos.java` holds every request/response record with validation. `exception/GlobalExceptionHandler` returns one JSON error shape.

## Security
- Passwords: BCrypt. Self-registration always creates a **Developer**.
- Login returns a signed JWT (HS256+, default 8h). `JwtAuthFilter` re-loads the user from the database on every request, so deactivating a user or changing a role takes effect immediately.
- Endpoint rules use `@PreAuthorize` (role) and the services add ownership checks (a Project Manager can only change their own projects; members only read assigned projects).
- 401 = missing/invalid token, 403 = authenticated but not allowed.

## Configuration (environment variables or ../.env)
`DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET, JWT_EXPIRATION_MINUTES, SEED_DEMO_DATA, DEMO_PASSWORD, SERVER_PORT, CORS_ALLOWED_ORIGINS`
