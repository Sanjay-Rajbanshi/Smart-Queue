namespace SmartQueue.API.Configuration;

/// <summary>
/// Allowed frontend origins for browser CORS requests.
/// </summary>
public sealed class CorsOptions
{
    public const string SectionName = "Cors";

    public string[] AllowedOrigins { get; init; } = [];
}
