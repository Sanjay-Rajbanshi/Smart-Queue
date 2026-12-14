namespace SmartQueue.Application.Features.Health;

/// <summary>
/// Provides API health status information using the authoritative server clock.
/// </summary>
public interface IHealthService
{
    HealthStatusResponse GetHealth();
}
