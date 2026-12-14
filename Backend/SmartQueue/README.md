# SmartQueue Backend (.NET 10 Foundation)

Clean Architecture foundation for SmartQueue (`SmartQueue.Domain`, `SmartQueue.Application`, `SmartQueue.Infrastructure`, `SmartQueue.API`, `SmartQueue.Tests`).

## Structure

- **`SmartQueue.Domain`**: Existing domain entities/enums plus `DomainException` base types.
- **`SmartQueue.Application`**: `IApplicationDbContext`, `IClock`, `HealthService`, and `FluentValidation` DI registration.
- **`SmartQueue.Infrastructure`**: PostgreSQL + EF Core (`Npgsql`), `SmartQueueDbContext`, `CorsOptions`, and `SystemClock`.
- **`SmartQueue` (`SmartQueue.API`)**: `HealthController` (`GET /api/health`), `CorrelationIdMiddleware`, `ApiExceptionHandler` (ProblemDetails), Serilog, OpenAPI (`/openapi/v1.json`), CORS, and health probes (`/health/live`, `/health/ready`).
- **`SmartQueue.Tests`**: xUnit unit and API foundation tests.

## Commands

```powershell
# Optional: start local PostgreSQL & pgAdmin
Copy-Item ../../infra/docker/.env.example ../../infra/docker/.env
docker compose -f ../../infra/docker/docker-compose.yml up -d

# Build, test, and run
dotnet build SmartQueue.slnx
dotnet test SmartQueue.slnx
dotnet run --project SmartQueue/SmartQueue.API.csproj
```
