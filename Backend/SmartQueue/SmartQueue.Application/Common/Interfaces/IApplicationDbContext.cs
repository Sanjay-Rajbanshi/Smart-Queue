using Microsoft.EntityFrameworkCore;
using SmartQueue.Domain.Entities;

namespace SmartQueue.Application.Common.Interfaces;

/// <summary>
/// Provider-agnostic persistence abstraction for SmartQueue application use cases.
/// </summary>
public interface IApplicationDbContext
{
    DbSet<Organization> Organizations { get; }

    DbSet<Branch> Branches { get; }

    DbSet<Service> Services { get; }

    DbSet<User> DomainUsers { get; }

    DbSet<OrganizationMember> OrganizationMembers { get; }

    DbSet<DailyQueueCounter> DailyQueueCounters { get; }

    DbSet<QueueQrCode> QueueQrCodes { get; }

    DbSet<QueueToken> QueueTokens { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
