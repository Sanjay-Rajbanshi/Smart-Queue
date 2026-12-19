import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { AppShell } from './layouts/app-shell/app-shell';

const loadPlaceholder = () =>
  import('./shared/components/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage);
const loadDashboard = () =>
  import('./features/dashboard/dashboard').then((m) => m.Dashboard);

const loadQueueManagement = () =>
  import('./features/queue-management/queue-management')
    .then((m) => m.QueueManagement);

    const loadCounterManagement = () =>
  import('./features/counter-management/counter-management')
    .then((m) => m.CounterManagement);

    const loadOrganizationManagement = () =>
  import('./features/organization-management/organization-management/organization-management')
    .then((m) => m.OrganizationManagement);

export const routes: Routes = [
  {
    path: '',
    component: AppShell,
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: loadDashboard,
        data: {
          title: 'Staff Dashboard',
          description: 'Placeholder route for staff queue overview.',
        },
      },

      

      {
  path: 'queues',
  loadComponent: loadQueueManagement,
  data: {
    title: 'Queue Management',
    description: 'Manage customer tokens and queue operations.',
  },
      },
      {
        path: 'counters',
        loadComponent: loadCounterManagement,
        data: {
          title: 'Counter Management',
    description: 'Manage service counters and staff assignments.',
        },
      },
      {
        path: 'walk-ins',
        loadComponent: loadPlaceholder,
        data: {
          title: 'Walk-In Tokens',
          description: 'Placeholder route for receptionist walk-in token issuance.',
        },
      },
      {
        path: 'admin',
         loadComponent: loadOrganizationManagement,
  data: {
    title: 'Organization Management',
    description: 'Manage your organization profile and branch locations.',
  },
      },
      {
        path: 'display',
        loadComponent: loadPlaceholder,
        data: {
          title: 'Public Display',
          description: 'Placeholder route for dynamic QR and now-serving boards.',
        },
        
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
