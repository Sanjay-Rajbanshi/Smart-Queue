using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartQueue.Application.Features.Health;

namespace SmartQueue.API.Controllers;

/// <summary>
/// Exposes system liveness and server clock checks.
/// </summary>
[ApiController]
[Route("api/[controller]")]
public class HealthController(IHealthService healthService) : ControllerBase
{
    /// <summary>
    /// Returns API health status and authoritative UTC server time.
    /// </summary>
    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType<HealthStatusResponse>(StatusCodes.Status200OK)]
    public ActionResult<HealthStatusResponse> Get(CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        return Ok(healthService.GetHealth());
    }
}
