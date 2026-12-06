
using System;

namespace SmartQueue.Domain.Entities
{
    public class DailyQueueCounter
    {
        public Guid Id { get; set; }

        public Guid ServiceId { get; set; }

        public DateOnly QueueDate { get; set; }

        public int LastNumber { get; set; }

        // Navigation property
        public Service Service { get; set; } = null!;
    }
}
