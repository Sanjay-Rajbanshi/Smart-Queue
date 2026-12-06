
using System;
using SmartQueue.Domain.Enums;

namespace SmartQueue.Domain.Entities
{
    public class QueueToken
    {
        public Guid Id { get; set; }

        public Guid UserId { get; set; }

        public Guid ServiceId { get; set; }

        public DateOnly QueueDate { get; set; }

        public int TokenNumber { get; set; }

        public string TokenDisplay { get; set; } = string.Empty;

        public QueueTokenStatus Status { get; set; } = QueueTokenStatus.Waiting;

        public DateTime IssuedAt { get; set; } = DateTime.UtcNow;

        public DateTime? CalledAt { get; set; }

        public DateTime? CompletedAt { get; set; }

        // Navigation properties
        public User User { get; set; } = null!;

        public Service Service { get; set; } = null!;
    }
}
