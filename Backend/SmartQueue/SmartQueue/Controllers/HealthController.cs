
using Microsoft.AspNetCore.Mvc;

namespace SmartQueue.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class HealthController : ControllerBase
    {
        [HttpGet]
        public IActionResult Get()
        {
            return Ok(new
            {
                status = "Healthy",
                message = "SmartQueue API is running successfully.",
                serverTime = DateTime.UtcNow
            });
        }
    }
}
