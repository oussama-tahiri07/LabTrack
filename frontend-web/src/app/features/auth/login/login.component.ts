import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-wrapper">
      <div class="login-card">
        <div class="login-header">
          <div class="brand-badge">
            <svg viewBox="0 0 24 24" width="32" height="32" stroke="currentColor" stroke-width="2.2" fill="none">
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
            </svg>
          </div>
          <h1>Portail LabTrack</h1>
          <p>Gestion des Stocks & Lots de Laboratoire Pharmaceutique</p>
        </div>

        @if (errorMessage) {
          <div class="alert alert-danger">{{ errorMessage }}</div>
        }

        <form (ngSubmit)="onSubmit()">
          <div class="form-group">
            <label class="form-label" for="username">Identifiant ou Email</label>
            <input
              id="username"
              type="text"
              class="form-control"
              [(ngModel)]="username"
              name="username"
              placeholder="Ex: superadmin, admin1 ou adjoint1"
              required
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="password">Mot de passe</label>
            <input
              id="password"
              type="password"
              class="form-control"
              [(ngModel)]="password"
              name="password"
              placeholder="••••••••"
              required
            />
          </div>

          <button type="submit" class="btn btn-primary btn-block" [disabled]="loading">
            {{ loading ? 'Authentification...' : 'Se connecter' }}
          </button>
        </form>

        <div class="demo-accounts">
          <div class="demo-title">Connexion Rapide Démo (3 Types d'Utilisateurs)</div>
          <div class="demo-buttons">
            <button type="button" class="btn btn-secondary btn-sm" (click)="fillDemo('superadmin', 'SuperAdmin@123456')">
              Super Admin
            </button>
            <button type="button" class="btn btn-secondary btn-sm" (click)="fillDemo('admin1', 'Admin@123456')">
              Admin (1/3)
            </button>
            <button type="button" class="btn btn-secondary btn-sm" (click)="fillDemo('adjoint1', 'Adjoint@123456')">
              Adjoint
            </button>
          </div>
          <div class="demo-hint">
            Admins: <code>admin1</code>, <code>admin2</code>, <code>admin3</code> &bull; Adjoints: <code>adjoint1</code>, <code>adjoint2</code>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .login-wrapper {
      height: 100vh;
      height: 100dvh;
      overflow-y: auto;
      display: flex;
      align-items: center;
      justify-content: center;
      background: radial-gradient(circle at top, #0f766e, #042f2e 70%);
      padding: 24px;
    }
    .login-card {
      background: #ffffff;
      border-radius: var(--radius-lg);
      padding: 40px;
      width: 100%;
      max-width: 440px;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 8px 10px -6px rgba(0, 0, 0, 0.3);
    }
    .login-header {
      text-align: center;
      margin-bottom: 28px;
    }
    .brand-badge {
      display: inline-flex;
      background-color: var(--primary-light);
      color: var(--primary);
      padding: 12px;
      border-radius: 16px;
      margin-bottom: 12px;
    }
    .login-header h1 {
      font-size: 1.5rem;
      font-weight: 700;
      color: #0f172a;
    }
    .login-header p {
      font-size: 0.875rem;
      color: #64748b;
      margin-top: 4px;
    }
    .btn-block {
      width: 100%;
      justify-content: center;
      padding: 12px;
      margin-top: 10px;
      font-size: 0.9375rem;
    }
    .demo-accounts {
      margin-top: 28px;
      padding-top: 20px;
      border-top: 1px dashed var(--border-color);
      text-align: center;
    }
    .demo-title {
      font-size: 0.75rem;
      font-weight: 600;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 10px;
    }
    .demo-buttons {
      display: flex;
      gap: 8px;
      justify-content: center;
    }
    .demo-hint {
      margin-top: 10px;
      font-size: 0.75rem;
      color: #64748b;
    }
    .demo-hint code {
      font-weight: 600;
      color: #0f766e;
    }
    @media (max-width: 480px) {
      .login-wrapper {
        padding: 16px;
      }
      .login-card {
        padding: 24px 18px;
      }
      .login-header h1 {
        font-size: 1.25rem;
      }
      .demo-buttons {
        flex-direction: column;
        gap: 6px;
      }
      .demo-buttons .btn {
        width: 100%;
      }
    }
  `]
})
export class LoginComponent {
  username = 'superadmin';
  password = 'SuperAdmin@123456';
  loading = false;
  errorMessage = '';

  constructor(private authService: AuthService, private router: Router) {
    if (this.authService.isAuthenticated()) {
      this.router.navigate(['/dashboard']);
    }
  }

  fillDemo(u: string, p: string): void {
    this.username = u;
    this.password = p;
    this.errorMessage = '';
  }

  onSubmit(): void {
    this.loading = true;
    this.errorMessage = '';

    this.authService.login({ usernameOrEmail: this.username, password: this.password }).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success) {
          this.router.navigate(['/dashboard']);
        } else {
          this.errorMessage = res.message || 'Échec de connexion';
        }
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.error?.message || 'Identifiants invalides ou serveur indisponible';
      }
    });
  }
}

