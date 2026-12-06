
using System;
using System.Collections.Generic;

namespace SmartQueue.Domain.Entities
{
    public class Organization
    {
        public Guid Id { get; set; }

        public string Name { get; set; } = string.Empty;

        public string? Description { get; set; }

        public string? Email { get; set; }

        public string? PhoneNumber { get; set; }

        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Navigation properties
        public ICollection<Branch> Branches { get; set; } = new List<Branch>();
    }
}
