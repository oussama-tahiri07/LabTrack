import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MovementService } from '../../../core/services/movement.service';
import { ArticleService } from '../../../core/services/article.service';
import { SupplierService } from '../../../core/services/supplier.service';
import { WarehouseService } from '../../../core/services/warehouse.service';
import { ToastService } from '../../../core/services/toast.service';
import { Article } from '../../../core/models/article.model';
import { Supplier } from '../../../core/models/supplier.model';
import { Warehouse, WarehouseRow } from '../../../core/models/warehouse.model';
import {
  StockEntryRequest,
  StockEntryResponse,
} from '../../../core/models/movement.model';
import { CodeScannerModalComponent } from '../../../shared/components/code-scanner-modal.component';

@Component({
  selector: 'app-stock-entry-form',
  standalone: true,
  imports: [CommonModule, FormsModule, CodeScannerModalComponent],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Réceptions en Stock (Bons de Livraison)</h1>
        <p class="page-subtitle">
          Enregistrement des livraisons fournisseurs, traçabilité des lots et
          affectation aux rangées
        </p>
      </div>
      <button
        class="btn btn-primary"
        (click)="showNewEntryForm = !showNewEntryForm"
      >
        {{
          showNewEntryForm ? 'Masquer le Formulaire' : '+ Nouvelle Réception BL'
        }}
      </button>
    </div>

    <!-- New Entry Form -->
    @if (showNewEntryForm) {
      <div class="card entry-card">
        <h2 class="card-title mb-4">
          Enregistrer une Réception (Bon de Livraison)
        </h2>

        <form (ngSubmit)="submitEntry()">
          <div class="grid-3">
            <div class="form-group">
              <label class="form-label">N° Bon de Livraison (BL) *</label>
              <input
                type="text"
                class="form-control"
                [(ngModel)]="request.deliveryNoteNumber"
                name="deliveryNoteNumber"
                placeholder="ex: BL-2026-9812"
                required
              />
            </div>

            <div class="form-group">
              <label class="form-label">Fournisseur *</label>
              <select
                class="form-control"
                [(ngModel)]="request.supplierId"
                name="supplierId"
                required
              >
                <option value="" disabled>Sélectionner le fournisseur</option>
                @for (s of suppliers; track s.id) {
                  <option [value]="s.id">{{ s.name }} ({{ s.code }})</option>
                }
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Observations / Notes</label>
              <input
                type="text"
                class="form-control"
                [(ngModel)]="request.notes"
                name="notes"
                placeholder="ex: Colis conformes, scellés intacts"
              />
            </div>
          </div>

          <!-- Article & Batch Details -->
          <div class="item-box">
            <div class="item-box-header">
              <div class="item-box-title">
                Article Réceptionné, Lot & Emplacement
              </div>
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                (click)="showScanner = true"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path d="M3 7V5a2 2 0 0 1 2-2h2" />
                  <path d="M17 3h2a2 2 0 0 1 2 2v2" />
                  <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
                  <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
                </svg>
                Scanner Code-barres / QR
              </button>
            </div>

            <div class="grid-3">
              <div class="form-group">
                <label class="form-label">Article *</label>
                <select
                  class="form-control"
                  [(ngModel)]="item.articleId"
                  name="articleId"
                  (change)="onArticleSelected()"
                  required
                >
                  <option value="" disabled>Sélectionner l'article</option>
                  @for (a of articles; track a.id) {
                    <option [value]="a.id">
                      {{ a.name }} ({{ a.articleCode || a.code }})
                    </option>
                  }
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">N° de Lot *</label>
                <input
                  type="text"
                  class="form-control"
                  [(ngModel)]="item.batchNumber"
                  name="batchNumber"
                  placeholder="ex: LOT-2026-X1"
                  required
                />
              </div>

              <div class="form-group">
                <label class="form-label">Quantité Reçue *</label>
                <input
                  type="number"
                  step="1"
                  class="form-control"
                  [(ngModel)]="item.quantity"
                  name="quantity"
                  min="1"
                  required
                />
              </div>
            </div>

            <div class="grid-3">
              <div class="form-group">
                <label class="form-label">Date de Fabrication</label>
                <input
                  type="date"
                  class="form-control"
                  [(ngModel)]="item.manufacturingDate"
                  name="manufacturingDate"
                />
              </div>

              <div class="form-group">
                <label class="form-label">Date de Péremption *</label>
                <input
                  type="date"
                  class="form-control"
                  [(ngModel)]="item.expiryDate"
                  name="expiryDate"
                  required
                />
              </div>

              <div class="form-group">
                <label class="form-label">Prix Unitaire (DH)</label>
                <div class="price-input-wrapper">
                  <input
                    type="number"
                    step="0.01"
                    class="form-control"
                    [(ngModel)]="item.unitPrice"
                    name="unitPrice"
                    placeholder="0.00"
                  />
                  <span class="currency-tag">DH</span>
                </div>
              </div>
            </div>

            <!-- Warehouse & Row Destination -->
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Entrepôt de Stockage *</label>
                <select
                  class="form-control"
                  [(ngModel)]="selectedWarehouseId"
                  name="selectedWarehouseId"
                  (change)="onWarehouseChanged()"
                  required
                >
                  <option value="" disabled>Sélectionner l'entrepôt</option>
                  @for (w of warehouses; track w.id) {
                    <option [value]="w.id">
                      {{ w.name }} ({{ w.location || 'Central' }})
                    </option>
                  }
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">Rangée / Allée de Rangement *</label>
                <select
                  class="form-control"
                  [(ngModel)]="item.warehouseRowId"
                  name="warehouseRowId"
                  required
                >
                  <option value="" disabled>Sélectionner la rangée</option>
                  @for (r of currentWarehouseRows; track r.id) {
                    <option [value]="r.id">
                      {{ r.rowName }} ({{ r.rowCode }})
                    </option>
                  }
                </select>
              </div>
            </div>
          </div>

          <div class="form-actions">
            <button
              type="submit"
              class="btn btn-primary"
              [disabled]="submitting"
            >
              {{
                submitting
                  ? 'Validation de la réception...'
                  : 'Valider & Enregistrer la Réception'
              }}
            </button>
          </div>
        </form>
      </div>
    }

    <!-- Entries History Table -->
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Historique des Réceptions (BL)</h2>
        <span class="badge badge-info">{{ entries.length }} livraison(s)</span>
      </div>

      <div class="table-responsive">
        <table class="table">
          <thead>
            <tr>
              <th>N° Bon de Livraison (BL)</th>
              <th>Date & Heure</th>
              <th>Fournisseur</th>
              <th>Articles & Lots Reçus</th>
              <th>Emplacement</th>
              <th>Enregistré Par</th>
              <th>Statut</th>
              <th>Observations</th>
            </tr>
          </thead>
          <tbody>
            @if (loadingEntries) {
              <tr>
                <td colspan="8" class="text-center py-4">
                  Chargement de l'historique des réceptions...
                </td>
              </tr>
            } @else if (entries.length === 0) {
              <tr>
                <td colspan="8" class="text-center py-4 text-muted">
                  Aucune réception enregistrée pour le moment.
                </td>
              </tr>
            } @else {
              @for (entry of entries; track entry.id) {
                <tr>
                  <td>
                    <span class="font-mono font-bold">{{
                      entry.deliveryNoteNumber || entry.reference
                    }}</span>
                  </td>
                  <td>{{ entry.entryDate | date: 'dd/MM/yyyy HH:mm' }}</td>
                  <td>
                    <div class="font-bold">{{ entry.supplierName }}</div>
                    <div class="text-xs text-muted">
                      {{ entry.supplierCode }}
                    </div>
                  </td>
                  <td>
                    @for (it of entry.items; track it.id) {
                      <div class="entry-item-badge">
                        <strong>{{ it.articleName || it.productName }}</strong>
                        (Lot: {{ it.batchNumber }})
                        <span class="badge badge-purple ml-2"
                          >{{ it.quantity }} unités</span
                        >
                        @if (it.unitPrice) {
                          <span class="text-xs text-muted">
                            · {{ it.unitPrice }} DH</span
                          >
                        }
                      </div>
                    }
                  </td>
                  <td>
                    @for (it of entry.items; track it.id) {
                      <div class="text-xs font-bold">
                        {{ it.warehouseName }} · {{ it.rowName }}
                      </div>
                    }
                  </td>
                  <td>{{ entry.recordedByName }}</td>
                  <td>
                    @if (entry.status === 'PENDING' || entry.isTemporary) {
                      <span class="badge badge-warning">En attente (24h)</span>
                    } @else if (entry.status === 'VOID') {
                      <span class="badge badge-danger">Annulée (Void)</span>
                    } @else {
                      <span class="badge badge-success">Validée</span>
                    }
                  </td>
                  <td class="text-muted text-xs">{{ entry.notes || '—' }}</td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (showScanner) {
      <app-code-scanner-modal
        (codeScanned)="onCodeScanned($event)"
        (closed)="showScanner = false"
      ></app-code-scanner-modal>
    }
  `,
  styles: [
    `
      .entry-card {
        margin-bottom: 24px;
      }
      .grid-2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
      }
      .grid-3 {
        display: grid;
        grid-template-columns: 1fr 1fr 1fr;
        gap: 16px;
      }
      .item-box {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 16px 20px;
        margin-top: 16px;
        margin-bottom: 16px;
      }
      .item-box-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 16px;
      }
      .item-box-title {
        font-weight: 600;
        font-size: 0.9375rem;
        color: #1e293b;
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
      .form-actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 16px;
      }
      .entry-item-badge {
        font-size: 0.8125rem;
        margin-bottom: 4px;
      }
      .font-mono {
        font-family: monospace;
      }
      .font-bold {
        font-weight: 600;
      }
      .text-xs {
        font-size: 0.75rem;
      }
      .text-muted {
        color: var(--text-muted);
      }
      .text-center {
        text-align: center;
      }
      .py-4 {
        padding-top: 16px;
        padding-bottom: 16px;
      }
      .ml-2 {
        margin-left: 8px;
      }

      @media (max-width: 768px) {
        .grid-2,
        .grid-3 {
          grid-template-columns: 1fr;
          gap: 12px;
        }
        .item-box {
          padding: 14px 12px;
        }
        .item-box-header {
          flex-direction: column;
          align-items: flex-start;
          gap: 8px;
        }
        .form-actions {
          flex-direction: column;
        }
        .form-actions .btn {
          width: 100%;
          justify-content: center;
        }
      }
    `,
  ],
})
export class StockEntryFormComponent implements OnInit {
  suppliers: Supplier[] = [];
  articles: Article[] = [];
  warehouses: Warehouse[] = [];
  currentWarehouseRows: WarehouseRow[] = [];
  entries: StockEntryResponse[] = [];

  showNewEntryForm = true;
  showScanner = false;
  loadingEntries = false;
  submitting = false;

  selectedWarehouseId = '';

  request: StockEntryRequest = {
    deliveryNoteNumber: '',
    supplierId: '',
    notes: '',
    items: [],
  };

  item = {
    articleId: '',
    batchNumber: '',
    quantity: 10,
    unitPrice: 0,
    manufacturingDate: '',
    expiryDate: '',
    warehouseRowId: '',
  };

  constructor(
    private movementService: MovementService,
    private articleService: ArticleService,
    private supplierService: SupplierService,
    private warehouseService: WarehouseService,
    private toastService: ToastService,
  ) {}

  ngOnInit(): void {
    this.loadSuppliers();
    this.loadArticles();
    this.loadWarehouses();
    this.loadEntries();

    // Default dates
    const today = new Date();
    const expiry = new Date();
    expiry.setFullYear(today.getFullYear() + 2);
    this.item.manufacturingDate = today.toISOString().slice(0, 10);
    this.item.expiryDate = expiry.toISOString().slice(0, 10);
  }

  loadSuppliers(): void {
    this.supplierService.getAll(true).subscribe({
      next: (res) => {
        if (res.success) {
          this.suppliers = res.data;
          if (this.suppliers.length > 0)
            this.request.supplierId = this.suppliers[0].id;
        }
      },
    });
  }

  loadArticles(): void {
    this.articleService.getAll(undefined, true).subscribe({
      next: (res) => {
        if (res.success) {
          this.articles = res.data;
          if (this.articles.length > 0) {
            this.item.articleId = this.articles[0].id;
            this.onArticleSelected();
          }
        }
      },
    });
  }

  loadWarehouses(): void {
    this.warehouseService.getAll(true).subscribe({
      next: (res) => {
        if (res.success) {
          this.warehouses = res.data;
          if (this.warehouses.length > 0) {
            this.selectedWarehouseId = this.warehouses[0].id;
            this.onWarehouseChanged();
          }
        }
      },
    });
  }

  onWarehouseChanged(): void {
    if (!this.selectedWarehouseId) return;
    this.warehouseService.getRowDetails(this.selectedWarehouseId).subscribe({
      next: (res) => {
        if (res.success) {
          this.currentWarehouseRows = res.data;
          if (this.currentWarehouseRows.length > 0) {
            this.item.warehouseRowId = this.currentWarehouseRows[0].id;
          } else {
            this.item.warehouseRowId = '';
          }
        }
      },
    });
  }

  onArticleSelected(): void {
    const selected = this.articles.find((a) => a.id === this.item.articleId);
    if (selected && selected.unitPrice) {
      this.item.unitPrice = selected.unitPrice;
    }
  }

  onCodeScanned(scannedCode: string): void {
    this.showScanner = false;
    const found = this.articles.find(
      (a) =>
        (a.articleCode || a.code || '').toLowerCase() ===
        scannedCode.trim().toLowerCase(),
    );
    if (found) {
      this.item.articleId = found.id;
      this.onArticleSelected();
      this.toastService.info(`Article "${found.name}" scanné et sélectionné.`);
    } else {
      this.toastService.warning(
        `Article avec le code '${scannedCode}' non trouvé dans le catalogue.`,
      );
    }
  }

  loadEntries(): void {
    this.loadingEntries = true;
    this.movementService.getAllEntries().subscribe({
      next: (res) => {
        this.loadingEntries = false;
        if (res.success) this.entries = res.data;
      },
      error: () => {
        this.loadingEntries = false;
      },
    });
  }

  submitEntry(): void {
    if (
      !this.request.deliveryNoteNumber ||
      !this.request.supplierId ||
      !this.item.articleId ||
      !this.item.batchNumber ||
      !this.item.expiryDate ||
      !this.item.warehouseRowId
    ) {
      this.toastService.warning(
        'Veuillez remplir tous les champs obligatoires (N° BL, Fournisseur, Article, N° Lot, Péremption, Rangée).',
      );
      return;
    }

    this.submitting = true;
    const payload: StockEntryRequest = {
      deliveryNoteNumber: this.request.deliveryNoteNumber,
      supplierId: this.request.supplierId,
      notes: this.request.notes,
      items: [
        {
          articleId: this.item.articleId,
          productId: this.item.articleId,
          batchNumber: this.item.batchNumber,
          quantity: this.item.quantity,
          unitPrice: this.item.unitPrice,
          warehouseRowId: this.item.warehouseRowId,
          manufacturingDate: this.item.manufacturingDate || undefined,
          expiryDate: this.item.expiryDate,
        },
      ],
    };

    this.movementService.createEntry(payload).subscribe({
      next: (res) => {
        this.submitting = false;
        if (res.success) {
          const isTemp = res.data.isTemporary || res.data.status === 'PENDING';
          if (isTemp) {
            this.toastService.warning(
              `Réception BL ${res.data.deliveryNoteNumber || res.data.reference} créée à titre TEMPORAIRE (soumise à confirmation Admin sous 24h).`,
            );
          } else {
            this.toastService.success(
              `Réception BL ${res.data.deliveryNoteNumber || res.data.reference} enregistrée avec succès !`,
            );
          }
          this.request.deliveryNoteNumber = '';
          this.request.notes = '';
          this.item.batchNumber = '';
          this.loadEntries();
        }
      },
      error: (err) => {
        this.submitting = false;
        this.toastService.error(
          err.error?.message ||
            'Erreur lors de l’enregistrement de la réception.',
        );
      },
    });
  }
}
