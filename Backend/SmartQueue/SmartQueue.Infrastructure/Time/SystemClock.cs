using SmartQueue.Application.Common.Interfaces;

namespace SmartQueue.Infrastructure.Time;

/// <summary>
/// Authoritative UTC clock with cross-platform (Windows + Linux) IANA/Windows timezone resolution.
/// </summary>
public sealed class SystemClock : IClock
{
    public DateTimeOffset UtcNow => DateTimeOffset.UtcNow;

    public DateOnly GetBusinessDate(string timeZoneId)
    {
        var tz = ResolveTimeZone(timeZoneId);
        var localTime = TimeZoneInfo.ConvertTime(UtcNow, tz);
        return DateOnly.FromDateTime(localTime.DateTime);
    }

    private static TimeZoneInfo ResolveTimeZone(string timeZoneId)
    {
        if (TimeZoneInfo.TryFindSystemTimeZoneById(timeZoneId, out var tz))
        {
            return tz;
        }

        // Fallback mapping for Windows hosts when IANA IDs are supplied.
        if (string.Equals(timeZoneId, "Asia/Kathmandu", StringComparison.OrdinalIgnoreCase)
            && TimeZoneInfo.TryFindSystemTimeZoneById("Nepal Standard Time", out var nepalTz))
        {
            return nepalTz;
        }

        return TimeZoneInfo.Utc;
    }
}
