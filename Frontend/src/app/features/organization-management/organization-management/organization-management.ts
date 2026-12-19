
import { Component } from '@angular/core';

type BranchStatus = 'Active' | 'Inactive';

interface Branch {
  id: number;
  name: string;
  code: string;
  address: string;
  phone: string;
  manager: string;
  status: BranchStatus;
}

interface BranchForm {
  name: string;
  code: string;
  address: string;
  phone: string;
  manager: string;
}

@Component({
  selector: 'app-organization-management',
  standalone: true,
  templateUrl: './organization-management.html',
  styleUrl: './organization-management.css',
})
export class OrganizationManagement {
  protected organization = {
    name: 'ABC Organization',
    type: 'Healthcare',
    email: 'info@abcorganization.com',
    phone: '+977 9800000000',
    address: 'Kathmandu, Nepal',
  };

  protected branches: Branch[] = [
    {
      id: 1,
      name: 'Kathmandu Main Branch',
      code: 'KTM-001',
      address: 'New Baneshwor, Kathmandu',
      phone: '+977 9800000001',
      manager: 'Aarav Sharma',
      status: 'Active',
    },
    {
      id: 2,
      name: 'Lalitpur Branch',
      code: 'LTP-001',
      address: 'Jawalakhel, Lalitpur',
      phone: '+977 9800000002',
      manager: 'Priya Thapa',
      status: 'Active',
    },
    {
      id: 3,
      name: 'Bhaktapur Branch',
      code: 'BKT-001',
      address: 'Suryabinayak, Bhaktapur',
      phone: '+977 9800000003',
      manager: 'Rohan KC',
      status: 'Inactive',
    },
  ];

  protected searchTerm = '';
  protected selectedStatus: 'All' | BranchStatus = 'All';

  protected showForm = false;
  protected editingBranchId: number | null = null;

  protected form: BranchForm = this.getEmptyForm();

  protected get totalBranches(): number {
    return this.branches.length;
  }

  protected get activeBranches(): number {
    return this.branches.filter(
      branch => branch.status === 'Active',
    ).length;
  }

  protected get inactiveBranches(): number {
    return this.branches.filter(
      branch => branch.status === 'Inactive',
    ).length;
  }

  protected get filteredBranches(): Branch[] {
    const search = this.searchTerm.trim().toLowerCase();

    return this.branches.filter(branch => {
      const matchesSearch =
        !search ||
        branch.name.toLowerCase().includes(search) ||
        branch.code.toLowerCase().includes(search) ||
        branch.address.toLowerCase().includes(search) ||
        branch.manager.toLowerCase().includes(search);

      const matchesStatus =
        this.selectedStatus === 'All' ||
        branch.status === this.selectedStatus;

      return matchesSearch && matchesStatus;
    });
  }

  private getEmptyForm(): BranchForm {
    return {
      name: '',
      code: '',
      address: '',
      phone: '',
      manager: '',
    };
  }

  protected onSearchChange(event: Event): void {
    this.searchTerm = (event.target as HTMLInputElement).value;
  }

  protected onStatusChange(event: Event): void {
    this.selectedStatus = (event.target as HTMLSelectElement)
      .value as 'All' | BranchStatus;
  }

  protected onFormInputChange(
    field: keyof BranchForm,
    event: Event,
  ): void {
    const value = (event.target as HTMLInputElement).value;
    this.form[field] = value;
  }

  protected openAddForm(): void {
    this.editingBranchId = null;
    this.form = this.getEmptyForm();
    this.showForm = true;
  }

  protected openEditForm(branch: Branch): void {
    this.editingBranchId = branch.id;

    this.form = {
      name: branch.name,
      code: branch.code,
      address: branch.address,
      phone: branch.phone,
      manager: branch.manager,
    };

    this.showForm = true;
  }

  protected saveBranch(): void {
    const name = this.form.name.trim();
    const code = this.form.code.trim().toUpperCase();

    if (
      !name ||
      !code ||
      !this.form.address.trim() ||
      !this.form.phone.trim()
    ) {
      alert('Please fill in all required fields.');
      return;
    }

    const duplicateCode = this.branches.some(
      branch =>
        branch.code.toLowerCase() === code.toLowerCase() &&
        branch.id !== this.editingBranchId,
    );

    if (duplicateCode) {
      alert('A branch with this code already exists.');
      return;
    }

    if (this.editingBranchId !== null) {
      const branch = this.branches.find(
        item => item.id === this.editingBranchId,
      );

      if (!branch) return;

      branch.name = name;
      branch.code = code;
      branch.address = this.form.address.trim();
      branch.phone = this.form.phone.trim();
      branch.manager = this.form.manager.trim() || 'Unassigned';
    } else {
      const newBranch: Branch = {
        id: Math.max(0, ...this.branches.map(item => item.id)) + 1,
        name,
        code,
        address: this.form.address.trim(),
        phone: this.form.phone.trim(),
        manager: this.form.manager.trim() || 'Unassigned',
        status: 'Active',
      };

      this.branches = [...this.branches, newBranch];
    }

    this.closeForm();
  }

  protected toggleBranchStatus(branch: Branch): void {
    branch.status =
      branch.status === 'Active' ? 'Inactive' : 'Active';
  }

  protected closeForm(): void {
    this.showForm = false;
    this.editingBranchId = null;
    this.form = this.getEmptyForm();
  }

  protected refreshBranches(): void {
    this.branches = [...this.branches];
  }
}
