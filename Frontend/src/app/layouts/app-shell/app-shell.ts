
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="sq-shell">
      <aside class="sidebar">
        <a class="brand" routerLink="/dashboard">
          <span class="brand-logo">S</span>
          <span>
            <strong>SmartQueue</strong>
            <small>QUEUE MANAGEMENT</small>
          </span>
        </a>

        <div class="nav-section">
          <span class="nav-heading">WORKSPACE</span>

          <nav aria-label="Main navigation">
            <a routerLink="/dashboard" routerLinkActive="active"
              [routerLinkActiveOptions]="{ exact: true }">
              <span class="nav-icon">▦</span> Dashboard
            </a>
            <a routerLink="/queues" routerLinkActive="active">
              <span class="nav-icon">☷</span> Queue Management
            </a>
            <a routerLink="/counters" routerLinkActive="active">
              <span class="nav-icon">▣</span> Counters
            </a>
            <a routerLink="/walk-ins" routerLinkActive="active">
              <span class="nav-icon">＋</span> Walk-In Tokens
            </a>
          </nav>

          <span class="nav-heading management-heading">MANAGEMENT</span>

          <nav aria-label="Management navigation">
            <a routerLink="/admin" routerLinkActive="active">
              <span class="nav-icon">♙</span> Administration
            </a>
            <a routerLink="/display" routerLinkActive="active">
              <span class="nav-icon">▤</span> Public Display
            </a>
          </nav>
        </div>

        <div class="sidebar-bottom">
          <div class="help-card">
            <span class="help-icon">?</span>
            <strong>Need help?</strong>
            <p>Contact your system administrator for assistance.</p>
          </div>

          <div class="sidebar-user">
            <div class="avatar">SA</div>
            <div class="user-info">
              <strong>Staff Account</strong>
              <small>Administrator</small>
            </div>
            <span class="user-menu">⋮</span>
          </div>
        </div>
      </aside>

      <div class="main-area">
        <header class="topbar">
          <div class="breadcrumb">
            <span>Workspace</span>
            <span class="breadcrumb-separator">/</span>
            <strong>Dashboard</strong>
          </div>

          <div class="topbar-actions">
            <div class="branch-selector">
              <span class="branch-icon">⌖</span>
              <span>
                <small>BRANCH</small>
                <strong>Main Branch</strong>
              </span>
              <span class="chevron">⌄</span>
            </div>

            <button class="notification-button" aria-label="Notifications">
              ♧
              <i></i>
            </button>

            <div class="topbar-avatar">SA</div>
          </div>
        </header>

        <main class="page-content">
          <router-outlet />
        </main>

        <footer class="footer">
          <span>© 2026 SmartQueue. All rights reserved.</span>
          <span>Staff Management Portal</span>
        </footer>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100vh;
    }

    .sq-shell {
      min-height: 100vh;
      display: flex;
      background: var(--sq-bg);
    }

    .sidebar {
      width: 250px;
      flex-shrink: 0;
      background: #102c49;
      color: white;
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      padding: 1.45rem 1rem 1rem;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0 0.5rem 1.8rem;
      color: white;
    }

    .brand-logo {
      width: 40px;
      height: 40px;
      display: grid;
      place-items: center;
      background: #2563eb;
      border-radius: 11px;
      font-size: 1.4rem;
      font-weight: 800;
    }

    .brand strong, .brand small {
      display: block;
    }

    .brand strong {
      font-size: 1.12rem;
      letter-spacing: -0.3px;
    }

    .brand small {
      color: #9bb0c6;
      font-size: 0.58rem;
      letter-spacing: 1.25px;
      margin-top: 0.15rem;
    }

    .nav-heading {
      display: block;
      color: #829bb5;
      font-size: 0.65rem;
      font-weight: 700;
      letter-spacing: 1.1px;
      padding: 0.5rem 0.7rem;
    }

    nav {
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
      margin-top: 0.5rem;
    }

    nav a {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      color: #c1d0df;
      padding: 0.75rem 0.8rem;
      border-radius: 7px;
      font-size: 0.84rem;
      transition: 0.15s ease;
    }

    nav a:hover {
      color: white;
      background: rgba(255,255,255,0.08);
    }

    nav a.active {
      background: #2563eb;
      color: white;
      font-weight: 650;
    }

    .nav-icon {
      width: 20px;
      text-align: center;
      font-size: 1.05rem;
    }

    .management-heading {
      margin-top: 1.6rem;
    }

    .sidebar-bottom {
      margin-top: auto;
    }

    .help-card {
      background: rgba(255,255,255,0.07);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 9px;
      padding: 0.9rem;
      margin-bottom: 1.2rem;
    }

    .help-icon {
      display: grid;
      place-items: center;
      width: 25px;
      height: 25px;
      border-radius: 50%;
      background: #284b6c;
      color: #dceaff;
      font-size: 0.85rem;
      margin-bottom: 0.55rem;
    }

    .help-card strong {
      font-size: 0.8rem;
    }

    .help-card p {
      color: #9bb0c6;
      font-size: 0.7rem;
      margin-top: 0.3rem;
      line-height: 1.5;
    }

    .sidebar-user {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      padding: 0.85rem 0.2rem 0;
      border-top: 1px solid rgba(255,255,255,0.12);
    }

    .avatar, .topbar-avatar {
      display: grid;
      place-items: center;
      border-radius: 50%;
      background: #dbeafe;
      color: #1d4ed8;
      font-size: 0.75rem;
      font-weight: 750;
      width: 34px;
      height: 34px;
      flex-shrink: 0;
    }

    .user-info {
      min-width: 0;
      flex: 1;
    }

    .user-info strong, .user-info small {
      display: block;
    }

    .user-info strong {
      font-size: 0.76rem;
    }

    .user-info small {
      color: #9bb0c6;
      font-size: 0.68rem;
      margin-top: 0.1rem;
    }

    .user-menu {
      color: #9bb0c6;
    }

    .main-area {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }

    .topbar {
      min-height: 70px;
      padding: 0 2rem;
      background: white;
      border-bottom: 1px solid var(--sq-border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }

    .breadcrumb {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      color: #94a3b8;
      font-size: 0.8rem;
    }

    .breadcrumb strong {
      color: #334155;
      font-weight: 650;
    }

    .breadcrumb-separator {
      color: #cbd5e1;
    }

    .topbar-actions {
      display: flex;
      align-items: center;
      gap: 1.1rem;
    }

    .branch-selector {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      padding-right: 1rem;
      border-right: 1px solid var(--sq-border);
    }

    .branch-icon {
      color: #2563eb;
      font-size: 1.3rem;
    }

    .branch-selector small, .branch-selector strong {
      display: block;
    }

    .branch-selector small {
      color: #94a3b8;
      font-size: 0.58rem;
      letter-spacing: 0.7px;
    }

    .branch-selector strong {
      color: #334155;
      font-size: 0.76rem;
      margin-top: 0.1rem;
    }

    .chevron {
      color: #94a3b8;
      margin-left: 0.2rem;
    }

    .notification-button {
      position: relative;
      border: 0;
      background: transparent;
      color: #64748b;
      font-size: 1.25rem;
      cursor: pointer;
    }

    .notification-button i {
      position: absolute;
      right: 1px;
      top: 1px;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #ef4444;
      border: 1px solid white;
    }

    .topbar-avatar {
      width: 36px;
      height: 36px;
    }

    .page-content {
      flex: 1;
      width: 100%;
      max-width: 1600px;
      margin: 0 auto;
      padding: 1.8rem 2rem;
    }

    .footer {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      padding: 1rem 2rem;
      border-top: 1px solid var(--sq-border);
      background: white;
      color: #94a3b8;
      font-size: 0.7rem;
    }

    @media (max-width: 850px) {
      .sidebar {
        width: 215px;
      }

      .topbar {
        padding: 0 1.2rem;
      }

      .page-content {
        padding: 1.4rem 1.2rem;
      }
    }

    @media (max-width: 650px) {
      .sq-shell {
        flex-direction: column;
      }

      .sidebar {
        width: 100%;
        min-height: auto;
        padding: 0.8rem;
      }

      .brand {
        padding: 0.2rem 0.4rem 0.8rem;
      }

      .nav-heading, .sidebar-bottom {
        display: none;
      }

      .sidebar nav {
        flex-direction: row;
        overflow-x: auto;
        margin: 0;
        padding-bottom: 0.3rem;
      }

      .sidebar nav a {
        white-space: nowrap;
        padding: 0.6rem 0.7rem;
        font-size: 0.75rem;
      }

      .management-heading {
        display: none;
      }

      .topbar {
        min-height: 58px;
      }

      .page-content {
        padding: 1.1rem 0.85rem;
      }

      .footer {
        padding: 0.8rem;
        flex-wrap: wrap;
      }
    }

    @media (max-width: 400px) {
      .branch-selector {
        display: none;
      }
    }
  `,
})
export class AppShell {}
