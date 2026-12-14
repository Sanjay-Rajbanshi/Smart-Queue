using SmartQueue.Application.Common.Interfaces;
using SmartQueue.Application.Features.Health;
using SmartQueue.Infrastructure.Time;

namespace SmartQueue.Tests.Application;

public sealed class ClockAndHealthTests
{
    [Fact]
    public void SystemClock_ResolvesAsiaKathmanduBusinessDate()
    {
        var clock = new SystemClock();

        var businessDate = clock.GetBusinessDate("Asia/Kathmandu");

        Assert.NotEqual(default, businessDate);
    }

    [Fact]
    public void HealthService_ReturnsHealthyResponseFromClock()
    {
        var fixedTime = new DateTimeOffset(2026, 12, 14, 12, 0, 0, TimeSpan.Zero);
        var service = new HealthService(new StubClock(fixedTime));

        var result = service.GetHealth();

        Assert.Equal("Healthy", result.Status);
        Assert.Equal(fixedTime, result.ServerTime);
    }

    private sealed class StubClock(DateTimeOffset utcNow) : IClock
    {
        public DateTimeOffset UtcNow => utcNow;

        public DateOnly GetBusinessDate(string timeZoneId) => DateOnly.FromDateTime(utcNow.UtcDateTime);
    }
}
