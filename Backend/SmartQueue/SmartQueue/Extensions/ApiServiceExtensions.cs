using System.Text.Json.Serialization;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using SmartQueue.API.Configuration;
using SmartQueue.API.Middleware;
using SmartQueue.Infrastructure.Data;

namespace SmartQueue.API.Extensions;

/// <summary>
/// Registers API controllers, OpenAPI, CORS, health checks, and exception handling.
/// </summary>
public static class ApiServiceExtensions
{
    public const string FrontendCorsPolicy = "SmartQueueFrontend";

    public static IServiceCollection AddApiServices(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.Configure<CorsOptions>(configuration.GetSection(CorsOptions.SectionName));

        services.AddControllers()
            .AddJsonOptions(options =>
            {
                options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
            });

        services.AddProblemDetails();
        services.AddExceptionHandler<ApiExceptionHandler>();
        services.AddOpenApi();

        services.AddHealthChecks()
            .AddCheck("self", () => HealthCheckResult.Healthy(), tags: ["live"])
            .AddDbContextCheck<SmartQueueDbContext>(name: "database", tags: ["ready"]);

        var corsOptions = configuration.GetSection(CorsOptions.SectionName).Get<CorsOptions>() ?? new CorsOptions();
        services.AddCors(options =>
        {
            options.AddPolicy(FrontendCorsPolicy, policy =>
            {
                if (corsOptions.AllowedOrigins.Length > 0)
                {
                    policy.WithOrigins(corsOptions.AllowedOrigins)
                        .AllowAnyHeader()
                        .AllowAnyMethod()
                        .AllowCredentials();
                }
            });
        });

        services.AddAuthorization();

        return services;
    }
}
