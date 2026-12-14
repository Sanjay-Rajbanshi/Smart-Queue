using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using SmartQueue.Application.Features.Health;

namespace SmartQueue.Application;

/// <summary>
/// Registers Application layer use cases, validators, and domain-facing services.
/// </summary>
public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddValidatorsFromAssembly(typeof(DependencyInjection).Assembly);
        services.AddScoped<IHealthService, HealthService>();
        return services;
    }
}
