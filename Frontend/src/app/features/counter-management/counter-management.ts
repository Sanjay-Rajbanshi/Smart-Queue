
import { Component } from '@angular/core';

type CounterStatus = 'Available' | 'Busy' | 'Offline';

interface Counter {
  id: number;
  name: string;
  service: string;
  staff: string;
  status: CounterStatus;
  currentToken: string;
}

interface CounterForm {
  name: string;
  service: string;
  staff: string;
  status: CounterStatus;
}

@Component({
  selector: 'app-counter-management',
  standalone: true,
  templateUrl: './counter-management.html',
  styleUrl: './counter-management.css',
})
export class CounterManagement {
  protected counters: Counter[] = [
    {
      id: 1,
      name: 'Counter 01',
      service: 'General Service',
      staff: 'Aarav Sharma',
      status: 'Busy',
      currentToken: 'G-001',
    },
    {
      id: 2,
      name: 'Counter 02',
      service: 'Document Verification',
      staff: 'Priya Thapa',
      status: 'Available',
      currentToken: '—',
    },
    {
      id: 3,
      name: 'Counter 03',
      service: 'Account Service',
      staff: 'Rohan KC',
      status: 'Busy',
      currentToken: 'A-005',
    },
    {
      id: 4,
      name: 'Counter 04',
      service: 'General Service',
      staff: 'Unassigned',
      status: 'Offline',
      currentToken: '—',
    },
    {
      id: 5,
      name: 'Counter 05',
      service: 'Document Verification',
      staff: 'Anisha Rai',
      status: 'Available',
      currentToken: '—',
    },
  ];

  protected readonly services: string[] = [
    'General Service',
    'Document Verification',
    'Account Service',
  ];

  protected readonly staffMembers: string[] = [
    'Aarav Sharma',
    'Priya Thapa',
    'Rohan KC',
    'Anisha Rai',
    'Suman Gurung',
    'Nisha Tamang',
    'Unassigned',
  ];

  protected searchTerm = '';
  protected selectedStatus: 'All' | CounterStatus = 'All';

  protected showForm = false;
  protected editingCounterId: number | null = null;

  protected form: CounterForm = this.getEmptyForm();

  // Counter statistics

  protected get totalCounters(): number {
    return this.counters.length;
  }

  protected get availableCount(): number {
    return this.counters.filter(
      (counter) => counter.status === 'Available',
    ).length;
  }

  protected get busyCount(): number {
    return this.counters.filter(
      (counter) => counter.status === 'Busy',
    ).length;
  }

  protected get offlineCount(): number {
    return this.counters.filter(
      (counter) => counter.status === 'Offline',
    ).length;
  }

  // Search and filtering

  protected get filteredCounters(): Counter[] {
    const search = this.searchTerm.trim().toLowerCase();

    return this.counters.filter((counter) => {
      const matchesSearch =
        !search ||
        counter.name.toLowerCase().includes(search) ||
        counter.service.toLowerCase().includes(search) ||
        counter.staff.toLowerCase().includes(search);

      const matchesStatus =
        this.selectedStatus === 'All' ||
        counter.status === this.selectedStatus;

      return matchesSearch && matchesStatus;
    });
  }

  protected onSearchChange(event: Event): void {
    this.searchTerm = (event.target as HTMLInputElement).value;
  }

  protected onStatusChange(event: Event): void {
    this.selectedStatus = (event.target as HTMLSelectElement)
      .value as 'All' | CounterStatus;
  }

  // Form operations

  private getEmptyForm(): CounterForm {
    return {
      name: '',
      service: this.services[0],
      staff: 'Unassigned',
      status: 'Available',
    };
  }

  protected openAddForm(): void {
    this.editingCounterId = null;
    this.form = this.getEmptyForm();
    this.showForm = true;
  }

  protected openEditForm(counter: Counter): void {
    this.editingCounterId = counter.id;

    this.form = {
      name: counter.name,
      service: counter.service,
      staff: counter.staff,
      status: counter.status,
    };

    this.showForm = true;
  }

  protected onFormInputChange(
    field: keyof CounterForm,
    event: Event,
  ): void {
    const target = event.target as HTMLInputElement | HTMLSelectElement;

    if (field === 'status') {
      this.form.status = target.value as CounterStatus;
      return;
    }

    if (field === 'name') {
      this.form.name = target.value;
    } else if (field === 'service') {
      this.form.service = target.value;
    } else if (field === 'staff') {
      this.form.staff = target.value;
    }
  }

  protected saveCounter(): void {
    const name = this.form.name.trim();

    if (!name || !this.form.service || !this.form.staff) {
      return;
    }

    const duplicate = this.counters.some(
      (counter) =>
        counter.name.toLowerCase() === name.toLowerCase() &&
        counter.id !== this.editingCounterId,
    );

    if (duplicate) {
      alert('A counter with this name already exists.');
      return;
    }

    if (this.editingCounterId !== null) {
      const counter = this.counters.find(
        (item) => item.id === this.editingCounterId,
      );

      if (!counter) return;

      counter.name = name;
      counter.service = this.form.service;
      counter.staff = this.form.staff;

      // Do not change a busy counter's status through the edit form.
      if (counter.status !== 'Busy') {
        counter.status = this.form.status;
      }
    } else {
      const newCounter: Counter = {
        id: Math.max(0, ...this.counters.map((item) => item.id)) + 1,
        name,
        service: this.form.service,
        staff: this.form.staff,
        status: this.form.status,
        currentToken: '—',
      };

      this.counters = [...this.counters, newCounter];
    }

    this.closeForm();
  }

  protected closeForm(): void {
    this.showForm = false;
    this.editingCounterId = null;
    this.form = this.getEmptyForm();
  }

  // Counter operations

  protected toggleAvailability(counter: Counter): void {
    if (counter.status === 'Busy') {
      return;
    }

    counter.status =
      counter.status === 'Available' ? 'Offline' : 'Available';
  }

  protected removeCounter(counter: Counter): void {
    if (counter.status === 'Busy') {
      alert('A busy counter cannot be removed.');
      return;
    }

    const confirmed = confirm(
      `Are you sure you want to remove ${counter.name}?`,
    );

    if (!confirmed) return;

    this.counters = this.counters.filter(
      (item) => item.id !== counter.id,
    );
  }

  protected refreshCounters(): void {
    this.counters = [...this.counters];
  }
}
