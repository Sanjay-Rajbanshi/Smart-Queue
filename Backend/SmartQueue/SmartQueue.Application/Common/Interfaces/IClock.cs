namespace SmartQueue.Application.Common.Interfaces;

/// <summary>
/// Authoritative server time and business-date provider.
/// </summary>
public interface IClock
{
    DateTimeOffset UtcNow { get; }

    DateOnly GetBusinessDate(string timeZoneId);
}
