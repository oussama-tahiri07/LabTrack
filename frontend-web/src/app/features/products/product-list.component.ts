import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ArticleService } from '../../core/services/article.service';
import { FamilyService } from '../../core/services/family.service';
import { SubFamilyService } from '../../core/services/sub-family.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { AuthService } from '../../core/services/auth.service';
import { Article, ArticleRequest, UnitOfMeasure } from '../../core/models/article.model';
import { Family } from '../../core/models/family.model';
import { SubFamily } from '../../core/models/sub-family.model';
import { CodeScannerModalComponent } from '../../shared/components/code-scanner-modal.component';

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [CommonModule, FormsModule, CodeScannerModalComponent],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Catalogue des Articles Pharmaceutiques</h1>
        <p class="page-subtitle">Articles connectés par sous-famille, codes-barres/QR, références laboratoire, seuils d'alerte et tarification en DH</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-secondary" (click)="showScanner = true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/></svg>
          Scanner Code
        </button>
        @if (authService.isManagerOrAdmin()) {
          <button class="btn btn-primary" (click)="openCreateModal()">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Ajouter un Article
          </button>
        }
      </div>
    </div>

    <!-- Filters Bar -->
    <div class="card filter-bar">
      <div class="filter-group">
        <input
          type="text"
          class="form-control search-input"
          placeholder="Rechercher par code article, désignation ou référence..."
          [(ngModel)]="searchQuery"
          (input)="onFilterChange()"
        />

        <select class="form-control" [(ngModel)]="selectedFamilyId" (change)="onFamilyFilterChange()">
          <option value="">Toutes les familles d'articles</option>
          @for (f of families; track f.id) {
            <option [value]="f.id">{{ f.name }} ({{ f.code }})</option>
          }
        </select>

        <select class="form-control" [(ngModel)]="selectedSubFamilyId" (change)="onFilterChange()">
          <option value="">Toutes les sous-familles</option>
          @for (sf of filteredFilterSubFamilies; track sf.id) {
            <option [value]="sf.id">{{ sf.name }} ({{ sf.code }})</option>
          }
        </select>
      </div>
    </div>

    <!-- Articles Table -->
    <div class="card">
      <div class="table-responsive">
        <table class="table">
          <thead>
            <tr>
              <th>Code Article</th>
              <th>Désignation & Réf</th>
              <th>Sous-Famille / Famille</th>
              <th>Unité</th>
              <th>Stock Physique</th>
              <th>Seuils Min / Max</th>
              <th>Prix Unitaire (DH)</th>
              <th>Statut</th>
              @if (authService.isManagerOrAdmin()) {
                <th>Actions</th>
              }
            </tr>
          </thead>
          <tbody>
            @if (loading) {
              <tr><td colspan="9" class="text-center py-4">Chargement du catalogue...</td></tr>
            } @else if (articles.length === 0) {
              <tr><td colspan="9" class="text-center py-4 text-muted">Aucun article trouvé correspondant aux critères.</td></tr>
            } @else {
              @for (a of articles; track a.id) {
                <tr>
                  <td>
                    <span class="font-mono font-bold">{{ a.articleCode || a.code }}</span>
                  </td>
                  <td>
                    <div class="font-bold">{{ a.name }}</div>
                    @if (a.reference) {
                      <div class="text-xs text-muted">Réf: <strong>{{ a.reference }}</strong></div>
                    }
                  </td>
                  <td>
                    <div class="font-bold text-sm">{{ a.subFamilyName || '—' }}</div>
                    <div class="text-xs text-muted">{{ a.familyName || '—' }}</div>
                  </td>
                  <td>{{ a.unitOfMeasure }}</td>
                  <td>
                    <span class="badge" [ngClass]="a.isLowStock ? 'badge-danger' : (a.isOverStock ? 'badge-warning' : 'badge-success')">
                      {{ a.currentStock | number:'1.0-3' }} {{ a.unitOfMeasure }}
                    </span>
                  </td>
                  <td>
                    <div class="stock-limits">
                      <span class="limit-tag min" title="Seuil Min de Sécurité">Min: {{ a.minStock }}</span>
                      <span class="limit-tag max" title="Seuil Max de Réassort">Max: {{ a.maxStock }}</span>
                    </div>
                  </td>
                  <td>
                    <strong class="text-primary">{{ a.unitPrice ? (a.unitPrice | number:'1.2-2') : '0.00' }} DH</strong>
                  </td>
                  <td>
                    <span class="badge" [ngClass]="a.active ? 'badge-success' : 'badge-danger'">
                      {{ a.active ? 'ACTIF' : 'INACTIF' }}
                    </span>
                  </td>
                  @if (authService.isManagerOrAdmin()) {
                    <td>
                      <div class="action-buttons">
                        <button class="btn-icon btn-icon-edit" (click)="openEditModal(a)" title="Modifier l'article" aria-label="Modifier">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                          </svg>
                        </button>
                        @if (authService.isAdmin() && a.active) {
                          <button class="btn-icon btn-icon-delete" (click)="deleteArticle(a)" title="Désactiver l'article" aria-label="Désactiver">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                              <polyline points="3 6 5 6 21 6"/>
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                              <line x1="10" y1="11" x2="10" y2="17"/>
                              <line x1="14" y1="11" x2="14" y2="17"/>
                            </svg>
                          </button>
                        } @else if (authService.isAdmin() && !a.active) {
                          <button class="btn-icon btn-icon-reactivate" (click)="reactivateArticle(a)" title="Réactiver l'article" aria-label="Réactiver">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                              <polyline points="23 4 23 10 17 10"/>
                              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
                            </svg>
                          </button>
                        }
                      </div>
                    </td>
                  }
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Article Create / Edit Modal -->
    @if (showModal) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">{{ modalTitle }}</h2>
            <button class="close-btn" (click)="closeModal()">&times;</button>
          </div>

          <form (ngSubmit)="saveArticle()">
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Code Article (Code-barres / QR Code) *</label>
                <div class="input-with-scan">
                  <input
                    type="text"
                    class="form-control"
                    [(ngModel)]="currentRequest.articleCode"
                    name="articleCode"
                    placeholder="Ex: 6111242000018"
                    required
                  />
                  <button type="button" class="btn btn-secondary" (click)="showScannerForForm = true">
                    Scanner
                  </button>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Référence (Fournisseur / Laboratoire)</label>
                <input
                  type="text"
                  class="form-control"
                  [(ngModel)]="currentRequest.reference"
                  name="reference"
                  placeholder="Ex: REF-AMX-500G"
                />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Désignation de l'Article *</label>
              <input type="text" class="form-control" [(ngModel)]="currentRequest.name" name="name" placeholder="Ex: Amoxicilline 500mg Gélules" required />
            </div>

            <!-- Cascading Dropdowns: Famille -> Sous-Famille -->
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Famille Parente</label>
                <select class="form-control" [(ngModel)]="modalFamilyId" name="modalFamilyId" (change)="onModalFamilyChange()">
                  <option value="">Sélectionner une famille</option>
                  @for (f of families; track f.id) {
                    <option [value]="f.id">{{ f.name }} ({{ f.code }})</option>
                  }
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">Sous-Famille de Rattachement *</label>
                <select class="form-control" [(ngModel)]="currentRequest.subFamilyId" name="subFamilyId" required>
                  <option value="" disabled>Sélectionner une sous-famille</option>
                  @for (sf of modalSubFamilies; track sf.id) {
                    <option [value]="sf.id">{{ sf.name }} ({{ sf.code }})</option>
                  }
                </select>
                @if (modalSubFamilies.length === 0 && modalFamilyId) {
                  <div class="text-xs text-danger mt-1">Aucune sous-famille dans cette famille. Veuillez en créer une dans "Familles & Sous-Familles".</div>
                }
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Unité de Mesure *</label>
                <select class="form-control" [(ngModel)]="currentRequest.unitOfMeasure" name="unitOfMeasure" required>
                  @for (unit of units; track unit) {
                    <option [value]="unit">{{ unit }}</option>
                  }
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">Prix Unitaire (DH)</label>
                <div class="price-input-wrapper">
                  <input type="number" step="0.01" class="form-control" [(ngModel)]="currentRequest.unitPrice" name="unitPrice" placeholder="0.00" />
                  <span class="currency-tag">DH</span>
                </div>
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Seuil Min (Alerte Sécurité)</label>
                <input type="number" step="0.001" class="form-control" [(ngModel)]="currentRequest.minStock" name="minStock" min="0" required />
              </div>

              <div class="form-group">
                <label class="form-label">Seuil Max (Plafond Réassort)</label>
                <input type="number" step="0.001" class="form-control" [(ngModel)]="currentRequest.maxStock" name="maxStock" min="0" />
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Nature du Produit *</label>
                <select class="form-control" [(ngModel)]="currentRequest.perishable" name="perishable">
                  <option [ngValue]="true">Périssable (Médicament, Réactif chimique avec DLUO)</option>
                  <option [ngValue]="false">Non-Périssable (Verrerie, Plastique, Aiguilles, Emballage)</option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">Stratégie de Sortie par Défaut *</label>
                <select class="form-control" [(ngModel)]="currentRequest.defaultPickingStrategy" name="defaultPickingStrategy">
                  <option value="FEFO">FEFO (Premier Périmé, Premier Sorti - Médicaments)</option>
                  <option value="FIFO">FIFO (Premier Entré, Premier Sorti - Matériel)</option>
                  <option value="SINGLE_BATCH">Mono-Lot (Anti-Morcellement / Lot Unique)</option>
                  <option value="CLEAN_SWEEP">Vidange d'Entames (Épuisement des Reliquats)</option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Description / Spécifications</label>
              <textarea class="form-control" rows="2" [(ngModel)]="currentRequest.description" name="description"></textarea>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="closeModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="saving || !currentRequest.subFamilyId">
                {{ submitButtonText }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Barcode / QR Scanner Modals -->
    @if (showScanner) {
      <app-code-scanner-modal
        (codeScanned)="onFilterScanned($event)"
        (closed)="showScanner = false"
      ></app-code-scanner-modal>
    }

    @if (showScannerForForm) {
      <app-code-scanner-modal
        (codeScanned)="onFormCodeScanned($event)"
        (closed)="showScannerForForm = false"
      ></app-code-scanner-modal>
    }
  `,
  styles: [`
    .header-actions {
      display: flex;
      gap: 10px;
    }
    .filter-bar {
      margin-bottom: 20px;
      padding: 16px 20px;
    }
    .filter-group {
      display: flex;
      gap: 16px;
      flex-wrap: wrap;
    }
    .search-input {
      flex: 1;
      min-width: 250px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    .grid-3 {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 14px;
    }
    .action-buttons {
      display: flex;
      gap: 6px;
    }
    .btn-icon-reactivate {
      color: #15803d;
      background: #dcfce7;
      border: 1px solid #86efac;
    }
    .btn-icon-reactivate:hover {
      background: #bbf7d0;
    }
    .input-with-scan {
      display: flex;
      gap: 8px;
    }
    .price-input-wrapper {
      position: relative;
      display: flex;
      align-items: center;
    }
    .currency-tag {
      position: absolute;
      right: 12px;
      font-weight: 700;
      font-size: 0.8125rem;
      color: var(--text-muted);
    }
    .stock-limits {
      display: flex;
      gap: 6px;
      font-size: 0.75rem;
    }
    .limit-tag {
      padding: 2px 6px;
      border-radius: 4px;
      font-weight: 600;
    }
    .limit-tag.min {
      background: #fef3c7;
      color: #92400e;
    }
    .limit-tag.max {
      background: #e0f2fe;
      color: #0369a1;
    }
    .text-primary { color: var(--primary); }
    .font-mono { font-family: monospace; }
    .font-bold { font-weight: 600; }
    .text-xs { font-size: 0.75rem; }
    .text-sm { font-size: 0.8125rem; }
    .text-danger { color: #ef4444; }
    .mt-1 { margin-top: 4px; }
    .text-muted { color: var(--text-muted); }
    .text-center { text-align: center; }
    .py-4 { padding-top: 16px; padding-bottom: 16px; }

    @media (max-width: 768px) {
      .grid-2 {
        grid-template-columns: 1fr;
        gap: 12px;
      }
      .grid-3 {
        grid-template-columns: 1fr;
        gap: 12px;
      }
      .action-buttons {
        flex-direction: column;
        gap: 4px;
      }
      .filter-group {
        flex-direction: column;
        gap: 10px;
      }
      .search-input {
        width: 100%;
        min-width: 0;
      }
    }
  `]
})
export class ProductListComponent implements OnInit {
  articles: Article[] = [];
  families: Family[] = [];
  allSubFamilies: SubFamily[] = [];
  filteredFilterSubFamilies: SubFamily[] = [];

  loading = false;
  saving = false;

  searchQuery = '';
  selectedFamilyId = '';
  selectedSubFamilyId = '';

  units: UnitOfMeasure[] = [
    'BOX', 'BOTTLE', 'VIAL', 'AMPOULE', 'TABLET', 'CAPSULE', 'LITER', 'MILLILITER', 'KILOGRAM', 'GRAM', 'KIT'
  ];

  showModal = false;
  isEdit = false;
  editingId: string | null = null;

  modalFamilyId = '';
  modalSubFamilies: SubFamily[] = [];

  get modalTitle(): string {
    return this.isEdit ? "Modifier l'Article" : "Enregistrer un Nouvel Article Pharmaceutique";
  }

  get submitButtonText(): string {
    if (this.saving) return "Enregistrement...";
    return this.isEdit ? "Mettre à jour" : "Créer l'Article";
  }

  showScanner = false;
  showScannerForForm = false;

  currentRequest: ArticleRequest = this.getEmptyRequest();

  constructor(
    private articleService: ArticleService,
    private familyService: FamilyService,
    private subFamilyService: SubFamilyService,
    private toastService: ToastService,
    private confirmDialogService: ConfirmDialogService,
    public authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadFilters();
    this.loadArticles();
  }

  loadFilters(): void {
    this.familyService.getAll(true).subscribe({
      next: (res) => {
        if (res.success) {
          this.families = res.data;
        }
      }
    });

    this.subFamilyService.getAll(undefined, true).subscribe({
      next: (res) => {
        if (res.success) {
          this.allSubFamilies = res.data;
          this.updateFilteredFilterSubFamilies();
        }
      }
    });
  }

  updateFilteredFilterSubFamilies(): void {
    if (this.selectedFamilyId) {
      this.filteredFilterSubFamilies = this.allSubFamilies.filter(
        (sf) => sf.familyId === this.selectedFamilyId
      );
    } else {
      this.filteredFilterSubFamilies = [...this.allSubFamilies];
    }
  }

  onFamilyFilterChange(): void {
    this.selectedSubFamilyId = '';
    this.updateFilteredFilterSubFamilies();
    this.loadArticles();
  }

  loadArticles(): void {
    this.loading = true;
    this.articleService.getAll(
      this.selectedFamilyId || undefined,
      this.selectedSubFamilyId || undefined,
      undefined,
      this.searchQuery || undefined
    ).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success) this.articles = res.data;
      },
      error: () => { this.loading = false; }
    });
  }

  onFilterChange(): void {
    this.loadArticles();
  }

  onFilterScanned(scannedCode: string): void {
    this.showScanner = false;
    this.searchQuery = scannedCode;
    this.loadArticles();
  }

  onFormCodeScanned(scannedCode: string): void {
    this.showScannerForForm = false;
    this.currentRequest.articleCode = scannedCode;
  }

  onModalFamilyChange(): void {
    if (this.modalFamilyId) {
      this.modalSubFamilies = this.allSubFamilies.filter(
        (sf) => sf.familyId === this.modalFamilyId
      );
      this.currentRequest.familyId = this.modalFamilyId;
      if (this.modalSubFamilies.length > 0) {
        this.currentRequest.subFamilyId = this.modalSubFamilies[0].id;
      } else {
        this.currentRequest.subFamilyId = '';
      }
    } else {
      this.modalSubFamilies = [...this.allSubFamilies];
      this.currentRequest.familyId = undefined;
      this.currentRequest.subFamilyId = '';
    }
  }

  openCreateModal(): void {
    this.isEdit = false;
    this.editingId = null;
    this.currentRequest = this.getEmptyRequest();
    if (this.families.length > 0) {
      this.modalFamilyId = this.families[0].id;
      this.onModalFamilyChange();
    } else {
      this.modalFamilyId = '';
      this.modalSubFamilies = [...this.allSubFamilies];
    }
    this.showModal = true;
  }

  openEditModal(a: Article): void {
    this.isEdit = true;
    this.editingId = a.id;
    this.modalFamilyId = a.familyId || '';
    if (this.modalFamilyId) {
      this.modalSubFamilies = this.allSubFamilies.filter(
        (sf) => sf.familyId === this.modalFamilyId
      );
    } else {
      this.modalSubFamilies = [...this.allSubFamilies];
    }

    this.currentRequest = {
      articleCode: a.articleCode || a.code || '',
      name: a.name,
      reference: a.reference,
      familyId: a.familyId,
      subFamilyId: a.subFamilyId || '',
      unitOfMeasure: a.unitOfMeasure,
      minStock: a.minStock,
      maxStock: a.maxStock,
      unitPrice: a.unitPrice,
      description: a.description,
      active: a.active,
      perishable: a.perishable ?? true,
      defaultPickingStrategy: a.defaultPickingStrategy || 'FEFO'
    };
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
  }

  saveArticle(): void {
    if (!this.currentRequest.subFamilyId) {
      this.toastService.warning("Veuillez sélectionner une sous-famille pour l'article.");
      return;
    }

    this.saving = true;
    if (this.isEdit && this.editingId) {
      this.articleService.update(this.editingId, this.currentRequest).subscribe({
        next: (res) => {
          this.saving = false;
          if (res.success) {
            this.toastService.success(`L'article "${this.currentRequest.name}" a été mis à jour avec succès.`);
            this.closeModal();
            this.loadArticles();
          }
        },
        error: (err) => {
          this.saving = false;
          this.toastService.error(err.error?.message || 'Erreur lors de la mise à jour de l\'article.');
        }
      });
    } else {
      this.articleService.create(this.currentRequest).subscribe({
        next: (res) => {
          this.saving = false;
          if (res.success) {
            this.toastService.success(`L'article "${this.currentRequest.name}" a été créé avec succès.`);
            this.closeModal();
            this.loadArticles();
          }
        },
        error: (err) => {
          this.saving = false;
          this.toastService.error(err.error?.message || 'Erreur lors de la création de l\'article.');
        }
      });
    }
  }

  deleteArticle(a: Article): void {
    this.confirmDialogService.confirm({
      title: "Désactiver l'Article",
      message: "Êtes-vous sûr de vouloir désactiver cet article du catalogue pharmaceutique ?",
      itemDetails: {
        name: a.name,
        code: `Code: ${a.articleCode || a.code || 'N/A'}`,
        subtitle: `Famille: ${a.familyName || 'N/A'}`
      },
      consequence: "Cet article n'apparaîtra plus dans les formulaires de nouvelles réceptions ou commandes tant qu'il restera inactif.",
      type: 'warning',
      confirmText: "Désactiver l'article",
      cancelText: 'Annuler'
    }).then((confirmed) => {
      if (confirmed) {
        this.articleService.delete(a.id).subscribe({
          next: () => {
            this.toastService.success(`L'article "${a.name}" a été désactivé.`);
            this.loadArticles();
          },
          error: (err) => {
            this.toastService.error(err.error?.message || 'Erreur lors de la désactivation de l\'article.');
          }
        });
      }
    });
  }

  reactivateArticle(a: Article): void {
    this.confirmDialogService.confirm({
      title: "Réactiver l'Article",
      message: "Voulez-vous réactiver cet article dans le catalogue pharmaceutique ?",
      itemDetails: {
        name: a.name,
        code: `Code: ${a.articleCode || a.code || 'N/A'}`,
        subtitle: `Famille: ${a.familyName || 'N/A'}`
      },
      consequence: "Cet article redeviendra disponible dans les formulaires de réceptions, sorties de stock et commandes.",
      type: 'info',
      confirmText: "Réactiver l'article",
      cancelText: 'Annuler'
    }).then((confirmed) => {
      if (confirmed) {
        const payload: ArticleRequest = {
          articleCode: a.articleCode || a.code || '',
          name: a.name,
          reference: a.reference,
          familyId: a.familyId,
          subFamilyId: a.subFamilyId,
          unitOfMeasure: a.unitOfMeasure,
          unitPrice: a.unitPrice,
          minStock: a.minStock,
          maxStock: a.maxStock,
          description: a.description,
          active: true,
          perishable: a.perishable ?? true,
          defaultPickingStrategy: a.defaultPickingStrategy || 'FEFO'
        };
        this.articleService.update(a.id, payload).subscribe({
          next: () => {
            this.toastService.success(`L'article "${a.name}" a été réactivé.`);
            this.loadArticles();
          },
          error: (err) => {
            this.toastService.error(err.error?.message || 'Erreur lors de la réactivation de l\'article.');
          }
        });
      }
    });
  }

  private getEmptyRequest(): ArticleRequest {
    return {
      articleCode: '',
      name: '',
      reference: '',
      familyId: '',
      subFamilyId: '',
      unitOfMeasure: 'BOX',
      minStock: 10,
      maxStock: 100,
      unitPrice: 0,
      description: '',
      active: true,
      perishable: true,
      defaultPickingStrategy: 'FEFO'
    };
  }
}
