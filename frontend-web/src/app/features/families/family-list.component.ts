import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FamilyService } from '../../core/services/family.service';
import { SubFamilyService } from '../../core/services/sub-family.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { Family, FamilyRequest } from '../../core/models/family.model';
import { SubFamily, SubFamilyRequest } from '../../core/models/sub-family.model';

@Component({
  selector: 'app-family-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Familles & Sous-Familles d'Articles</h1>
        <p class="page-subtitle">Classification hiérarchique : chaque article pharmaceutique est directement connecté à sa sous-famille</p>
      </div>
      @if (authService.isManagerOrAdmin()) {
        <button class="btn btn-primary" (click)="openCreateModal()">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Nouvelle Famille
        </button>
      }
    </div>

    <div class="card">
      <div class="table-responsive">
        <table class="table">
          <thead>
            <tr>
              <th style="width: 40px;"></th>
              <th>Code Famille</th>
              <th>Désignation</th>
              <th>Description</th>
              <th>Sous-Familles</th>
              <th>Statut</th>
              @if (authService.isManagerOrAdmin()) {
                <th >Actions</th>
              }
            </tr>
          </thead>
          <tbody>
            @if (loading) {
              <tr><td colspan="7" class="text-center py-4">Chargement des familles...</td></tr>
            } @else if (families.length === 0) {
              <tr><td colspan="7" class="text-center py-4 text-muted">Aucune famille enregistrée pour le moment.</td></tr>
            } @else {
              @for (f of families; track f.id) {
                <tr [class.row-expanded]="isExpanded(f.id)">
                  <td>
                    <button
                      type="button"
                      class="btn-icon-toggle"
                      (click)="toggleExpand(f.id)"
                      [title]="isExpanded(f.id) ? 'Réduire les sous-familles' : 'Voir les sous-familles'"
                    >
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" [class.rotated]="isExpanded(f.id)">
                        <polyline points="9 18 15 12 9 6"></polyline>
                      </svg>
                    </button>
                  </td>
                  <td><span class="font-mono font-bold">{{ f.code }}</span></td>
                  <td class="font-bold">{{ f.name }}</td>
                  <td class="text-muted">{{ f.description || '—' }}</td>
                  <td>
                    <button type="button" class="badge badge-purple btn-sub-badge" (click)="toggleExpand(f.id)">
                      {{ getSubFamiliesFor(f.id).length }} sous-famille(s) {{ isExpanded(f.id) ? '▲' : '▼' }}
                    </button>
                  </td>
                  <td>
                    <span class="badge" [ngClass]="f.active ? 'badge-success' : 'badge-danger'">
                      {{ f.active ? 'ACTIF' : 'INACTIF' }}
                    </span>
                  </td>
                  @if (authService.isManagerOrAdmin()) {
                    <td>
                      <div class="action-buttons">
                        <button class="btn-icon btn-icon-edit" (click)="openEditModal(f)" title="Modifier la famille" aria-label="Modifier">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                          </svg>
                        </button>
                        @if (authService.isSuperAdmin()) {
                          <button class="btn-icon btn-icon-delete" (click)="deleteFamily(f)" title="Supprimer définitivement la famille (Super Admin)" aria-label="Supprimer">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                              <polyline points="3 6 5 6 21 6"/>
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                              <line x1="10" y1="11" x2="10" y2="17"/>
                              <line x1="14" y1="11" x2="14" y2="17"/>
                            </svg>
                          </button>
                        }
                      </div>
                    </td>
                  }
                </tr>

                <!-- Expanded Sub-Families Section -->
                @if (isExpanded(f.id)) {
                  <tr class="subfamilies-row">
                    <td colspan="7" class="subfamilies-cell">
                      <div class="subfamilies-container">
                        <div class="subfamilies-header">
                          <div class="subfamilies-title">
                            <span class="subfamilies-icon">↳</span>
                            <strong>Sous-familles de « {{ f.name }} »</strong>
                            <span class="text-muted text-xs">({{ getSubFamiliesFor(f.id).length }} sous-famille(s))</span>
                          </div>
                          @if (authService.isManagerOrAdmin()) {
                            <button class="btn btn-primary btn-sm" (click)="openCreateSubFamilyModal(f)">
                              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                              Ajouter une sous-famille
                            </button>
                          }
                        </div>

                        @if (loadingSubFamilies[f.id]) {
                          <div class="p-3 text-muted">Chargement des sous-familles...</div>
                        } @else if (getSubFamiliesFor(f.id).length === 0) {
                          <div class="empty-subfamilies">
                            <p>Aucune sous-famille définie pour cette famille.</p>
                            @if (authService.isManagerOrAdmin()) {
                              <button class="btn btn-secondary btn-sm" (click)="openCreateSubFamilyModal(f)">
                                Créer la 1ère sous-famille
                              </button>
                            }
                          </div>
                        } @else {
                          <table class="table sub-table">
                            <thead>
                              <tr>
                                <th>Code Sous-Famille</th>
                                <th>Désignation</th>
                                <th>Description</th>
                                <th>Articles Connectés</th>
                                <th>Statut</th>
                                @if (authService.isManagerOrAdmin()) {
                                  <th>Actions</th>
                                }
                              </tr>
                            </thead>
                            <tbody>
                              @for (sf of getSubFamiliesFor(f.id); track sf.id) {
                                <tr>
                                  <td><span class="font-mono font-bold">{{ sf.code }}</span></td>
                                  <td class="font-bold">{{ sf.name }}</td>
                                  <td class="text-muted text-sm">{{ sf.description || '—' }}</td>
                                  <td>
                                    <span class="badge badge-info">
                                      {{ sf.articleCount || 0 }} article(s)
                                    </span>
                                  </td>
                                  <td>
                                    <span class="badge" [ngClass]="sf.active ? 'badge-success' : 'badge-danger'">
                                      {{ sf.active ? 'ACTIF' : 'INACTIF' }}
                                    </span>
                                  </td>
                                  @if (authService.isManagerOrAdmin()) {
                                    <td>
                                      <div class="action-buttons">
                                        <button class="btn-icon btn-icon-edit" (click)="openEditSubFamilyModal(sf)" title="Modifier la sous-famille" aria-label="Modifier">
                                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                                          </svg>
                                        </button>
                                        @if (authService.isSuperAdmin()) {
                                          <button class="btn-icon btn-icon-delete" (click)="deleteSubFamily(sf)" title="Supprimer définitivement la sous-famille (Super Admin)" aria-label="Supprimer">
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                              <polyline points="3 6 5 6 21 6"/>
                                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                                              <line x1="10" y1="11" x2="10" y2="17"/>
                                              <line x1="14" y1="11" x2="14" y2="17"/>
                                            </svg>
                                          </button>
                                        }
                                      </div>
                                    </td>
                                  }
                                </tr>
                              }
                            </tbody>
                          </table>
                        }
                      </div>
                    </td>
                  </tr>
                }
              }
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Family Modal -->
    @if (showModal) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">{{ modalTitle }}</h2>
            <button class="close-btn" (click)="closeModal()">&times;</button>
          </div>

          <form (ngSubmit)="saveFamily()">
            <div class="form-group">
              <label class="form-label">Désignation de la Famille *</label>
              <input
                type="text"
                class="form-control"
                [(ngModel)]="currentRequest.name"
                name="name"
                (input)="onFamilyNameInput()"
                placeholder="ex: Antibiotiques"
                required
              />
            </div>

            <div class="form-group">
              <label class="form-label">Code Famille * (5 premiers caractères en majuscules)</label>
              <input
                type="text"
                class="form-control"
                [(ngModel)]="currentRequest.code"
                name="code"
                (input)="codeManuallyEdited = true"
                placeholder="ex: ANTIB"
                required
              />
            </div>

            <div class="form-group">
              <label class="form-label">Description</label>
              <textarea class="form-control" rows="3" [(ngModel)]="currentRequest.description" name="description"></textarea>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="closeModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="saving">
                {{ saving ? 'Enregistrement...' : (isEdit ? 'Mettre à jour' : 'Créer') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Sub-Family Modal -->
    @if (showSubFamilyModal) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">{{ subFamilyModalTitle }}</h2>
            <button class="close-btn" (click)="closeSubFamilyModal()">&times;</button>
          </div>

          <form (ngSubmit)="saveSubFamily()">
            <div class="form-group">
              <label class="form-label">Famille Parente *</label>
              <select class="form-control" [(ngModel)]="currentSubFamilyRequest.familyId" name="familyId" required>
                @for (f of families; track f.id) {
                  <option [value]="f.id">{{ f.name }} ({{ f.code }})</option>
                }
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Désignation de la Sous-Famille *</label>
              <input
                type="text"
                class="form-control"
                [(ngModel)]="currentSubFamilyRequest.name"
                name="name"
                (input)="onSubFamilyNameInput()"
                placeholder="ex: Pénicillines & Dérivés"
                required
              />
            </div>

            <div class="form-group">
              <label class="form-label">Code Sous-Famille * (5 premiers caractères en majuscules)</label>
              <input
                type="text"
                class="form-control"
                [(ngModel)]="currentSubFamilyRequest.code"
                name="code"
                (input)="subFamilyCodeManuallyEdited = true"
                placeholder="ex: PENIC"
                required
              />
            </div>

            <div class="form-group">
              <label class="form-label">Description</label>
              <textarea class="form-control" rows="3" [(ngModel)]="currentSubFamilyRequest.description" name="description" placeholder="Précisions thérapeutiques ou techniques..."></textarea>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="closeSubFamilyModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="savingSubFamily">
                {{ savingSubFamily ? 'Enregistrement...' : (isSubFamilyEdit ? 'Mettre à jour' : 'Créer la sous-famille') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: [`
    .action-buttons {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .font-mono { font-family: monospace; }
    .font-bold { font-weight: 600; }
    .text-muted { color: var(--text-muted); }
    .text-sm { font-size: 0.8125rem; }
    .text-xs { font-size: 0.75rem; }
    .text-center { text-align: center; }
    .py-4 { padding-top: 16px; padding-bottom: 16px; }
    .p-3 { padding: 12px; }

    .btn-icon-toggle {
      background: none;
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 4px;
      color: var(--text-muted);
      border-radius: 4px;
      transition: all 0.2s ease;
    }
    .btn-icon-toggle:hover {
      background: var(--bg-hover, #f1f5f9);
      color: var(--primary);
    }
    .btn-icon-toggle svg {
      transition: transform 0.2s ease;
    }
    .btn-icon-toggle svg.rotated {
      transform: rotate(90deg);
    }

    .btn-sub-badge {
      border: none;
      cursor: pointer;
      font-size: 0.75rem;
      padding: 4px 8px;
      border-radius: 6px;
      transition: opacity 0.2s;
    }
    .btn-sub-badge:hover {
      opacity: 0.85;
    }

    .row-expanded {
      background: #f8fafc;
    }

    .subfamilies-row {
      background: #f8fafc;
    }

    .subfamilies-cell {
      padding: 0 16px 16px 40px !important;
      border-top: none !important;
    }

    .subfamilies-container {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-left: 3px solid var(--primary, #0ea5e9);
      border-radius: 8px;
      padding: 14px 18px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.04);
    }

    .subfamilies-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      padding-bottom: 8px;
      border-bottom: 1px solid #edf2f7;
    }

    .subfamilies-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.9375rem;
      color: #1e293b;
    }

    .subfamilies-icon {
      font-size: 1.1rem;
      font-weight: bold;
      color: var(--primary, #0ea5e9);
    }

    .sub-table {
      margin-bottom: 0;
      font-size: 0.875rem;
      background: #fff;
    }
    .sub-table thead th {
      background: #f1f5f9;
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #475569;
      padding: 8px 12px;
    }
    .sub-table tbody td {
      padding: 8px 12px;
      vertical-align: middle;
    }

    .badge-info {
      background: #e0f2fe;
      color: #0369a1;
      font-weight: 600;
    }

    .empty-subfamilies {
      padding: 16px;
      text-align: center;
      color: var(--text-muted);
      font-size: 0.875rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }
  `]
})
export class FamilyListComponent implements OnInit {
  families: Family[] = [];
  subFamiliesMap: { [familyId: string]: SubFamily[] } = {};
  expandedFamilies: { [familyId: string]: boolean } = {};
  loadingSubFamilies: { [familyId: string]: boolean } = {};

  loading = false;
  saving = false;
  showModal = false;
  isEdit = false;
  editingId: string | null = null;

  // Sub-Family Modal State
  showSubFamilyModal = false;
  isSubFamilyEdit = false;
  editingSubFamilyId: string | null = null;
  savingSubFamily = false;
  currentSubFamilyRequest: SubFamilyRequest = {
    code: '',
    name: '',
    description: '',
    familyId: '',
    active: true
  };

  get modalTitle(): string {
    return this.isEdit ? "Modifier la Famille" : "Créer une Famille d'Articles";
  }

  get subFamilyModalTitle(): string {
    return this.isSubFamilyEdit ? "Modifier la Sous-Famille" : "Ajouter une Nouvelle Sous-Famille";
  }

  currentRequest: FamilyRequest = { code: '', name: '', description: '', active: true };

  constructor(
    private familyService: FamilyService,
    private subFamilyService: SubFamilyService,
    private toastService: ToastService,
    private confirmDialogService: ConfirmDialogService,
    public authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadFamilies();
  }

  loadFamilies(): void {
    this.loading = true;
    this.familyService.getAll().subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success) {
          this.families = res.data;
          // Load all sub-families
          this.loadAllSubFamilies();
        }
      },
      error: () => { this.loading = false; }
    });
  }

  loadAllSubFamilies(): void {
    this.subFamilyService.getAll().subscribe({
      next: (res) => {
        if (res.success) {
          const map: { [familyId: string]: SubFamily[] } = {};
          for (const sf of res.data) {
            if (!map[sf.familyId]) {
              map[sf.familyId] = [];
            }
            map[sf.familyId].push(sf);
          }
          this.subFamiliesMap = map;
        }
      }
    });
  }

  getSubFamiliesFor(familyId: string): SubFamily[] {
    return this.subFamiliesMap[familyId] || [];
  }

  isExpanded(familyId: string): boolean {
    return !!this.expandedFamilies[familyId];
  }

  toggleExpand(familyId: string): void {
    this.expandedFamilies[familyId] = !this.expandedFamilies[familyId];
  }

  codeManuallyEdited = false;
  subFamilyCodeManuallyEdited = false;

  generateCodeFromName(name: string): string {
    if (!name) return '';
    const normalized = name
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const first5 = normalized.slice(0, 5);
    return first5.toUpperCase().replace(/\s+/g, '-');
  }

  onFamilyNameInput(): void {
    if (!this.isEdit && !this.codeManuallyEdited) {
      this.currentRequest.code = this.generateCodeFromName(this.currentRequest.name);
    }
  }

  onSubFamilyNameInput(): void {
    if (!this.isSubFamilyEdit && !this.subFamilyCodeManuallyEdited) {
      this.currentSubFamilyRequest.code = this.generateCodeFromName(this.currentSubFamilyRequest.name);
    }
  }

  openCreateModal(): void {
    this.isEdit = false;
    this.codeManuallyEdited = false;
    this.editingId = null;
    this.currentRequest = { code: '', name: '', description: '', active: true };
    this.showModal = true;
  }

  openEditModal(f: Family): void {
    this.isEdit = true;
    this.editingId = f.id;
    this.currentRequest = { code: f.code, name: f.name, description: f.description, active: f.active };
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
  }

  saveFamily(): void {
    this.saving = true;
    if (this.isEdit && this.editingId) {
      this.familyService.update(this.editingId, this.currentRequest).subscribe({
        next: (res) => {
          this.saving = false;
          if (res.success) {
            this.toastService.success(`La famille "${this.currentRequest.name}" a été mise à jour avec succès.`);
            this.closeModal();
            this.loadFamilies();
          }
        },
        error: (err) => {
          this.saving = false;
          this.toastService.error(err.error?.message || 'Erreur lors de la mise à jour de la famille.');
        }
      });
    } else {
      this.familyService.create(this.currentRequest).subscribe({
        next: (res) => {
          this.saving = false;
          if (res.success) {
            this.toastService.success(`La famille "${this.currentRequest.name}" a été créée avec succès.`);
            this.closeModal();
            this.loadFamilies();
          }
        },
        error: (err) => {
          this.saving = false;
          this.toastService.error(err.error?.message || 'Erreur lors de la création de la famille.');
        }
      });
    }
  }

  deleteFamily(f: Family): void {
    if (!this.authService.isSuperAdmin()) {
      this.toastService.warning('Seul le Super Administrateur a le droit de supprimer des familles.');
      return;
    }
    this.confirmDialogService.confirm({
      title: 'Supprimer la Famille Thérapeutique',
      message: 'Êtes-vous certain de vouloir supprimer cette famille du catalogue ?',
      itemDetails: {
        name: f.name,
        code: `Code: ${f.code}`,
        subtitle: f.description || 'Famille pharmaceutique'
      },
      consequence: 'Attention : Toutes les sous-familles vides rattachées à cette famille seront également supprimées.',
      type: 'danger',
      confirmText: 'Supprimer la famille',
      cancelText: 'Annuler'
    }).then((confirmed) => {
      if (confirmed) {
        this.familyService.delete(f.id).subscribe({
          next: () => {
            this.toastService.success(`La famille "${f.name}" a été supprimée.`);
            this.loadFamilies();
          },
          error: (err) => {
            this.toastService.error(err.error?.message || 'Erreur lors de la suppression de la famille.');
            this.loadFamilies();
          }
        });
      }
    });
  }

  // --- Sub-Family Management Methods ---

  openCreateSubFamilyModal(family: Family): void {
    this.isSubFamilyEdit = false;
    this.subFamilyCodeManuallyEdited = false;
    this.editingSubFamilyId = null;
    this.currentSubFamilyRequest = {
      code: '',
      name: '',
      description: '',
      familyId: family.id,
      active: true
    };
    this.showSubFamilyModal = true;
  }

  openEditSubFamilyModal(sf: SubFamily): void {
    this.isSubFamilyEdit = true;
    this.editingSubFamilyId = sf.id;
    this.currentSubFamilyRequest = {
      code: sf.code,
      name: sf.name,
      description: sf.description || '',
      familyId: sf.familyId,
      active: sf.active
    };
    this.showSubFamilyModal = true;
  }

  closeSubFamilyModal(): void {
    this.showSubFamilyModal = false;
  }

  saveSubFamily(): void {
    if (!this.currentSubFamilyRequest.code || !this.currentSubFamilyRequest.name || !this.currentSubFamilyRequest.familyId) {
      this.toastService.warning('Veuillez remplir tous les champs obligatoires.');
      return;
    }

    this.savingSubFamily = true;
    if (this.isSubFamilyEdit && this.editingSubFamilyId) {
      this.subFamilyService.update(this.editingSubFamilyId, this.currentSubFamilyRequest).subscribe({
        next: (res) => {
          this.savingSubFamily = false;
          if (res.success) {
            this.toastService.success(`La sous-famille "${this.currentSubFamilyRequest.name}" a été mise à jour avec succès.`);
            this.closeSubFamilyModal();
            this.loadAllSubFamilies();
          }
        },
        error: (err) => {
          this.savingSubFamily = false;
          this.toastService.error(err.error?.message || 'Erreur lors de la mise à jour de la sous-famille.');
        }
      });
    } else {
      this.subFamilyService.create(this.currentSubFamilyRequest).subscribe({
        next: (res) => {
          this.savingSubFamily = false;
          if (res.success) {
            this.toastService.success(`La sous-famille "${this.currentSubFamilyRequest.name}" a été créée avec succès.`);
            // Expand the parent family so the user immediately sees the new sub-family
            this.expandedFamilies[this.currentSubFamilyRequest.familyId] = true;
            this.closeSubFamilyModal();
            this.loadAllSubFamilies();
          }
        },
        error: (err) => {
          this.savingSubFamily = false;
          this.toastService.error(err.error?.message || 'Erreur lors de la création de la sous-famille.');
        }
      });
    }
  }

  deleteSubFamily(sf: SubFamily): void {
    if (!this.authService.isSuperAdmin()) {
      this.toastService.warning('Seul le Super Administrateur a le droit de supprimer des sous-familles.');
      return;
    }
    this.confirmDialogService.confirm({
      title: 'Supprimer la Sous-Famille',
      message: 'Êtes-vous certain de vouloir supprimer cette sous-famille ?',
      itemDetails: {
        name: sf.name,
        code: `Code: ${sf.code}`,
        subtitle: sf.description || 'Sous-famille'
      },
      consequence: 'Cette action est irréversible. La sous-famille sera retirée de l’arborescence des articles.',
      type: 'danger',
      confirmText: 'Supprimer la sous-famille',
      cancelText: 'Annuler'
    }).then((confirmed) => {
      if (confirmed) {
        this.subFamilyService.delete(sf.id).subscribe({
          next: () => {
            this.toastService.success(`La sous-famille "${sf.name}" a été supprimée.`);
            this.loadAllSubFamilies();
          },
          error: (err) => {
            this.toastService.error(err.error?.message || 'Erreur lors de la suppression de la sous-famille.');
            this.loadAllSubFamilies();
          }
        });
      }
    });
  }
}
