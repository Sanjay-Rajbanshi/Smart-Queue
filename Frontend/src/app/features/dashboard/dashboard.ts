
import { Component } from '@angular/core';

interface QueueCustomer {
  token: string;
  name: string;
  service: string;
  time: string;
  status: 'Waiting' | 'Serving' | 'Skipped';
}
type QueueFilter = 'All' | 'Waiting' | 'Serving' | 'Skipped';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard {
  protected readonly today = new Intl.DateTimeFormat('en', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  protected customers: QueueCustomer[] = [
    { token: 'G-001', name: 'Aarav Sharma', service: 'General Service', time: '18 min', status: 'Serving' },
    { token: 'G-002', name: 'Priya Thapa', service: 'General Service', time: '12 min', status: 'Waiting' },
    { token: 'G-003', name: 'Rohan KC', service: 'Document Verification', time: '9 min', status: 'Waiting' },
    { token: 'G-004', name: 'Anisha Rai', service: 'General Service', time: '6 min', status: 'Waiting' },
    { token: 'G-005', name: 'Suman Gurung', service: 'Account Service', time: '3 min', status: 'Waiting' },
  ];
  

  protected currentCustomer: QueueCustomer | null = this.customers[0];
  protected servedCount = 24;
  protected skippedCount = 2;

  protected searchTerm = '';
protected selectedStatus: QueueFilter = 'All';

protected get filteredCustomers(): QueueCustomer[] {
  const search = this.searchTerm.trim().toLowerCase();

  return this.customers.filter((customer) => {
    const matchesSearch =
      !search ||
      customer.token.toLowerCase().includes(search) ||
      customer.name.toLowerCase().includes(search);

    const matchesStatus =
      this.selectedStatus === 'All' ||
      customer.status === this.selectedStatus;

    return matchesSearch && matchesStatus;
  });
}

protected onSearchChange(event: Event): void {
  this.searchTerm = (event.target as HTMLInputElement).value;
}

protected onStatusChange(event: Event): void {
  this.selectedStatus = (event.target as HTMLSelectElement)
    .value as QueueFilter;
}

  protected get waitingCount(): number {
    return this.customers.filter(
      (customer) => customer.status === 'Waiting'
    ).length;
  }

  protected get totalCustomers(): number {
    return this.servedCount + this.skippedCount +
      this.customers.filter(
        (customer) => customer.status !== 'Skipped'
      ).length;
  }

  protected get waitingPercentage(): number {
    return this.totalCustomers
      ? (this.waitingCount / this.totalCustomers) * 100 : 0;
  }

  protected get servedPercentage(): number {
    return this.totalCustomers
      ? (this.servedCount / this.totalCustomers) * 100 : 0;
  }

  protected get skippedPercentage(): number {
    return this.totalCustomers
      ? (this.skippedCount / this.totalCustomers) * 100 : 0;
  }

  protected callNext(): void {
    if (this.currentCustomer) return;

    const next = this.customers.find(
      (customer) => customer.status === 'Waiting'
    );

    if (!next) return;

    next.status = 'Serving';
    this.currentCustomer = next;
  }

  protected recall(): void {
    if (this.currentCustomer) {
      alert(`Recalling token ${this.currentCustomer.token}`);
    }
  }

  protected skip(): void {
    if (!this.currentCustomer) return;

    this.currentCustomer.status = 'Skipped';
    this.skippedCount++;
    this.currentCustomer = null;
  }

  protected complete(): void {
    if (!this.currentCustomer) return;

    this.customers = this.customers.filter(
      (customer) => customer.token !== this.currentCustomer?.token
    );

    this.servedCount++;
    this.currentCustomer = null;
  }

  protected refreshQueue(): void {
    this.customers = [...this.customers];
  }

  protected callCustomer(customer: QueueCustomer): void {
  if (this.currentCustomer) return;
  if (customer.status !== 'Waiting') return;

  customer.status = 'Serving';
  this.currentCustomer = customer;
}

protected requeueCustomer(customer: QueueCustomer): void {
  if (customer.status !== 'Skipped') return;

  customer.status = 'Waiting';
  this.skippedCount--;
}
}
