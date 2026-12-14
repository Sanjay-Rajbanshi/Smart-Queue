using SmartQueue.Domain.Common;
using SmartQueue.Domain.Entities;
using SmartQueue.Domain.Enums;

namespace SmartQueue.Tests.Domain;

public sealed class QueueTokenTests
{
    [Fact]
    public void QueueToken_DefaultsToWaitingStatus()
    {
        var token = new QueueToken();

        Assert.Equal(QueueTokenStatus.Waiting, token.Status);
    }

    [Fact]
    public void DomainExceptions_PreserveErrorCodes()
    {
        var notFound = new NotFoundException("Missing item.");
        var conflict = new ConflictException("State conflict.");

        Assert.Equal("NOT_FOUND", notFound.ErrorCode);
        Assert.Equal("CONFLICT", conflict.ErrorCode);
    }
}
