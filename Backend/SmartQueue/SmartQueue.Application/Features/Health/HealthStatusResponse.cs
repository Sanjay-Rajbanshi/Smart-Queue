namespace SmartQueue.Application.Features.Health;

/// <summary>Represents the current health status and authoritative server time of the SmartQueue API.</summary>
public sealed record HealthStatusResponse(
    string Status,
    string Message,
    DateTimeOffset ServerTime);
