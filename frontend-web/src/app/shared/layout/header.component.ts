import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { UserService } from '../../core/services/user.service';
import { ApprovalService } from '../../core/services/approval.service';
import { SidebarService } from '../../core/services/sidebar.service';
import { ToastService } from '../../core/services/toast.service';
import { ChangePasswordRequest, UpdateProfileRequest } from '../../core/models/auth.model';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  template: `
    <header class="header">
      <div class="header-left">
        <!-- Menu Toggle Button (Desktop & Mobile) -->
        <button class="hamburger-btn" (click)="sidebarService.toggle()" title="Afficher / Masquer le menu" aria-label="Afficher ou masquer le menu">
          <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.2" fill="none">
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>

        <span class="system-badge">Laboratoire Central Pharmaceutique</span>
        <span class="mobile-brand-title">LabTrack</span>
      </div>

      <div class="header-right">
        @if (authService.isAdmin() && pendingCount > 0) {
          <a routerLink="/approvals" class="approval-bell-btn" title="Demandes en attente de validation">
            <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            <span class="bell-pill">{{ pendingCount }}</span>
          </a>
        }

        @if (user) {
          <!-- User Profile Dropdown Menu Trigger -->
          <div class="user-menu-container" (click)="$event.stopPropagation()">
            <button class="user-profile-btn" (click)="toggleProfileMenu()" [class.active]="isProfileMenuOpen" aria-label="Menu profil">
              <div class="avatar">
                {{ user.fullName.charAt(0) }}
                <span class="avatar-online-dot" title="Actif / En ligne"></span>
              </div>
              <div class="user-details">
                <span class="user-name">{{ user.fullName }}</span>
                <span class="role-badge" [ngClass]="getRoleClass(user.role)">{{ formatRole(user.role) }}</span>
              </div>
              <svg class="chevron-icon" [class.rotated]="isProfileMenuOpen" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="6 9 12 15 18 9"></polyline>
              </svg>
            </button>

            <!-- Profile Dropdown Menu -->
            @if (isProfileMenuOpen) {
              <div class="profile-dropdown-menu">
                <div class="dropdown-header">
                  <div class="dropdown-user-name">{{ user.fullName }}</div>
                  <div class="dropdown-user-sub">&#64;{{ user.username }} &bull; {{ user.email }}</div>
                  <span class="role-badge mt-1" [ngClass]="getRoleClass(user.role)">{{ formatRole(user.role) }}</span>
                </div>

                <div class="dropdown-divider"></div>

                <button class="dropdown-item" (click)="openEditProfileModal()">
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                  </svg>
                  <span>Éditer le Profil</span>
                </button>

                <button class="dropdown-item" (click)="openChangePasswordModal()">
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                  </svg>
                  <span>Modifier le Mot de Passe</span>
                </button>

                <div class="dropdown-divider"></div>

                <button class="dropdown-item text-danger" (click)="onLogout()">
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                    <polyline points="16 17 21 12 16 7"></polyline>
                    <line x1="21" y1="12" x2="9" y2="12"></line>
                  </svg>
                  <span>Déconnexion</span>
                </button>
              </div>
            }
          </div>
        }
      </div>
    </header>

    <!-- ========================================================================= -->
    <!-- MODAL 1 : Éditer le Profil                                               -->
    <!-- ========================================================================= -->
    @if (showEditProfileModal) {
      <div class="modal-backdrop" (click)="closeEditProfileModal()">
        <div class="modal-card" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">Éditer Mon Profil</h2>
              <p class="modal-subtitle">Modifiez vos coordonnées personnelles et professionnelles</p>
            </div>
            <button class="close-btn" (click)="closeEditProfileModal()">&times;</button>
          </div>

          @if (profileErrorMessage) {
            <div class="alert alert-danger">{{ profileErrorMessage }}</div>
          }
          @if (profileSuccessMessage) {
            <div class="alert alert-success">{{ profileSuccessMessage }}</div>
          }

          <form (ngSubmit)="saveProfile()">
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Prénom *</label>
                <input 
                  type="text" 
                  class="form-control" 
                  [(ngModel)]="profileForm.firstName" 
                  name="firstName" 
                  required 
                  placeholder="Ex: Youssef"
                />
              </div>

              <div class="form-group">
                <label class="form-label">Nom *</label>
                <input 
                  type="text" 
                  class="form-control" 
                  [(ngModel)]="profileForm.lastName" 
                  name="lastName" 
                  required 
                  placeholder="Ex: Benali"
                />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Adresse Email *</label>
              <input 
                type="email" 
                class="form-control" 
                [(ngModel)]="profileForm.email" 
                name="email" 
                required 
                placeholder="Ex: youssef.benali@labtrack.ma"
              />
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="closeEditProfileModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="savingProfile">
                {{ savingProfile ? 'Enregistrement...' : 'Enregistrer les Modifications' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- ========================================================================= -->
    <!-- MODAL 2 : Modifier le Mot de Passe                                       -->
    <!-- ========================================================================= -->
    @if (showChangePasswordModal) {
      <div class="modal-backdrop" (click)="closeChangePasswordModal()">
        <div class="modal-card" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">Modifier le Mot de Passe</h2>
              <p class="modal-subtitle">Sécurisez votre compte avec un mot de passe fort (min. 6 caractères)</p>
            </div>
            <button class="close-btn" (click)="closeChangePasswordModal()">&times;</button>
          </div>

          @if (passwordErrorMessage) {
            <div class="alert alert-danger">{{ passwordErrorMessage }}</div>
          }
          @if (passwordSuccessMessage) {
            <div class="alert alert-success">{{ passwordSuccessMessage }}</div>
          }

          <form (ngSubmit)="savePassword()">
            <div class="form-group">
              <label class="form-label">Mot de passe actuel *</label>
              <input 
                type="password" 
                class="form-control" 
                [(ngModel)]="passwordForm.currentPassword" 
                name="currentPassword" 
                required 
                placeholder="••••••••"
              />
            </div>

            <div class="form-group">
              <label class="form-label">Nouveau mot de passe *</label>
              <input 
                type="password" 
                class="form-control" 
                [(ngModel)]="passwordForm.newPassword" 
                name="newPassword" 
                required 
                minlength="6"
                placeholder="Minimum 6 caractères"
              />
            </div>

            <div class="form-group">
              <label class="form-label">Confirmer le nouveau mot de passe *</label>
              <input 
                type="password" 
                class="form-control" 
                [(ngModel)]="confirmPassword" 
                name="confirmPassword" 
                required 
                placeholder="Répétez le nouveau mot de passe"
              />
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="closeChangePasswordModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="savingPassword">
                {{ savingPassword ? 'Modification...' : 'Changer le Mot de Passe' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: [`
    .header {
      height: 64px;
      background-color: #ffffff;
      border-bottom: 1px solid var(--border-color);
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0 24px;
      position: sticky;
      top: 0;
      z-index: 100;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .hamburger-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      background: none;
      border: 1px solid var(--border-color);
      border-radius: 8px;
      color: var(--text-main);
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .hamburger-btn:hover {
      background-color: #f1f5f9;
      color: var(--primary);
    }
    .system-badge {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--primary);
      background-color: var(--primary-light);
      padding: 4px 12px;
      border-radius: 9999px;
    }
    .mobile-brand-title {
      display: none;
      font-size: 1rem;
      font-weight: 700;
      color: var(--text-main);
    }
    .header-right {
      display: flex;
      align-items: center;
      gap: 14px;
    }

    /* Profile Dropdown Container */
    .user-menu-container {
      position: relative;
    }
    .user-profile-btn {
      display: flex;
      align-items: center;
      gap: 10px;
      background: none;
      border: 1px solid transparent;
      padding: 4px 8px;
      border-radius: 10px;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .user-profile-btn:hover,
    .user-profile-btn.active {
      background-color: #f8fafc;
      border-color: var(--border-color);
    }
    .avatar {
      position: relative;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background-color: #0f172a;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 0.875rem;
      flex-shrink: 0;
    }
    .avatar-online-dot {
      position: absolute;
      bottom: -1px;
      right: -1px;
      width: 10px;
      height: 10px;
      background-color: #22c55e;
      border: 2px solid #ffffff;
      border-radius: 50%;
    }
    .user-details {
      display: flex;
      flex-direction: column;
      text-align: left;
    }
    .user-name {
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--text-main);
      line-height: 1.2;
    }
    .chevron-icon {
      color: var(--text-muted);
      transition: transform 0.2s ease;
    }
    .chevron-icon.rotated {
      transform: rotate(180deg);
    }

    /* Profile Dropdown Menu Card */
    .profile-dropdown-menu {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      width: 250px;
      background: #ffffff;
      border: 1px solid var(--border-color);
      border-radius: var(--radius-md);
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
      padding: 8px 0;
      z-index: 1050;
      animation: dropDown 0.18s ease-out;
    }
    @keyframes dropDown {
      from { opacity: 0; transform: translateY(-8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .dropdown-header {
      padding: 10px 16px;
    }
    .dropdown-user-name {
      font-weight: 700;
      font-size: 0.9375rem;
      color: var(--text-main);
    }
    .dropdown-user-sub {
      font-size: 0.75rem;
      color: var(--text-muted);
      margin-top: 2px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .dropdown-divider {
      height: 1px;
      background-color: var(--border-color);
      margin: 6px 0;
    }
    .dropdown-item {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      padding: 9px 16px;
      background: none;
      border: none;
      font-size: 0.8438rem;
      font-weight: 500;
      color: #334155;
      text-align: left;
      cursor: pointer;
      transition: background-color 0.12s ease;
    }
    .dropdown-item:hover {
      background-color: #f1f5f9;
      color: var(--primary);
    }
    .dropdown-item.text-danger:hover {
      background-color: #fef2f2;
      color: #dc2626;
    }

    .role-badge {
      font-size: 0.6875rem;
      font-weight: 600;
      padding: 1px 6px;
      border-radius: 4px;
      width: fit-content;
      text-transform: uppercase;
    }
    .role-super-admin { background-color: #fef3c7; color: #92400e; font-weight: 700; border: 1px solid #fde68a; }
    .role-admin { background-color: #fee2e2; color: #991b1b; }
    .role-manager { background-color: #e0f2fe; color: #075985; }
    .role-adjoint { background-color: #ede9fe; color: #5b21b6; }
    .role-employee { background-color: #f1f5f9; color: #475569; }

    .approval-bell-btn {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 38px;
      height: 38px;
      border-radius: 8px;
      color: #b45309;
      background: #fef3c7;
      text-decoration: none;
      transition: all 0.15s ease;
      flex-shrink: 0;
    }
    .approval-bell-btn:hover {
      background: #fde68a;
    }
    .bell-pill {
      position: absolute;
      top: -4px;
      right: -4px;
      background: #dc2626;
      color: #ffffff;
      font-size: 0.6875rem;
      font-weight: 700;
      border-radius: 999px;
      padding: 1px 5px;
    }

    .modal-subtitle {
      font-size: 0.8125rem;
      color: var(--text-muted);
      margin-top: 4px;
    }
    .mt-1 { margin-top: 4px; }

    /* Tablet and Mobile Responsiveness */
    @media (max-width: 1024px) {
      .header {
        padding: 0 16px;
      }
      .hamburger-btn {
        display: flex;
      }
      .system-badge {
        display: none;
      }
      .mobile-brand-title {
        display: inline-block;
      }
    }

    @media (max-width: 640px) {
      .header {
        padding: 0 12px;
        height: 58px;
      }
      .user-details {
        display: none; /* Compact avatar-only on phone */
      }
      .profile-dropdown-menu {
        right: -8px;
        width: 230px;
      }
    }
  `]
})
export class HeaderComponent implements OnInit {
  pendingCount = 0;
  isProfileMenuOpen = false;

  // Edit Profile Modal
  showEditProfileModal = false;
  savingProfile = false;
  profileErrorMessage = '';
  profileSuccessMessage = '';
  profileForm: UpdateProfileRequest = {
    firstName: '',
    lastName: '',
    email: ''
  };

  // Change Password Modal
  showChangePasswordModal = false;
  savingPassword = false;
  passwordErrorMessage = '';
  passwordSuccessMessage = '';
  passwordForm: ChangePasswordRequest = {
    currentPassword: '',
    newPassword: ''
  };
  confirmPassword = '';

  constructor(
    public authService: AuthService,
    public sidebarService: SidebarService,
    private approvalService: ApprovalService,
    private userService: UserService,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    if (this.authService.isAdmin()) {
      this.approvalService.countPending().subscribe({
        next: (res) => {
          if (res.success) this.pendingCount = res.data.count;
        },
        error: () => {
          this.pendingCount = 0;
        }
      });
    }
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.isProfileMenuOpen = false;
  }

  get user() {
    return this.authService.getUser();
  }

  toggleProfileMenu(): void {
    this.isProfileMenuOpen = !this.isProfileMenuOpen;
  }

  onLogout(): void {
    this.isProfileMenuOpen = false;
    this.authService.logout();
  }

  // --- Profile Edit ---
  openEditProfileModal(): void {
    this.isProfileMenuOpen = false;
    this.profileErrorMessage = '';
    this.profileSuccessMessage = '';
    const u = this.user;
    if (u) {
      // Split fullName into firstName / lastName if not separated
      const parts = (u.fullName || '').split(' ');
      const firstName = parts[0] || '';
      const lastName = parts.slice(1).join(' ') || '';
      this.profileForm = {
        firstName: firstName,
        lastName: lastName,
        email: u.email
      };
    }
    this.showEditProfileModal = true;
  }

  closeEditProfileModal(): void {
    this.showEditProfileModal = false;
    this.profileErrorMessage = '';
    this.profileSuccessMessage = '';
  }

  saveProfile(): void {
    if (!this.profileForm.firstName.trim() || !this.profileForm.lastName.trim() || !this.profileForm.email.trim()) {
      this.profileErrorMessage = 'Veuillez remplir tous les champs obligatoires.';
      return;
    }

    this.savingProfile = true;
    this.profileErrorMessage = '';
    this.profileSuccessMessage = '';

    this.userService.updateProfile(this.profileForm).subscribe({
      next: (res) => {
        this.savingProfile = false;
        if (res.success && res.data) {
          this.authService.updateCurrentUser(res.data);
          this.profileSuccessMessage = 'Votre profil a été mis à jour avec succès !';
          this.toastService.success('Votre profil a été mis à jour avec succès.');
          setTimeout(() => {
            this.closeEditProfileModal();
          }, 1200);
        }
      },
      error: (err) => {
        this.savingProfile = false;
        this.profileErrorMessage = err.error?.message || 'Erreur lors de la mise à jour du profil.';
        this.toastService.error(this.profileErrorMessage);
      }
    });
  }

  // --- Password Change ---
  openChangePasswordModal(): void {
    this.isProfileMenuOpen = false;
    this.passwordErrorMessage = '';
    this.passwordSuccessMessage = '';
    this.passwordForm = {
      currentPassword: '',
      newPassword: ''
    };
    this.confirmPassword = '';
    this.showChangePasswordModal = true;
  }

  closeChangePasswordModal(): void {
    this.showChangePasswordModal = false;
    this.passwordErrorMessage = '';
    this.passwordSuccessMessage = '';
  }

  savePassword(): void {
    if (!this.passwordForm.currentPassword) {
      this.passwordErrorMessage = 'Veuillez saisir votre mot de passe actuel.';
      return;
    }

    if (!this.passwordForm.newPassword || this.passwordForm.newPassword.length < 6) {
      this.passwordErrorMessage = 'Le nouveau mot de passe doit comporter au moins 6 caractères.';
      return;
    }

    if (this.passwordForm.newPassword !== this.confirmPassword) {
      this.passwordErrorMessage = 'Le mot de passe de confirmation ne correspond pas au nouveau mot de passe.';
      return;
    }

    this.savingPassword = true;
    this.passwordErrorMessage = '';
    this.passwordSuccessMessage = '';

    this.userService.changePassword(this.passwordForm).subscribe({
      next: () => {
        this.savingPassword = false;
        this.passwordSuccessMessage = 'Votre mot de passe a été modifié avec succès !';
        this.toastService.success('Votre mot de passe a été modifié avec succès.');
        setTimeout(() => {
          this.closeChangePasswordModal();
        }, 1200);
      },
      error: (err) => {
        this.savingPassword = false;
        this.passwordErrorMessage = err.error?.message || 'Erreur lors de la modification du mot de passe.';
        this.toastService.error(this.passwordErrorMessage);
      }
    });
  }

  formatRole(role: string): string {
    switch (role) {
      case 'ROLE_SUPER_ADMIN': return 'Super Admin';
      case 'ROLE_ADMIN': return 'Admin';
      case 'ROLE_ADJOINT': return 'Adjoint';
      case 'ROLE_MANAGER': return 'Manager';
      case 'ROLE_EMPLOYEE': return 'Adjoint';
      default: return role.replace('ROLE_', '');
    }
  }

  getRoleClass(role: string): string {
    switch (role) {
      case 'ROLE_SUPER_ADMIN': return 'role-super-admin';
      case 'ROLE_ADMIN': return 'role-admin';
      case 'ROLE_ADJOINT': return 'role-adjoint';
      case 'ROLE_MANAGER': return 'role-manager';
      default: return 'role-employee';
    }
  }
}
