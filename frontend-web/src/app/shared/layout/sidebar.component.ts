import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { SidebarService } from '../../core/services/sidebar.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <!-- Backdrop overlay on mobile / tablet when sidebar is open -->
    @if (sidebarService.isOpen()) {
      <div class="sidebar-backdrop" (click)="sidebarService.close()"></div>
    }

    <aside class="sidebar" [class.is-open]="sidebarService.isOpen()">
      <div class="sidebar-brand">
        <div class="brand-info">
          <div class="brand-icon">
            <!--<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.2" fill="none">
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
            </svg>-->
            <img src="logo.png" alt="Logo" width="40" height="40">
          </div>
          <div>
            <div class="brand-name">Lab-Inv</div>
            <div class="brand-sub">QOVIA</div>
          </div>
        </div>

        <!-- Mobile close button -->
        <button class="mobile-close-btn" (click)="sidebarService.close()" aria-label="Fermer le menu">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <nav class="sidebar-nav">
        <div class="nav-section-title">VUE D'ENSEMBLE</div>
        <a routerLink="/dashboard" routerLinkActive="active" class="nav-item" (click)="onNavClick()">
          <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/></svg>
          Tableau de bord
        </a>

        <div class="nav-section-title">INVENTAIRE & CATALOGUE</div>
        <a routerLink="/products" routerLinkActive="active" class="nav-item" (click)="onNavClick()">
          <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>
          Catalogue Articles
        </a>
        <a routerLink="/families" routerLinkActive="active" class="nav-item" (click)="onNavClick()">
          <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/></svg>
          Familles d'articles
        </a>
        <a routerLink="/warehouses" routerLinkActive="active" class="nav-item" (click)="onNavClick()">
          <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          Entrepôts & Rangées
        </a>
        <a routerLink="/batches" routerLinkActive="active" class="nav-item" (click)="onNavClick()">
          <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16.5 9.4 7.55 4.24a1.79 1.79 0 0 0-2.5 1.45V18.3a1.78 1.78 0 0 0 2.5 1.46L16.5 14.6a1.78 1.78 0 0 0 0-3.2z"/><path d="m21 12-4-2.5v5Z"/></svg>
          Lots & Péremptions
        </a>

        <div class="nav-section-title">MOUVEMENTS DE STOCK</div>
        <a routerLink="/movements/entries" routerLinkActive="active" class="nav-item" (click)="onNavClick()">
          <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12"/><path d="m8 11 4 4 4-4"/><path d="M8 21h8"/></svg>
          Réceptions (Entrées BL)
        </a>
        <a routerLink="/movements/exits" routerLinkActive="active" class="nav-item" (click)="onNavClick()">
          <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 15V3"/><path d="m8 7 4-4 4 4"/><path d="M8 21h8"/></svg>
          Sorties de stock
        </a>
        <a routerLink="/movements/history" routerLinkActive="active" class="nav-item" (click)="onNavClick()">
          <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          Historique des flux
        </a>
        @if (authService.isManagerOrAdmin()) {
          <a routerLink="/inventory/audit" routerLinkActive="active" class="nav-item" (click)="onNavClick()">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
            Audit & Réconciliation
          </a>
        }

        <div class="nav-section-title">CONTRÔLE & GOUVERNANCE</div>
        <a routerLink="/approvals" routerLinkActive="active" class="nav-item" (click)="onNavClick()">
          <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
          Validations & Approbations
        </a>

        <div class="nav-section-title">PARTENAIRES & SYSTÈME</div>
        <a routerLink="/suppliers" routerLinkActive="active" class="nav-item" (click)="onNavClick()">
          <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          Fournisseurs
        </a>
        @if (authService.isAdmin()) {
          <a routerLink="/users" routerLinkActive="active" class="nav-item" (click)="onNavClick()">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>
            Utilisateurs & Shifts
          </a>
        }
      </nav>
    </aside>
  `,
  styles: [`
    :host {
      display: block;
      width: 260px;
      height: 100%;
      flex-shrink: 0;
      background-color: var(--sidebar-bg);
    }

    .sidebar-backdrop {
      position: fixed;
      inset: 0;
      background-color: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(3px);
      z-index: 1150;
      animation: fadeIn 0.2s ease-out;
    }
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    .sidebar {
      width: 260px;
      background-color: var(--sidebar-bg);
      color: var(--sidebar-text);
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      border-right: 1px solid rgba(255, 255, 255, 0.08);
      height: 100%;
      overflow: hidden;
    }

    .sidebar-brand {
      padding: 20px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .brand-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .mobile-close-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      background: none;
      border: none;
      color: #94a3b8;
      cursor: pointer;
      padding: 6px;
      border-radius: 6px;
      transition: color 0.15s ease;
    }
    .mobile-close-btn:hover {
      color: #ffffff;
      background-color: rgba(255, 255, 255, 0.08);
    }

    .brand-icon {
      background-color: var(--primary);
      color: #ffffff;
      width: 38px;
      height: 38px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      box-shadow: 0 2px 8px rgba(13, 148, 136, 0.35);
    }
    .brand-name {
      font-size: 1.125rem;
      font-weight: 700;
      color: #ffffff;
      line-height: 1.2;
    }
    .brand-sub {
      font-size: 0.75rem;
      color: #94a3b8;
    }
    .sidebar-nav {
      padding: 16px 12px;
      overflow-y: auto;
      overflow-x: hidden;
      flex: 1;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: thin;
      scrollbar-color: rgba(255, 255, 255, 0.2) transparent;
    }
    .sidebar-nav::-webkit-scrollbar {
      width: 4px;
    }
    .sidebar-nav::-webkit-scrollbar-track {
      background: transparent;
    }
    .sidebar-nav::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.15);
      border-radius: 4px;
    }
    .sidebar-nav::-webkit-scrollbar-thumb:hover {
      background: rgba(255, 255, 255, 0.3);
    }
    .nav-section-title {
      font-size: 0.6875rem;
      font-weight: 700;
      color: #475569;
      letter-spacing: 0.08em;
      padding: 12px 12px 6px 12px;
      margin-top: 8px;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--sidebar-text);
      border-radius: 8px;
      margin-bottom: 4px;
      transition: all 0.15s ease;
    }
    .nav-item:hover {
      background-color: var(--sidebar-hover);
      color: #ffffff;
    }
    .nav-item.active {
      background-color: var(--sidebar-active);
      color: var(--sidebar-text-active);
      font-weight: 600;
      box-shadow: 0 2px 6px rgba(13, 148, 136, 0.3);
    }
    .nav-icon {
      width: 18px;
      height: 18px;
      flex-shrink: 0;
    }

    /* Responsive Drawer behavior for Tablets and Phones */
    @media (max-width: 1024px) {
      :host {
        display: block;
        width: 0;
      }
      .sidebar {
        position: fixed;
        top: 0;
        left: 0;
        bottom: 0;
        height: 100vh;
        height: 100dvh;
        z-index: 1200;
        transform: translateX(-100%);
        box-shadow: none;
      }
      .sidebar.is-open {
        transform: translateX(0);
        box-shadow: 4px 0 28px rgba(0, 0, 0, 0.4);
      }
      .mobile-close-btn {
        display: flex;
        align-items: center;
        justify-content: center;
      }
    }
  `]
})
export class SidebarComponent {
  constructor(
    public authService: AuthService,
    public sidebarService: SidebarService
  ) {}

  onNavClick(): void {
    // Automatically close drawer when user clicks a link on mobile or tablet
    if (window.innerWidth <= 1024) {
      this.sidebarService.close();
    }
  }
}
