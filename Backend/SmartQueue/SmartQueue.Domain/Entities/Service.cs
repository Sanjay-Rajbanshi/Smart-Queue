
using System;
using System.Collections.Generic;

namespace SmartQueue.Domain.Entities
{
    public class Service
    {
        public Guid Id { get; set; }

        public Guid BranchId { get; set; }

        public string Name { get; set; } = string.Empty;

        public string TokenPrefix { get; set; } = string.Empty;

        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Navigation properties
        public Branch Branch { get; set; } = null!;

        public ICollection<QueueQrCode> QueueQrCodes { get; set; } = new List<QueueQrCode>();

        public ICollection<DailyQueueCounter> DailyQueueCounters { get; set; } = new List<DailyQueueCounter>();

        public ICollection<QueueToken> QueueTokens { get; set; } = new List<QueueToken>();
    }
}
