
using System;
using System.Collections.Generic;

namespace SmartQueue.Domain.Entities
{
    public class User
    {
        public Guid Id { get; set; }

        public string FullName { get; set; } = string.Empty;

        public string? PhoneNumber { get; set; }

        public string? Email { get; set; }

        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Navigation properties
        public ICollection<QueueToken> QueueTokens { get; set; } = new List<QueueToken>();

        public ICollection<OrganizationMember> OrganizationMemberships { get; set; } = new List<OrganizationMember>();
    }
}
