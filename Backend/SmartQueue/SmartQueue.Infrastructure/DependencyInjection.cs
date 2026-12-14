using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartQueue.Application.Common.Interfaces;
using SmartQueue.Infrastructure.Data;
using SmartQueue.Infrastructure.Time;

namespace SmartQueue.Infrastructure;

/// <summary>
/// Registers PostgreSQL persistence and infrastructure services.
/// </summary>
public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        services.AddDbContext<SmartQueueDbContext>(options =>
            options.UseNpgsql(
                connectionString,
                npgsql => npgsql.MigrationsAssembly(typeof(SmartQueueDbContext).Assembly.FullName)));

        services.AddScoped<IApplicationDbContext>(sp => sp.GetRequiredService<SmartQueueDbContext>());
        services.AddSingleton<IClock, SystemClock>();

        return services;
    }
}
