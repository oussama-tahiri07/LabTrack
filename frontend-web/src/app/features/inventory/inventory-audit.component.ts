import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InventoryService } from '../../core/services/inventory.service';
import { BatchService } from '../../core/services/batch.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { Batch } from '../../core/models/batch.model';

@Component({
  selector: 'app-inventory-audit',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Audit d'Inventaire & Réconciliation</h1>
        <p class="page-subtitle">Comptage physique des stocks, ajustement des écarts et étalonnage des balances par lot</p>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Table de Réconciliation des Stocks par Lot</h2>
        <span class="badge badge-info">{{ batches.length }} lot(s) enregistré(s)</span>
      </div>

      <div class="table-responsive">
        <table class="table">
          <thead>
            <tr>
              <th>N° de Lot</th>
              <th>Article</th>
              <th>Emplacement</th>
              <th>Date Péremption</th>
              <th>Stock Théorique (Système)</th>
              <th>Statut</th>
              @if (authService.isManagerOrAdmin()) {
                <th>Ajustement Physique</th>
              }
            </tr>
          </thead>
          <tbody>
            @if (loading) {
              <tr><td colspan="7" class="text-center py-4">Chargement des lots pour audit...</td></tr>
            } @else {
              @for (b of batches; track b.id) {
                <tr>
                  <td><span class="font-mono font-bold">{{ b.batchNumber }}</span></td>
                  <td>
                    <div class="font-bold">{{ b.articleName || b.productName }}</div>
                    <div class="text-xs text-muted">{{ b.articleCode || b.productCode }}</div>
                  </td>
                  <td><span class="badge badge-info">{{ b.storageLocation || 'Zone Principale' }}</span></td>
                  <td>{{ b.expiryDate }}</td>
                  <td><span class="font-bold text-base">{{ b.currentStock !== undefined ? b.currentStock : b.currentQuantity }} unités</span></td>
                  <td><span class="badge badge-success">{{ b.qualityStatus || b.status || 'CONFORME' }}</span></td>
                  @if (authService.isManagerOrAdmin()) {
                    <td>
                      <button class="btn btn-secondary btn-sm" (click)="openReconcileModal(b)">
                        Ajuster / Calibrer
                      </button>
                    </td>
                  }
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Reconciliation Modal -->
    @if (showModal && selectedBatch) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">Réconciliation du Lot : {{ selectedBatch.batchNumber }}</h2>
              <p class="text-xs text-muted">{{ selectedBatch.articleName || selectedBatch.productName }}</p>
            </div>
            <button class="close-btn" (click)="closeModal()">&times;</button>
          </div>

          <form (ngSubmit)="submitReconciliation()">
            <div class="form-group">
              <label class="form-label">Stock Théorique Système Actuel</label>
              <input type="text" class="form-control" [value]="(selectedBatch.currentQuantity || selectedBatch.currentStock) + ' unités'" disabled />
            </div>

            <div class="form-group">
              <label class="form-label">Quantité Physique Réellement Comptée *</label>
              <input type="number" class="form-control" [(ngModel)]="actualQuantity" name="actualQuantity" min="0" required />
            </div>

            <div class="form-group">
              <label class="form-label">Motif de l'Audit / Justification de l'Écart *</label>
              <textarea
                class="form-control"
                rows="3"
                [(ngModel)]="reconcileReason"
                name="reason"
                placeholder="ex: Inventaire tournant mensuel — 2 flacons cassés lors de la manipulation"
                required
              ></textarea>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="closeModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="submitting">
                {{ submitting ? 'Enregistrement...' : 'Valider la Réconciliation' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: [`
    .font-mono { font-family: monospace; }
    .font-bold { font-weight: 600; }
    .text-base { font-size: 0.9375rem; }
    .text-xs { font-size: 0.75rem; }
    .text-muted { color: var(--text-muted); }
    .text-center { text-align: center; }
    .py-4 { padding-top: 16px; padding-bottom: 16px; }
  `]
})
export class InventoryAuditComponent implements OnInit {
  batches: Batch[] = [];
  loading = false;
  submitting = false;

  showModal = false;
  selectedBatch: Batch | null = null;
  actualQuantity = 0;
  reconcileReason = '';

  constructor(
    private batchService: BatchService,
    private inventoryService: InventoryService,
    public authService: AuthService,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    this.loadBatches();
  }

  loadBatches(): void {
    this.loading = true;
    this.batchService.getAll().subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success) this.batches = res.data;
      },
      error: () => { this.loading = false; }
    });
  }

  openReconcileModal(b: Batch): void {
    this.selectedBatch = b;
    this.actualQuantity = b.currentQuantity;
    this.reconcileReason = '';
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
  }

  submitReconciliation(): void {
    if (!this.selectedBatch || !this.reconcileReason) {
      this.toastService.warning('Veuillez préciser le motif de l’audit de réconciliation.');
      return;
    }

    this.submitting = true;
    this.inventoryService.reconcileStock(this.selectedBatch.id, this.actualQuantity, this.reconcileReason).subscribe({
      next: (res) => {
        this.submitting = false;
        if (res.success) {
          this.toastService.success('Stock réconcilié et calibré avec succès !');
          this.closeModal();
          this.loadBatches();
        }
      },
      error: (err) => {
        this.submitting = false;
        this.toastService.error(err.error?.message || 'Erreur lors de la réconciliation d’inventaire.');
      }
    });
  }
}

