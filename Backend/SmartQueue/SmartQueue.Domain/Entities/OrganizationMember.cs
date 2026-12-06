
using System;

namespace SmartQueue.Domain.Entities
{
    public class OrganizationMember
    {
        public Guid Id { get; set; }

        public Guid OrganizationId { get; set; }

        public Guid UserId { get; set; }

        public string Role { get; set; } = string.Empty;

        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Navigation properties
        public Organization Organization { get; set; } = null!;

        public User User { get; set; } = null!;
    }
}
