
using Microsoft.EntityFrameworkCore;

namespace SmartQueue.Infrastructure.Data
{
    public class SmartQueueDbContext : DbContext
    {
        public SmartQueueDbContext(DbContextOptions<SmartQueueDbContext> options)
            : base(options)
        {
        }
    }
}
