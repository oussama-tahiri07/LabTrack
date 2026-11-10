import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UserService } from '../../core/services/user.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { CreateUserRequest, Role, UpdateUserRequest, UserResponse } from '../../core/models/auth.model';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Administration des Utilisateurs & Shifts</h1>
        <p class="page-subtitle">Comptes collaborateurs, permissions, état d'activité en direct et plages horaires</p>
      </div>
      <div class="header-actions">
        @if (canCreateUsers()) {
          <button class="btn btn-primary btn-sm" (click)="openCreateModal()">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Créer un Utilisateur
          </button>
        }
        <button class="btn btn-secondary btn-sm" (click)="loadUsers()" [disabled]="loading">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
          Actualiser
        </button>
      </div>
    </div>

    <!-- Alert / Notice for Admin role restrictions -->
    @if (!authService.isSuperAdmin()) {
      <div class="admin-notice-banner">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#0284c7" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
        <span>
          En tant qu'<strong>Administrateur</strong>, vous pouvez modifier et activer/désactiver les <strong>Adjoints</strong>. La gestion des Administrateurs, la création et la suppression de comptes sont réservées au <strong>Super Administrateur</strong>.
        </span>
      </div>
    }

    <div class="card">
      <div class="table-responsive">
        <table class="table">
          <thead>
            <tr>
              <th>Identifiant</th>
              <th>Nom & Email</th>
              <th>Activité</th>
              <th>Rôle</th>
              <th>Horaires (Shift)</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @if (loading) {
              <tr><td colspan="7" class="text-center py-4">Chargement des utilisateurs du système...</td></tr>
            } @else if (users.length === 0) {
              <tr><td colspan="7" class="text-center py-4 text-muted">Aucun collaborateur trouvé.</td></tr>
            } @else {
              @for (u of users; track u.id) {
                <tr>
                  <td><span class="font-mono font-bold">{{ u.username }}</span></td>
                  <td>
                    <div class="font-bold">{{ u.fullName }}</div>
                    <div class="text-xs text-muted">{{ u.email }}</div>
                  </td>
                  <td>
                    @if (u.online) {
                      <div class="status-indicator online">
                        <span class="status-dot online"></span>
                        <span class="status-text font-bold text-success">En ligne</span>
                      </div>
                    } @else {
                      <div class="status-indicator offline">
                        <span class="status-dot offline"></span>
                        <span class="status-text text-muted">Hors ligne</span>
                      </div>
                      <div class="text-xs text-muted">
                        {{ u.lastActiveAt ? (u.lastActiveAt | date:'dd/MM HH:mm') : 'Jamais' }}
                      </div>
                    }
                  </td>
                  <td>
                    <span class="badge" [ngClass]="getRoleBadge(u.role)">{{ formatRole(u.role) }}</span>
                  </td>
                  <td>
                    <div class="shift-info">
                      <span class="font-mono font-bold">{{ (u.workStartTime || '08:00').substring(0, 5) }} - {{ (u.workEndTime || '18:00').substring(0, 5) }}</span>
                      <div>
                        @if (u.withinWorkingHours) {
                          <span class="badge badge-success shift-badge">En shift</span>
                        } @else {
                          <span class="badge badge-warning shift-badge">Hors shift</span>
                        }
                        @if (u.enforceWorkingHours) {
                          <span class="badge badge-danger shift-badge" title="Horaires strictement obligatoires">Strict</span>
                        }
                      </div>
                    </div>
                  </td>
                  <td>
                    <span class="badge" [ngClass]="u.active ? 'badge-success' : 'badge-danger'">
                      {{ u.active ? 'ACTIF' : 'DÉSACTIVÉ' }}
                    </span>
                  </td>
                  <td>
                    <div class="action-buttons">
                      <!-- Edit Button (Pencil Icon) -->
                      @if (canEditUser(u)) {
                        <button class="btn-icon btn-icon-edit" (click)="openEditModal(u)" title="Modifier l'utilisateur" aria-label="Modifier">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                          </svg>
                        </button>
                      } @else {
                        <button class="btn-icon btn-icon-edit disabled" disabled title="Vous ne pouvez pas modifier un utilisateur ayant le même rôle que vous" aria-label="Modifier désactivé">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                          </svg>
                        </button>
                      }

                      <!-- Delete Button (Trash Icon - Super Admin strictly) -->
                      @if (canDeleteUser()) {
                        <button
                          class="btn-icon btn-icon-delete"
                          (click)="deleteUser(u)"
                          title="Supprimer définitivement l'utilisateur (Super Admin)"
                          aria-label="Supprimer"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            <line x1="10" y1="11" x2="10" y2="17"/>
                            <line x1="14" y1="11" x2="14" y2="17"/>
                          </svg>
                        </button>
                      }

                      <!-- Activate / Deactivate Button -->
                      @if (canDeactivateUser(u)) {
                        <button
                          class="btn btn-sm"
                          [ngClass]="u.active ? 'btn-danger' : 'btn-primary'"
                          (click)="toggleStatus(u)"
                          [title]="u.active ? 'Désactiver le compte' : 'Activer le compte'"
                        >
                          {{ u.active ? 'Désactiver' : 'Activer' }}
                        </button>
                      } @else {
                        <button class="btn btn-sm btn-secondary btn-disabled" disabled title="Vous ne pouvez pas désactiver un utilisateur ayant le même rôle que vous">
                          {{ u.active ? 'Désactiver' : 'Activer' }}
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal 1 : Créer un Nouvel Utilisateur (Super Admin Uniquement) -->
    @if (showCreateModal) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">Créer un Nouvel Utilisateur</h2>
            <button class="close-btn" (click)="closeCreateModal()">&times;</button>
          </div>

          <form (ngSubmit)="saveNewUser()">
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Identifiant (Username) *</label>
                <input type="text" class="form-control" [(ngModel)]="createRequest.username" name="createUsername" required placeholder="Ex: adjoint.stock" />
              </div>

              <div class="form-group">
                <label class="form-label">Mot de Passe Provisoire *</label>
                <input type="password" class="form-control" [(ngModel)]="createRequest.password" name="createPassword" required placeholder="Min. 6 caractères" minlength="6" />
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Prénom *</label>
                <input type="text" class="form-control" [(ngModel)]="createRequest.firstName" name="createFirstName" required placeholder="Ex: Karim" />
              </div>

              <div class="form-group">
                <label class="form-label">Nom *</label>
                <input type="text" class="form-control" [(ngModel)]="createRequest.lastName" name="createLastName" required placeholder="Ex: Alami" />
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Adresse Email *</label>
                <input type="email" class="form-control" [(ngModel)]="createRequest.email" name="createEmail" required placeholder="collaborateur@labtrack.ma" />
              </div>

              <div class="form-group">
                <label class="form-label">Rôle Attribué *</label>
                <select class="form-control" [(ngModel)]="createRequest.role" name="createRole" required>
                  <option value="ROLE_ADMIN">Admin (Pharmacien Responsable / Manager)</option>
                  <option value="ROLE_ADJOINT">Adjoint (Opérations & Flux de Stock)</option>
                </select>
              </div>
            </div>

            <!-- Configuration des Horaires (Shift) -->
            <div class="working-hours-card">
              <h4 class="working-hours-title">Plage Horaire et Horaires de Travail</h4>
              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label">Heure de début</label>
                  <input type="time" class="form-control" [(ngModel)]="createRequest.workStartTime" name="createWorkStartTime" />
                </div>
                <div class="form-group">
                  <label class="form-label">Heure de fin</label>
                  <input type="time" class="form-control" [(ngModel)]="createRequest.workEndTime" name="createWorkEndTime" />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Jours de travail autorisés</label>
                <input type="text" class="form-control font-mono" [(ngModel)]="createRequest.workDays" name="createWorkDays" placeholder="MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY" />
              </div>

              <div class="form-checkbox">
                <label>
                  <input type="checkbox" [(ngModel)]="createRequest.enforceWorkingHours" name="createEnforceWorkingHours" />
                  <strong>Horaires stricts :</strong> Restreindre les flux en dehors des horaires prévus.
                </label>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="closeCreateModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="saving">
                {{ saving ? 'Création en cours...' : 'Créer le Compte' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal 2 : Modifier un Utilisateur Existant -->
    @if (showModal && selectedUser) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">Modifier l'Utilisateur : {{ selectedUser.username }}</h2>
            <button class="close-btn" (click)="closeModal()">&times;</button>
          </div>

          <form (ngSubmit)="saveUser()">
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Prénom *</label>
                <input type="text" class="form-control" [(ngModel)]="currentRequest.firstName" name="firstName" required />
              </div>

              <div class="form-group">
                <label class="form-label">Nom *</label>
                <input type="text" class="form-control" [(ngModel)]="currentRequest.lastName" name="lastName" required />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Adresse Email *</label>
              <input type="email" class="form-control" [(ngModel)]="currentRequest.email" name="email" required />
            </div>

            <div class="form-group">
              <label class="form-label">Rôle Système *</label>
              @if (authService.isSuperAdmin()) {
                <select class="form-control" [(ngModel)]="currentRequest.role" name="role" required>
                  <option value="ROLE_ADMIN">Admin (Pharmacien Responsable / Manager)</option>
                  <option value="ROLE_ADJOINT">Adjoint (Opérations & Flux de Stock)</option>
                </select>
              } @else {
                <!-- L'admin n'a pas le droit de changer le rôle ou de promouvoir en Admin -->
                <input type="text" class="form-control" value="Adjoint (Opérations & Flux de Stock)" disabled />
                <span class="text-xs text-muted">Seul le Super Administrateur peut modifier le rôle d'un collaborateur.</span>
              }
            </div>

            <!-- Working Hours Shift Configuration -->
            <div class="working-hours-card">
              <h4 class="working-hours-title">Configuration des Horaires de Travail (Shift)</h4>
              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label">Heure de début</label>
                  <input type="time" class="form-control" [(ngModel)]="currentRequest.workStartTime" name="workStartTime" />
                </div>
                <div class="form-group">
                  <label class="form-label">Heure de fin</label>
                  <input type="time" class="form-control" [(ngModel)]="currentRequest.workEndTime" name="workEndTime" />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Jours de travail autorisés</label>
                <input type="text" class="form-control font-mono" [(ngModel)]="currentRequest.workDays" name="workDays" placeholder="MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY" />
              </div>

              <div class="form-checkbox">
                <label>
                  <input type="checkbox" [(ngModel)]="currentRequest.enforceWorkingHours" name="enforceWorkingHours" />
                  <strong>Horaires stricts :</strong> Signaler / restreindre les opérations en dehors de ces heures.
                </label>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="closeModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="saving">
                {{ saving ? 'Enregistrement...' : 'Mettre à jour' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: [`
    .header-actions {
      display: flex;
      gap: 10px;
    }
    .admin-notice-banner {
      display: flex;
      align-items: center;
      gap: 10px;
      background: #e0f2fe;
      border: 1px solid #bae6fd;
      color: #0369a1;
      border-radius: 8px;
      padding: 10px 14px;
      font-size: 0.8125rem;
      margin-bottom: 16px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    .action-buttons {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .btn-disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .font-mono { font-family: monospace; }
    .font-bold { font-weight: 600; }
    .text-center { text-align: center; }
    .py-4 { padding-top: 16px; padding-bottom: 16px; }
    .status-indicator {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .status-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      display: inline-block;
    }
    .status-dot.online {
      background-color: #22c55e;
      box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.2);
    }
    .status-dot.offline {
      background-color: #94a3b8;
    }
    .text-success { color: #16a34a; }
    .text-muted { color: var(--text-muted); }
    .text-xs { font-size: 0.75rem; }
    .shift-info {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .shift-badge {
      font-size: 0.6875rem;
      padding: 1px 6px;
      margin-right: 4px;
    }
    .working-hours-card {
      background: #f8fafc;
      border: 1px solid var(--border-color);
      border-radius: 6px;
      padding: 14px;
      margin-top: 16px;
      margin-bottom: 16px;
    }
    .working-hours-title {
      font-size: 0.8125rem;
      font-weight: 700;
      color: #334155;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 12px;
    }
    .form-checkbox {
      margin-top: 10px;
      font-size: 0.8125rem;
      color: #475569;
    }
  `]
})
export class UserListComponent implements OnInit, OnDestroy {
  users: UserResponse[] = [];
  loading = false;
  saving = false;
  private pollInterval: any;

  showModal = false;
  selectedUser: UserResponse | null = null;
  currentRequest: UpdateUserRequest = { firstName: '', lastName: '', email: '', role: 'ROLE_ADJOINT' };

  showCreateModal = false;
  createRequest: CreateUserRequest = this.getEmptyCreateRequest();

  constructor(
    private userService: UserService,
    private toastService: ToastService,
    private confirmDialogService: ConfirmDialogService,
    public authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadUsers();
    // Refresh user list periodically to track live online/offline state
    this.pollInterval = setInterval(() => {
      this.userService.getAll().subscribe({
        next: (res) => {
          if (res.success) this.users = res.data.filter(u => u.role !== 'ROLE_SUPER_ADMIN');
        }
      });
    }, 15000);
  }

  ngOnDestroy(): void {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
    }
  }

  loadUsers(): void {
    this.loading = true;
    this.userService.getAll().subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success) this.users = res.data.filter(u => u.role !== 'ROLE_SUPER_ADMIN');
      },
      error: () => { this.loading = false; }
    });
  }

  // --- Permissions Checks ---

  canCreateUsers(): boolean {
    return this.authService.isSuperAdmin();
  }

  canDeleteUser(): boolean {
    return this.authService.isSuperAdmin();
  }

  canEditUser(u: UserResponse): boolean {
    if (this.authService.isSuperAdmin()) return true;
    // Un Admin ne peut pas modifier un autre Admin (même rôle que lui) ni le Super Admin
    if (this.authService.isAdmin()) {
      return u.role !== 'ROLE_ADMIN' && u.role !== 'ROLE_SUPER_ADMIN' && u.role !== 'ROLE_MANAGER';
    }
    return false;
  }

  canDeactivateUser(u: UserResponse): boolean {
    if (this.authService.isSuperAdmin()) return true;
    // Un Admin ne peut désactiver que les Adjoints
    if (this.authService.isAdmin()) {
      return u.role !== 'ROLE_ADMIN' && u.role !== 'ROLE_SUPER_ADMIN' && u.role !== 'ROLE_MANAGER';
    }
    return false;
  }

  formatRole(role: string): string {
    switch (role) {
      case 'ROLE_SUPER_ADMIN': return 'Super Admin';
      case 'ROLE_ADMIN': return 'Admin';
      case 'ROLE_ADJOINT': return 'Adjoint';
      case 'ROLE_MANAGER': return 'Admin';
      case 'ROLE_EMPLOYEE': return 'Adjoint';
      default: return role.replace('ROLE_', '');
    }
  }

  getRoleBadge(role: Role): string {
    switch (role) {
      case 'ROLE_SUPER_ADMIN': return 'badge-danger';
      case 'ROLE_ADMIN': return 'badge-info';
      case 'ROLE_ADJOINT': return 'badge-purple';
      case 'ROLE_MANAGER': return 'badge-info';
      default: return 'badge-purple';
    }
  }

  // --- Modal Create Handlers ---

  openCreateModal(): void {
    this.createRequest = this.getEmptyCreateRequest();
    this.showCreateModal = true;
  }

  closeCreateModal(): void {
    this.showCreateModal = false;
  }

  saveNewUser(): void {
    this.saving = true;
    this.userService.create(this.createRequest).subscribe({
      next: (res) => {
        this.saving = false;
        if (res.success) {
          this.toastService.success(`L'utilisateur "${res.data.fullName || res.data.username}" a été créé avec succès.`);
          this.closeCreateModal();
          this.loadUsers();
        }
      },
      error: (err) => {
        this.saving = false;
        this.toastService.error(err.error?.message || 'Erreur lors de la création de l\'utilisateur.');
      }
    });
  }

  // --- Modal Edit Handlers ---

  openEditModal(u: UserResponse): void {
    if (!this.canEditUser(u)) {
      this.toastService.warning("En tant qu'Administrateur, vous n'avez pas l'autorisation de modifier un autre Administrateur.");
      return;
    }

    this.selectedUser = u;
    this.currentRequest = {
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      role: u.role,
      active: u.active,
      workStartTime: u.workStartTime ? u.workStartTime.substring(0, 5) : '08:00',
      workEndTime: u.workEndTime ? u.workEndTime.substring(0, 5) : '18:00',
      workDays: u.workDays || 'MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY',
      enforceWorkingHours: !!u.enforceWorkingHours
    };
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
  }

  saveUser(): void {
    if (!this.selectedUser) return;
    this.saving = true;
    this.userService.update(this.selectedUser.id, this.currentRequest).subscribe({
      next: (res) => {
        this.saving = false;
        if (res.success) {
          this.toastService.success(`L'utilisateur "${res.data.fullName || res.data.username}" a été mis à jour avec succès.`);
          this.closeModal();
          this.loadUsers();
        }
      },
      error: (err) => {
        this.saving = false;
        this.toastService.error(err.error?.message || 'Erreur lors de la modification de l\'utilisateur.');
      }
    });
  }

  toggleStatus(u: UserResponse): void {
    if (!this.canDeactivateUser(u)) {
      this.toastService.warning("En tant qu'Administrateur, vous n'avez pas l'autorisation de désactiver un autre Administrateur.");
      return;
    }

    const nextStatus = !u.active;
    const actionText = nextStatus ? 'Activer' : 'Désactiver';
    this.confirmDialogService.confirm({
      title: `${actionText} le Compte Utilisateur`,
      message: `Êtes-vous sûr de vouloir ${actionText.toLowerCase()} le compte de cet utilisateur ?`,
      itemDetails: {
        name: u.fullName,
        code: `@${u.username}`,
        subtitle: `Rôle: ${u.role} · Email: ${u.email}`
      },
      consequence: nextStatus 
        ? "L'utilisateur pourra à nouveau se connecter et accéder à ses fonctionnalités autorisées."
        : "L'utilisateur sera immédiatement déconnecté et ne pourra plus accéder à la plateforme.",
      type: nextStatus ? 'info' : 'warning',
      confirmText: `${actionText} le compte`,
      cancelText: 'Annuler'
    }).then((confirmed) => {
      if (confirmed) {
        this.userService.toggleStatus(u.id, nextStatus).subscribe({
          next: () => {
            this.toastService.success(nextStatus ? `Le compte de ${u.fullName} a été activé.` : `Le compte de ${u.fullName} a été désactivé.`);
            this.loadUsers();
          },
          error: (err) => {
            this.toastService.error(err.error?.message || 'Erreur lors du changement de statut.');
          }
        });
      }
    });
  }

  deleteUser(u: UserResponse): void {
    if (!this.canDeleteUser()) {
      this.toastService.warning("Seul le Super Administrateur a le droit de supprimer des utilisateurs.");
      return;
    }

    this.confirmDialogService.confirm({
      title: "Suppression Définitive de l'Utilisateur",
      message: "Attention : cette action est irréversible. Êtes-vous certain de vouloir supprimer définitivement ce compte ?",
      itemDetails: {
        name: u.fullName,
        code: `@${u.username}`,
        subtitle: `Email: ${u.email} · Rôle: ${u.role}`
      },
      consequence: "Ce compte utilisateur et son historique d'actions ne pourront plus être restaurés.",
      type: 'danger',
      confirmText: "Supprimer définitivement",
      cancelText: "Annuler"
    }).then((confirmed) => {
      if (confirmed) {
        this.userService.delete(u.id).subscribe({
          next: () => {
            this.toastService.success(`Le compte de ${u.fullName} (${u.username}) a été supprimé.`);
            this.loadUsers();
          },
          error: (err) => {
            this.toastService.error(err.error?.message || 'Erreur lors de la suppression de l\'utilisateur.');
            this.loadUsers();
          }
        });
      }
    });
  }

  private getEmptyCreateRequest(): CreateUserRequest {
    return {
      username: '',
      email: '',
      password: '',
      firstName: '',
      lastName: '',
      role: 'ROLE_ADJOINT',
      workStartTime: '08:00',
      workEndTime: '18:00',
      workDays: 'MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY',
      enforceWorkingHours: false
    };
  }
}
