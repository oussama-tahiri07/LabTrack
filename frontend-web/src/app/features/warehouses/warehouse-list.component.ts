import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { WarehouseService } from '../../core/services/warehouse.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { Warehouse, WarehouseRequest } from '../../core/models/warehouse.model';
import { CodeScannerModalComponent } from '../../shared/components/code-scanner-modal.component';
import { QrGeneratorModalComponent } from '../../shared/components/qr-generator-modal.component';

@Component({
  selector: 'app-warehouse-list',
  standalone: true,
  imports: [CommonModule, FormsModule, CodeScannerModalComponent, QrGeneratorModalComponent],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Entrepôts & Rangées de Stockage</h1>
        <p class="page-subtitle">Gestion des sites logistiques, zones de température et allées/rangées prédéfinies</p>
      </div>
      @if (authService.isManagerOrAdmin()) {
        <button class="btn btn-primary" (click)="openCreateModal()">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Nouvel Entrepôt
        </button>
      }
    </div>

    <div class="card">
      <div class="table-responsive">
        <table class="table">
          <thead>
            <tr>
              <th>Code Entrepôt</th>
              <th>Nom de l'Entrepôt</th>
              <th>Emplacement</th>
              <th>Rangées Prédéfinies (Allées / Travées)</th>
              <th>Statut</th>
              @if (authService.isManagerOrAdmin()) {
                <th>Actions</th>
              }
            </tr>
          </thead>
          <tbody>
            @if (loading) {
              <tr><td colspan="6" class="text-center py-4">Chargement des entrepôts...</td></tr>
            } @else if (warehouses.length === 0) {
              <tr><td colspan="6" class="text-center py-4 text-muted">Aucun entrepôt enregistré pour le moment.</td></tr>
            } @else {
              @for (w of warehouses; track w.id) {
                <tr>
                  <td><span class="font-mono font-bold">{{ w.code }}</span></td>
                  <td>
                    <div class="font-bold">{{ w.name }}</div>
                    <div class="text-xs text-muted">{{ w.description }}</div>
                  </td>
                  <td>
                    <span class="badge badge-info">{{ w.location || '—' }}</span>
                  </td>
                  <td>
                    @if (w.rows && w.rows.length > 0) {
                      <div class="rows-container">
                        @for (row of w.rows; track row) {
                          <span class="row-pill">{{ row }}</span>
                        }
                      </div>
                    } @else {
                      <span class="text-xs text-muted italic">Aucune rangée définie</span>
                    }
                  </td>
                  <td>
                    <span class="badge" [ngClass]="w.active ? 'badge-success' : 'badge-danger'">
                      {{ w.active ? 'ACTIF' : 'INACTIF' }}
                    </span>
                  </td>
                  @if (authService.isManagerOrAdmin()) {
                    <td>
                      <div class="actions-cell">
                        <button class="btn-icon btn-icon-edit" (click)="openQrForWarehouse(w)" title="Générer QR / Imprimer PDF" aria-label="QR Code">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
                            <path d="M14 14h3v3h-3z"/><path d="M17 17h4v4h-4z"/><path d="M14 20h3"/>
                          </svg>
                        </button>
                        <button class="btn-icon btn-icon-edit" (click)="openEditModal(w)" title="Modifier l'entrepôt" aria-label="Modifier l'entrepôt">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                          </svg>  
                        </button>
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

    <!-- Create / Edit Warehouse Modal -->
    @if (showModal) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">{{ modalTitle }}</h2>
            <button class="close-btn" (click)="closeModal()">&times;</button>
          </div>

          <form (ngSubmit)="saveWarehouse()">
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Nom de l'Entrepôt *</label>
                <input
                  type="text"
                  class="form-control"
                  [(ngModel)]="currentRequest.name"
                  name="name"
                  (input)="onNameInput()"
                  placeholder="ex: Entrepôt Principal"
                  required
                />
              </div>

              <div class="form-group">
                <label class="form-label">Code Entrepôt * (5 premiers caractères en majuscules)</label>
                <div class="input-with-scan">
                  <input
                    type="text"
                    class="form-control"
                    [(ngModel)]="currentRequest.code"
                    name="code"
                    (input)="codeManuallyEdited = true"
                    placeholder="ex: ENTRE"
                    required
                  />
                  <button type="button" class="btn btn-secondary" (click)="showScannerForForm = true">
                    Scanner
                  </button>
                  <button type="button" class="btn btn-secondary" (click)="openQrForForm()" title="Générer un QR Code et exporter en PDF">
                    Générer QR
                  </button>
                </div>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Emplacement (Bâtiment / Zone)</label>
              <input type="text" class="form-control" [(ngModel)]="currentRequest.location" name="location" placeholder="ex: Bâtiment A - Rez-de-chaussée" />
            </div>

            <!-- Predefined Rows Management -->
            <div class="form-group">
              <label class="form-label">Rangées Prédéfinies (séparées par des virgules)</label>
              <input
                type="text"
                class="form-control"
                [(ngModel)]="rowsInput"
                name="rowsInput"
                placeholder="ex: Rangée A-01, Rangée A-02, Rangée A-03, Rangée B-01"
              />
              <div class="text-xs text-muted mt-1">
                Saisissez les noms des rangées séparés par des virgules. Les articles stockés dans cet entrepôt sélectionneront parmi ces rangées.
              </div>

              @if (parsedRows.length > 0) {
                <div class="rows-preview mt-2">
                  @for (r of parsedRows; track r) {
                    <span class="row-pill">{{ r }}</span>
                  }
                </div>
              }
            </div>

            <div class="form-group">
              <label class="form-label">Description / Conditions de Conservation</label>
              <textarea class="form-control" rows="2" [(ngModel)]="currentRequest.description" name="description" placeholder="ex: Température ambiante contrôlée 15-25°C"></textarea>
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

    @if (showScannerForForm) {
      <app-code-scanner-modal
        (codeScanned)="onFormCodeScanned($event)"
        (closed)="showScannerForForm = false"
      ></app-code-scanner-modal>
    }

    @if (showQrModal) {
      <app-qr-generator-modal
        [code]="qrModalCode"
        [title]="qrModalTitle"
        [subtitle]="qrModalSubtitle"
        entityType="Entrepôt"
        prefix="ENT"
        [allowEditCode]="qrModalAllowEdit"
        (codeGenerated)="onFormQrGenerated($event)"
        (closed)="showQrModal = false"
      ></app-qr-generator-modal>
    }
  `,
  styles: [`
    .input-with-scan {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .input-with-scan .form-control {
      flex: 1;
      min-width: 120px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    .actions-cell {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .rows-container {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      max-width: 320px;
    }
    .row-pill {
      font-size: 0.6875rem;
      font-weight: 600;
      background-color: #f1f5f9;
      color: #334155;
      border: 1px solid #cbd5e1;
      padding: 2px 8px;
      border-radius: 9999px;
    }
    .rows-preview {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .font-mono { font-family: monospace; }
    .font-bold { font-weight: 600; }
    .text-xs { font-size: 0.75rem; }
    .text-muted { color: var(--text-muted); }
    .text-center { text-align: center; }
    .py-4 { padding-top: 16px; padding-bottom: 16px; }
    .mt-1 { margin-top: 4px; }
    .mt-2 { margin-top: 8px; }
    .italic { font-style: italic; }
  `]
})
export class WarehouseListComponent implements OnInit {
  warehouses: Warehouse[] = [];
  loading = false;
  saving = false;
  showModal = false;
  isEdit = false;
  editingId: string | null = null;

  get modalTitle(): string {
    return this.isEdit ? "Modifier l'Entrepôt" : "Enregistrer un Nouvel Entrepôt";
  }

  currentRequest: WarehouseRequest = { code: '', name: '', location: '', description: '', rows: [], active: true };
  rowsInput = '';

  constructor(
    private warehouseService: WarehouseService,
    public authService: AuthService,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    this.loadWarehouses();
  }

  get parsedRows(): string[] {
    if (!this.rowsInput.trim()) return [];
    return this.rowsInput.split(',')
      .map((r) => r.trim())
      .filter((r) => r.length > 0);
  }

  loadWarehouses(): void {
    this.loading = true;
    this.warehouseService.getAll().subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success) this.warehouses = res.data;
      },
      error: () => { this.loading = false; }
    });
  }

  codeManuallyEdited = false;

  generateCodeFromName(name: string): string {
    if (!name) return '';
    const normalized = name
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const first5 = normalized.slice(0, 5);
    return first5.toUpperCase().replace(/\s+/g, '-');
  }

  onNameInput(): void {
    if (!this.isEdit && !this.codeManuallyEdited) {
      this.currentRequest.code = this.generateCodeFromName(this.currentRequest.name);
    }
  }

  openCreateModal(): void {
    this.isEdit = false;
    this.codeManuallyEdited = false;
    this.editingId = null;
    this.currentRequest = { code: '', name: '', location: '', description: '', rows: [], active: true };
    this.rowsInput = 'Rangée A-01, Rangée A-02, Rangée A-03, Rangée B-01';
    this.showModal = true;
  }

  openEditModal(w: Warehouse): void {
    this.isEdit = true;
    this.editingId = w.id;
    this.currentRequest = {
      code: w.code,
      name: w.name,
      location: w.location,
      description: w.description,
      rows: w.rows || [],
      active: w.active
    };
    this.rowsInput = (w.rows || []).join(', ');
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
  }

  showScannerForForm = false;
  showQrModal = false;
  qrModalCode = '';
  qrModalTitle = '';
  qrModalSubtitle = '';
  qrModalAllowEdit = true;

  onFormCodeScanned(code: string): void {
    this.showScannerForForm = false;
    this.currentRequest.code = code;
    this.codeManuallyEdited = true;
  }

  openQrForForm(): void {
    this.qrModalCode = this.currentRequest.code || '';
    this.qrModalTitle = this.currentRequest.name || 'Nouvel Entrepôt';
    this.qrModalSubtitle = this.currentRequest.location || '';
    this.qrModalAllowEdit = true;
    this.showQrModal = true;
  }

  openQrForWarehouse(w: Warehouse): void {
    this.qrModalCode = w.code;
    this.qrModalTitle = w.name;
    this.qrModalSubtitle = w.location || '';
    this.qrModalAllowEdit = false;
    this.showQrModal = true;
  }

  onFormQrGenerated(code: string): void {
    this.currentRequest.code = code;
    this.codeManuallyEdited = true;
    this.showQrModal = false;
  }

  saveWarehouse(): void {
    this.saving = true;
    this.currentRequest.rows = this.parsedRows;

    if (this.isEdit && this.editingId) {
      this.warehouseService.update(this.editingId, this.currentRequest).subscribe({
        next: (res) => {
          this.saving = false;
          if (res.success) {
            this.toastService.success('Entrepôt mis à jour avec succès.');
            this.closeModal();
            this.loadWarehouses();
          }
        },
        error: (err) => {
          this.saving = false;
          this.toastService.error(err.error?.message || 'Erreur lors de la mise à jour de l\'entrepôt.');
        }
      });
    } else {
      this.warehouseService.create(this.currentRequest).subscribe({
        next: (res) => {
          this.saving = false;
          if (res.success) {
            this.toastService.success('Entrepôt créé avec succès.');
            this.closeModal();
            this.loadWarehouses();
          }
        },
        error: (err) => {
          this.saving = false;
          this.toastService.error(err.error?.message || 'Erreur lors de la création de l\'entrepôt.');
        }
      });
    }
  }
}
