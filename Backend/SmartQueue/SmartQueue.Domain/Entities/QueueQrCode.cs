
using System;

namespace SmartQueue.Domain.Entities
{
    public class QueueQrCode
    {
        public Guid Id { get; set; }

        public Guid ServiceId { get; set; }

        public string Code { get; set; } = string.Empty;

        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime? RevokedAt { get; set; }

        // Navigation property
        public Service Service { get; set; } = null!;
    }
}
