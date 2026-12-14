namespace SmartQueue.Domain.Common;

/// <summary>
/// Base exception for domain rule violations.
/// </summary>
public abstract class DomainException : Exception
{
    protected DomainException(string errorCode, string message)
        : base(message)
    {
        ErrorCode = errorCode;
    }

    public string ErrorCode { get; }
}

/// <summary>
/// Raised when a requested entity does not exist.
/// </summary>
public sealed class NotFoundException : DomainException
{
    public NotFoundException(string message, string errorCode = "NOT_FOUND")
        : base(errorCode, message)
    {
    }
}

/// <summary>
/// Raised when an operation violates a uniqueness or state-transition constraint.
/// </summary>
public sealed class ConflictException : DomainException
{
    public ConflictException(string message, string errorCode = "CONFLICT")
        : base(errorCode, message)
    {
    }
}
