using Microsoft.EntityFrameworkCore;
using SmartQueue.Application.Common.Interfaces;
using SmartQueue.Domain.Entities;

namespace SmartQueue.Infrastructure.Data;

/// <summary>
/// Authoritative PostgreSQL Entity Framework Core DbContext for SmartQueue.
/// </summary>
public class SmartQueueDbContext(DbContextOptions<SmartQueueDbContext> options)
    : DbContext(options), IApplicationDbContext
{
    public DbSet<Organization> Organizations => Set<Organization>();

    public DbSet<Branch> Branches => Set<Branch>();

    public DbSet<Service> Services => Set<Service>();

    public DbSet<User> DomainUsers => Set<User>();

    public DbSet<OrganizationMember> OrganizationMembers => Set<OrganizationMember>();

    public DbSet<DailyQueueCounter> DailyQueueCounters => Set<DailyQueueCounter>();

    public DbSet<QueueQrCode> QueueQrCodes => Set<QueueQrCode>();

    public DbSet<QueueToken> QueueTokens => Set<QueueToken>();
}
