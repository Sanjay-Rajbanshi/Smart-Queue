
import { Component } from '@angular/core';

type QueueStatus = 'Waiting' | 'Serving' | 'Completed' | 'Skipped';
type QueueFilter = 'All' | QueueStatus;

interface QueueToken {
  token: string;
  name: string;
  service: string;
  counter: string;
  waitTime: string;
  status: QueueStatus;
}

@Component({
  selector: 'app-queue-management',
  standalone: true,
  templateUrl: './queue-management.html',
  styleUrl: './queue-management.css',
})
export class QueueManagement {
  protected searchTerm = '';
  protected selectedStatus: QueueFilter = 'All';
  protected selectedService = 'All';

  protected tokens: QueueToken[] = [
    {
      token: 'G-001',
      name: 'Aarav Sharma',
      service: 'General Service',
      counter: 'Counter 01',
      waitTime: '18 min',
      status: 'Serving',
    },
    {
      token: 'G-002',
      name: 'Priya Thapa',
      service: 'General Service',
      counter: '—',
      waitTime: '12 min',
      status: 'Waiting',
    },
    {
      token: 'D-003',
      name: 'Rohan KC',
      service: 'Document Verification',
      counter: '—',
      waitTime: '9 min',
      status: 'Waiting',
    },
    {
      token: 'G-004',
      name: 'Anisha Rai',
      service: 'General Service',
      counter: '—',
      waitTime: '6 min',
      status: 'Waiting',
    },
    {
      token: 'A-005',
      name: 'Suman Gurung',
      service: 'Account Service',
      counter: '—',
      waitTime: '3 min',
      status: 'Waiting',
    },
    {
      token: 'D-006',
      name: 'Nisha Tamang',
      service: 'Document Verification',
      counter: 'Counter 02',
      waitTime: 'Completed',
      status: 'Completed',
    },
    {
      token: 'G-007',
      name: 'Bikash Shrestha',
      service: 'General Service',
      counter: '—',
      waitTime: '25 min',
      status: 'Skipped',
    },
  ];

  protected get services(): string[] {
    return [
      ...new Set(this.tokens.map((token) => token.service)),
    ];
  }

  protected get filteredTokens(): QueueToken[] {
    const search = this.searchTerm.trim().toLowerCase();

    return this.tokens.filter((token) => {
      const matchesSearch =
        !search ||
        token.token.toLowerCase().includes(search) ||
        token.name.toLowerCase().includes(search);

      const matchesStatus =
        this.selectedStatus === 'All' ||
        token.status === this.selectedStatus;

      const matchesService =
        this.selectedService === 'All' ||
        token.service === this.selectedService;

      return matchesSearch && matchesStatus && matchesService;
    });
  }

  protected get totalCount(): number {
    return this.tokens.length;
  }

  protected get waitingCount(): number {
    return this.tokens.filter(
      (token) => token.status === 'Waiting'
    ).length;
  }

  protected get servingCount(): number {
    return this.tokens.filter(
      (token) => token.status === 'Serving'
    ).length;
  }

  protected get completedCount(): number {
    return this.tokens.filter(
      (token) => token.status === 'Completed'
    ).length;
  }

  protected get skippedCount(): number {
    return this.tokens.filter(
      (token) => token.status === 'Skipped'
    ).length;
  }

  protected onSearchChange(event: Event): void {
    this.searchTerm = (event.target as HTMLInputElement).value;
  }

  protected onStatusChange(event: Event): void {
    this.selectedStatus = (event.target as HTMLSelectElement)
      .value as QueueFilter;
  }

  protected onServiceChange(event: Event): void {
    this.selectedService = (event.target as HTMLSelectElement).value;
  }

  protected callToken(token: QueueToken): void {
    if (this.servingCount > 0 || token.status !== 'Waiting') {
      return;
    }

    token.status = 'Serving';
    token.counter = 'Counter 01';
  }

  protected recallToken(token: QueueToken): void {
    if (token.status !== 'Serving') return;

    alert(`Recalling token ${token.token}`);
  }

  protected skipToken(token: QueueToken): void {
    if (token.status !== 'Serving') return;

    token.status = 'Skipped';
    token.counter = '—';
  }

  protected completeToken(token: QueueToken): void {
    if (token.status !== 'Serving') return;

    token.status = 'Completed';
  }

  protected requeueToken(token: QueueToken): void {
    if (token.status !== 'Skipped') return;

    token.status = 'Waiting';
    token.counter = '—';
  }

  protected refreshQueue(): void {
    this.tokens = [...this.tokens];
  }
}
