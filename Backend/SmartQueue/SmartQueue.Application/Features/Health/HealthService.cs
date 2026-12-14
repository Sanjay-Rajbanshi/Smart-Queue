using SmartQueue.Application.Common.Interfaces;

namespace SmartQueue.Application.Features.Health;

public sealed class HealthService(IClock clock) : IHealthService
{
    public HealthStatusResponse GetHealth() =>
        new(
            Status: "Healthy",
            Message: "SmartQueue API is running successfully.",
            ServerTime: clock.UtcNow);
}
