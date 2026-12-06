
namespace SmartQueue.Domain.Enums
{
    public enum QueueTokenStatus
    {
        Waiting = 1,
        Called = 2,
        Serving = 3,
        Completed = 4,
        Skipped = 5,
        Cancelled = 6
    }
}
