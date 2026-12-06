
using System;

namespace SmartQueue.Domain.Entities
{
    public class Branch
    {
        public Guid Id { get; set; }

        public Guid OrganizationId { get; set; }

        public string Name { get; set; } = string.Empty;

        public string? Address { get; set; }

        public string TimeZoneId { get; set; } = string.Empty;

        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Navigation property
        public Organization Organization { get; set; } = null!;
    }
}
