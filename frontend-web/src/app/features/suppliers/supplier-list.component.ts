import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupplierService } from '../../core/services/supplier.service';
import { MovementService } from '../../core/services/movement.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { Supplier, SupplierRequest } from '../../core/models/supplier.model';
import { StockEntryResponse } from '../../core/models/movement.model';
import { CodeScannerModalComponent } from '../../shared/components/code-scanner-modal.component';
import { QrGeneratorModalComponent } from '../../shared/components/qr-generator-modal.component';

@Component({
  selector: 'app-supplier-list',
  standalone: true,
  imports: [CommonModule, FormsModule, CodeScannerModalComponent, QrGeneratorModalComponent],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Gestion des Fournisseurs</h1>
        <p class="page-subtitle">Distributeurs pharmaceutiques, laboratoires fabricants et historique des réceptions</p>
      </div>
      @if (authService.isManagerOrAdmin()) {
        <button class="btn btn-primary" (click)="openCreateModal()">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Nouveau Fournisseur
        </button>
      }
    </div>

    <!-- Search Bar -->
    <div class="card search-card">
      <input
        type="text"
        class="form-control"
        placeholder="Rechercher par nom, code, interlocuteur..."
        [(ngModel)]="searchQuery"
        (input)="loadSuppliers()"
      />
    </div>

    <div class="card">
      <div class="table-responsive">
        <table class="table">
          <thead>
            <tr>
              <th>Code Fournisseur</th>
              <th>Raison Sociale</th>
              <th>Contact / Interlocuteur</th>
              <th>Email</th>
              <th>Téléphone</th>
              <th>ICE / Identifiant Fiscal</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @if (loading) {
              <tr><td colspan="7" class="text-center py-4">Chargement des fournisseurs...</td></tr>
            } @else if (suppliers.length === 0) {
              <tr><td colspan="7" class="text-center py-4 text-muted">Aucun fournisseur trouvé.</td></tr>
            } @else {
              @for (s of suppliers; track s.id) {
                <tr>
                  <td><span class="font-mono font-bold">{{ s.code }}</span></td>
                  <td class="font-bold">{{ s.name }}</td>
                  <td>{{ s.contactPerson || '—' }}</td>
                  <td>{{ s.email || '—' }}</td>
                  <td>{{ s.phone || '—' }}</td>
                  <td>{{ s.taxNumber || '—' }}</td>
                  <td>
                    <div class="action-buttons">
                      <button class="btn btn-secondary btn-sm" (click)="viewEntries(s)">Voir Réceptions</button>
                      <button class="btn-icon btn-icon-edit" (click)="openQrForSupplier(s)" title="Générer QR / Imprimer PDF" aria-label="QR Code">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
                          <path d="M14 14h3v3h-3z"/><path d="M17 17h4v4h-4z"/><path d="M14 20h3"/>
                        </svg>
                      </button>
                      @if (authService.isManagerOrAdmin()) {
                        <button class="btn-icon btn-icon-edit" (click)="openEditModal(s)" title="Modifier le fournisseur" aria-label="Modifier">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                          </svg>
                        </button>
                        @if (authService.isSuperAdmin()) {
                          <button class="btn-icon btn-icon-delete" (click)="deleteSupplier(s)" title="Supprimer définitivement le fournisseur (Super Admin)" aria-label="Supprimer">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                              <polyline points="3 6 5 6 21 6"/>
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                              <line x1="10" y1="11" x2="10" y2="17"/>
                              <line x1="14" y1="11" x2="14" y2="17"/>
                            </svg>
                          </button>
                        }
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

    <!-- Supplier Create / Edit Modal -->
    @if (showModal) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">{{ isEdit ? 'Modifier le Fournisseur' : 'Enregistrer un Nouveau Fournisseur' }}</h2>
            <button class="close-btn" (click)="closeModal()">&times;</button>
          </div>

          <form (ngSubmit)="saveSupplier()">
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Raison Sociale *</label>
                <input
                  type="text"
                  class="form-control"
                  [(ngModel)]="currentRequest.name"
                  name="name"
                  (input)="onNameInput()"
                  placeholder="ex: Bottu Laboratoires"
                  required
                />
              </div>

              <div class="form-group">
                <label class="form-label">Code Fournisseur * (5 premiers caractères en majuscules)</label>
                <div class="input-with-scan">
                  <input
                    type="text"
                    class="form-control"
                    [(ngModel)]="currentRequest.code"
                    name="code"
                    (input)="codeManuallyEdited = true"
                    placeholder="ex: BOTTU"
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

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Contact / Interlocuteur</label>
                <input type="text" class="form-control" [(ngModel)]="currentRequest.contactPerson" name="contactPerson" />
              </div>

              <div class="form-group">
                <label class="form-label">Adresse Email</label>
                <input type="email" class="form-control" [(ngModel)]="currentRequest.email" name="email" />
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Téléphone</label>
                <input type="text" class="form-control" [(ngModel)]="currentRequest.phone" name="phone" />
              </div>

              <div class="form-group">
                <label class="form-label">ICE / IF / RC</label>
                <input type="text" class="form-control" [(ngModel)]="currentRequest.taxNumber" name="taxNumber" />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Adresse Postale</label>
              <textarea class="form-control" rows="2" [(ngModel)]="currentRequest.address" name="address"></textarea>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="closeModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="saving">
                {{ saving ? 'Enregistrement...' : (isEdit ? 'Mettre à jour' : 'Enregistrer') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Supplier Deliveries Consultation Modal -->
    @if (showEntriesModal && selectedSupplier) {
      <div class="modal-backdrop">
        <div class="modal-card modal-lg">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">Réceptions (BL) de {{ selectedSupplier.name }}</h2>
              <p class="text-xs text-muted">{{ selectedSupplier.code }} · {{ supplierEntries.length }} livraison(s) reçue(s)</p>
            </div>
            <button class="close-btn" (click)="showEntriesModal = false">&times;</button>
          </div>

          @if (loadingEntries) {
            <div class="text-center py-4">Chargement des livraisons...</div>
          } @else if (supplierEntries.length === 0) {
            <div class="text-center py-4 text-muted">Aucune réception enregistrée pour ce fournisseur pour le moment.</div>
          } @else {
            <div class="table-responsive">
              <table class="table">
                <thead>
                  <tr>
                    <th>N° Bon de Livraison (BL)</th>
                    <th>Date Réception</th>
                    <th>Enregistré Par</th>
                    <th>Articles & Lots</th>
                  </tr>
                </thead>
                <tbody>
                  @for (entry of supplierEntries; track entry.id) {
                    <tr>
                      <td><span class="font-mono font-bold">{{ entry.reference }}</span></td>
                      <td>{{ entry.entryDate | date:'medium' }}</td>
                      <td>{{ entry.recordedByName }}</td>
                      <td>
                        @for (item of entry.items; track item.id) {
                          <div class="text-xs">
                            <strong>{{ item.productName }}</strong> (Lot: {{ item.batchNumber }}) — {{ item.quantity }} unités (Péremption: {{ item.expiryDate }})
                          </div>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="showEntriesModal = false">Fermer</button>
          </div>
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
        entityType="Fournisseur"
        prefix="FRN"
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
    .search-card {
      margin-bottom: 20px;
      padding: 16px 20px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    .action-buttons {
      display: flex;
      gap: 6px;
    }
    .modal-lg {
      max-width: 800px;
    }
    .font-mono { font-family: monospace; }
    .font-bold { font-weight: 600; }
    .text-xs { font-size: 0.75rem; }
    .text-muted { color: var(--text-muted); }
    .text-center { text-align: center; }
    .py-4 { padding-top: 16px; padding-bottom: 16px; }
  `]
})
export class SupplierListComponent implements OnInit {
  suppliers: Supplier[] = [];
  loading = false;
  saving = false;
  searchQuery = '';

  showModal = false;
  isEdit = false;
  editingId: string | null = null;
  currentRequest: SupplierRequest = { code: '', name: '', contactPerson: '', email: '', phone: '', address: '', taxNumber: '', active: true };

  showEntriesModal = false;
  selectedSupplier: Supplier | null = null;
  supplierEntries: StockEntryResponse[] = [];
  loadingEntries = false;

  constructor(
    private supplierService: SupplierService,
    private movementService: MovementService,
    private toastService: ToastService,
    private confirmDialogService: ConfirmDialogService,
    public authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadSuppliers();
  }

  loadSuppliers(): void {
    this.loading = true;
    this.supplierService.getAll(undefined, this.searchQuery || undefined).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success) this.suppliers = res.data;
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
    this.currentRequest = { code: '', name: '', contactPerson: '', email: '', phone: '', address: '', taxNumber: '', active: true };
    this.showModal = true;
  }

  openEditModal(s: Supplier): void {
    this.isEdit = true;
    this.editingId = s.id;
    this.currentRequest = {
      code: s.code,
      name: s.name,
      contactPerson: s.contactPerson,
      email: s.email,
      phone: s.phone,
      address: s.address,
      taxNumber: s.taxNumber,
      active: s.active
    };
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
  }

  saveSupplier(): void {
    this.saving = true;
    if (this.isEdit && this.editingId) {
      this.supplierService.update(this.editingId, this.currentRequest).subscribe({
        next: (res) => {
          this.saving = false;
          if (res.success) {
            this.toastService.success(`Le fournisseur "${this.currentRequest.name}" a été mis à jour avec succès.`);
            this.closeModal();
            this.loadSuppliers();
          }
        },
        error: (err) => {
          this.saving = false;
          this.toastService.error(err.error?.message || 'Erreur lors de la mise à jour du fournisseur.');
        }
      });
    } else {
      this.supplierService.create(this.currentRequest).subscribe({
        next: (res) => {
          this.saving = false;
          if (res.success) {
            this.toastService.success(`Le fournisseur "${this.currentRequest.name}" a été enregistré avec succès.`);
            this.closeModal();
            this.loadSuppliers();
          }
        },
        error: (err) => {
          this.saving = false;
          this.toastService.error(err.error?.message || 'Erreur lors de la création du fournisseur.');
        }
      });
    }
  }

  viewEntries(s: Supplier): void {
    this.selectedSupplier = s;
    this.showEntriesModal = true;
    this.loadingEntries = true;
    this.movementService.getEntriesBySupplier(s.id).subscribe({
      next: (res) => {
        this.loadingEntries = false;
        if (res.success) this.supplierEntries = res.data;
      },
      error: () => { this.loadingEntries = false; }
    });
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
    this.qrModalTitle = this.currentRequest.name || 'Nouveau Fournisseur';
    this.qrModalSubtitle = this.currentRequest.phone || this.currentRequest.contactPerson || '';
    this.qrModalAllowEdit = true;
    this.showQrModal = true;
  }

  openQrForSupplier(s: Supplier): void {
    this.qrModalCode = s.code;
    this.qrModalTitle = s.name;
    this.qrModalSubtitle = s.phone || s.contactPerson || '';
    this.qrModalAllowEdit = false;
    this.showQrModal = true;
  }

  onFormQrGenerated(code: string): void {
    this.currentRequest.code = code;
    this.codeManuallyEdited = true;
    this.showQrModal = false;
  }

  deleteSupplier(s: Supplier): void {
    if (!this.authService.isSuperAdmin()) {
      this.toastService.warning('Seul le Super Administrateur a le droit de supprimer des fournisseurs.');
      return;
    }
    this.confirmDialogService.confirm({
      title: 'Supprimer le Fournisseur',
      message: 'Êtes-vous sûr de vouloir supprimer définitivement ce fournisseur ?',
      itemDetails: {
        name: s.name,
        code: `Code: ${s.code}`,
        subtitle: `Contact: ${s.contactPerson || 'N/A'} · Tél: ${s.phone || 'N/A'}`
      },
      consequence: 'Attention : Les réceptions passées liées à ce fournisseur resteront archivées dans le grand livre des mouvements.',
      type: 'danger',
      confirmText: 'Supprimer définitivement',
      cancelText: 'Annuler'
    }).then((confirmed) => {
      if (confirmed) {
        this.supplierService.delete(s.id).subscribe({
          next: () => {
            this.toastService.success(`Le fournisseur "${s.name}" a été supprimé.`);
            this.loadSuppliers();
          },
          error: (err) => {
            this.toastService.error(err.error?.message || 'Erreur lors de la suppression du fournisseur.');
            this.loadSuppliers();
          }
        });
      }
    });
  }
}

