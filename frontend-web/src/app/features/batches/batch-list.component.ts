import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BatchService } from '../../core/services/batch.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { Batch, BatchStatus } from '../../core/models/batch.model';

@Component({
  selector: 'app-batch-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Gestion des Lots & Traçabilité des Péremptions</h1>
        <p class="page-subtitle">Suivi du cycle de vie des lots, dates de péremption et contrôles de quarantaine</p>
      </div>
      <div class="filter-buttons">
        <button class="btn btn-sm" [ngClass]="currentFilter === 'ALL' ? 'btn-primary' : 'btn-secondary'" (click)="setFilter('ALL')">Tous les lots</button>
        <button class="btn btn-sm" [ngClass]="currentFilter === 'EXPIRING' ? 'btn-primary' : 'btn-secondary'" (click)="setFilter('EXPIRING')">Périme bientôt (&le; 30j)</button>
        <button class="btn btn-sm" [ngClass]="currentFilter === 'EXPIRED' ? 'btn-primary' : 'btn-secondary'" (click)="setFilter('EXPIRED')">Périmés</button>
      </div>
    </div>

    <div class="card">
      <div class="table-responsive">
        <table class="table">
          <thead>
            <tr>
              <th>N° de Lot</th>
              <th>Article</th>
              <th>Date Fab.</th>
              <th>Date Péremption</th>
              <th>Qté Initiale</th>
              <th>Qté Disponible</th>
              <th>Emplacement</th>
              <th>Statut</th>
              @if (authService.isManagerOrAdmin()) {
                <th>Modifier Statut</th>
              }
            </tr>
          </thead>
          <tbody>
            @if (loading) {
              <tr><td colspan="9" class="text-center py-4">Chargement des lots pharmaceutiques...</td></tr>
            } @else if (batches.length === 0) {
              <tr><td colspan="9" class="text-center py-4 text-muted">Aucun lot trouvé pour le filtre sélectionné.</td></tr>
            } @else {
              @for (b of batches; track b.id) {
                <tr>
                  <td><span class="font-mono font-bold">{{ b.batchNumber }}</span></td>
                  <td>
                    <div class="font-bold">{{ b.articleName || b.productName }}</div>
                    <div class="text-xs text-muted">{{ b.articleCode || b.productCode }}</div>
                  </td>
                  <td>{{ b.manufacturingDate || '—' }}</td>
                  <td>
                    <div class="font-bold" [ngClass]="b.daysUntilExpiry <= 30 ? 'text-danger' : ''">
                      {{ b.expiryDate }}
                    </div>
                    <div class="text-xs text-muted">
                      @if (b.expired) {
                        <span class="text-danger font-bold">PÉRIMÉ</span>
                      } @else {
                        {{ b.daysUntilExpiry }} jour(s) restant(s)
                      }
                    </div>
                  </td>
                  <td>{{ b.initialQuantity }}</td>
                  <td>
                    <span class="font-bold text-base" [class.text-muted]="b.currentQuantity === 0">{{ b.currentQuantity }}</span>
                  </td>
                  <td><span class="badge badge-info">{{ b.storageLocation || 'Zone Principale' }}</span></td>
                  <td>
                    <span class="badge" [ngClass]="getStatusBadge(b.status || 'ACTIVE')">{{ formatBatchStatus(b.status || 'ACTIVE') }}</span>
                  </td>
                  @if (authService.isManagerOrAdmin()) {
                    <td>
                      <select class="form-control form-control-sm" [ngModel]="b.status" (ngModelChange)="onStatusChange(b, $event)">
                        <option value="ACTIVE">CONFORME / ACTIF</option>
                        <option value="QUARANTINE">QUARANTAINE</option>
                        <option value="RECALLED">RAPPELÉ</option>
                        <option value="EXHAUSTED">ÉPUISÉ</option>
                      </select>
                    </td>
                  }
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    .filter-buttons {
      display: flex;
      gap: 8px;
    }
    .form-control-sm {
      padding: 4px 8px;
      font-size: 0.75rem;
      width: 120px;
    }
    .font-mono { font-family: monospace; }
    .font-bold { font-weight: 600; }
    .text-base { font-size: 0.9375rem; }
    .text-xs { font-size: 0.75rem; }
    .text-muted { color: var(--text-muted); }
    .text-danger { color: #dc2626; }
    .text-center { text-align: center; }
    .py-4 { padding-top: 16px; padding-bottom: 16px; }
  `]
})
export class BatchListComponent implements OnInit {
  batches: Batch[] = [];
  loading = false;
  currentFilter: 'ALL' | 'EXPIRING' | 'EXPIRED' = 'ALL';

  constructor(
    private batchService: BatchService,
    public authService: AuthService,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    this.loadBatches();
  }

  setFilter(filter: 'ALL' | 'EXPIRING' | 'EXPIRED'): void {
    this.currentFilter = filter;
    this.loadBatches();
  }

  loadBatches(): void {
    this.loading = true;
    if (this.currentFilter === 'EXPIRING') {
      this.batchService.getExpiring(30).subscribe({
        next: (res) => {
          this.loading = false;
          if (res.success) this.batches = res.data;
        },
        error: () => { this.loading = false; }
      });
    } else if (this.currentFilter === 'EXPIRED') {
      this.batchService.getExpired().subscribe({
        next: (res) => {
          this.loading = false;
          if (res.success) this.batches = res.data;
        },
        error: () => { this.loading = false; }
      });
    } else {
      this.batchService.getAll().subscribe({
        next: (res) => {
          this.loading = false;
          if (res.success) this.batches = res.data;
        },
        error: () => { this.loading = false; }
      });
    }
  }

  getStatusBadge(status?: BatchStatus): string {
    if (!status) return 'badge-success';
    switch (status) {
      case 'ACTIVE': return 'badge-success';
      case 'QUARANTINE': return 'badge-purple';
      case 'RECALLED': return 'badge-danger';
      case 'EXPIRED': return 'badge-danger';
      case 'EXHAUSTED': return 'badge-warning';
      default: return 'badge-info';
    }
  }

  formatBatchStatus(status?: string): string {
    switch (status) {
      case 'ACTIVE': return 'CONFORME';
      case 'QUARANTINE': return 'QUARANTAINE';
      case 'RECALLED': return 'RAPPELÉ';
      case 'EXPIRED': return 'PÉRIMÉ';
      case 'EXHAUSTED': return 'ÉPUISÉ';
      default: return status || 'CONFORME';
    }
  }

  onStatusChange(batch: Batch, newStatus: BatchStatus): void {
    if (confirm(`Changer le statut du lot ${batch.batchNumber} vers ${newStatus} ?`)) {
      this.batchService.updateStatus(batch.id, newStatus).subscribe({
        next: (res) => {
          if (res.success) {
            batch.status = res.data.status;
            this.toastService.success(`Statut du lot ${batch.batchNumber} mis à jour avec succès.`);
          }
        },
        error: (err) => {
          this.toastService.error(err.error?.message || 'Erreur lors du changement de statut');
          this.loadBatches();
        }
      });
    }
  }
}

