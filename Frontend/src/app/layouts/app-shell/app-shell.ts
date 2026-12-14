import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="sq-shell">
      <header class="sq-header">
        <div class="sq-brand">
          <strong>SmartQueue</strong>
          <span class="sq-badge">Foundation</span>
        </div>
        <nav class="sq-nav" aria-label="Placeholder navigation">
          <a routerLink="/dashboard" routerLinkActive="is-active">Dashboard</a>
          <a routerLink="/queues" routerLinkActive="is-active">Queues</a>
          <a routerLink="/counters" routerLinkActive="is-active">Counters</a>
          <a routerLink="/walk-ins" routerLinkActive="is-active">Walk-Ins</a>
          <a routerLink="/admin" routerLinkActive="is-active">Admin</a>
          <a routerLink="/display" routerLinkActive="is-active">Public Display</a>
        </nav>
      </header>

      <main class="sq-main">
        <router-outlet />
      </main>
    </div>
  `,
  styles: `
    .sq-shell {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }

    .sq-header {
      background: var(--sq-navy-900);
      color: #ffffff;
      padding: 0.85rem 1.5rem;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }

    .sq-brand {
      display: flex;
      align-items: center;
      gap: 0.6rem;
    }

    .sq-badge {
      font-size: 0.72rem;
      padding: 0.15rem 0.5rem;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.14);
    }

    .sq-nav {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .sq-nav a {
      color: #cbd5e1;
      padding: 0.35rem 0.65rem;
      border-radius: var(--sq-radius-sm);
      font-size: 0.85rem;
    }

    .sq-nav a.is-active {
      background: var(--sq-blue-600);
      color: #ffffff;
    }

    .sq-main {
      max-width: 1100px;
      width: 100%;
      margin: 1.5rem auto;
      padding: 0 1rem;
    }
  `,
})
export class AppShell {}
