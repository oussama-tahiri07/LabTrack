import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BatchService } from '../../core/services/batch.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { Batch, BatchStatus } from '../../core/models/batch.model';
import { QrGeneratorModalComponent } from '../../shared/components/qr-generator-modal.component';

@Component({
  selector: 'app-batch-list',
  standalone: true,
  imports: [CommonModule, FormsModule, QrGeneratorModalComponent],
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
              <th>Date Péremption</th>
              <th>Qté Initiale</th>
              <th>Qté Disponible</th>
              <th>Emplacement</th>
              <th>Statut</th>
              <th>QR Lot</th>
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
                  <td>
                    <button
                      type="button"
                      class="btn-icon btn-icon-edit"
                      (click)="openQrForBatch(b)"
                      title="Générer QR du Lot / Imprimer PDF"
                      aria-label="QR Code Lot"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
                        <path d="M14 14h3v3h-3z"/><path d="M17 17h4v4h-4z"/><path d="M14 20h3"/>
                      </svg>
                    </button>
                  </td>
                  @if (authService.isManagerOrAdmin()) {
                    <td>
                      <select class="form-control form-control-sm" [value]="b.status || 'ACTIVE'" (change)="onSelectStatus(b, $event)">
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

    <!-- Status Change Confirmation Modal with Backdrop -->
    @if (showStatusModal && selectedBatchForStatusChange && targetStatus) {
      <div class="modal-backdrop" (click)="cancelStatusChange()">
        <div class="modal-card modal-confirm-card" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div class="modal-header-icon-title">
              <div class="status-icon" [ngClass]="getStatusIconClass(targetStatus)">
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">
                  @if (targetStatus === 'ACTIVE') {
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <polyline points="9 12 11 14 15 10" />
                  } @else if (targetStatus === 'QUARANTINE') {
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  } @else if (targetStatus === 'RECALLED') {
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  } @else {
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  }
                </svg>
              </div>
              <div>
                <h2 class="modal-title">Confirmation du Statut</h2>
                <p class="modal-subtitle">Modification du cycle de vie du lot pharmaceutique</p>
              </div>
            </div>
            <button class="close-btn" (click)="cancelStatusChange()">&times;</button>
          </div>

          <div class="modal-body">
            <!-- Lot summary card -->
            <div class="lot-info-box">
              <div class="info-row">
                <span class="info-label">N° de Lot :</span>
                <span class="info-value font-mono font-bold">{{ selectedBatchForStatusChange.batchNumber }}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Article :</span>
                <span class="info-value font-bold">{{ selectedBatchForStatusChange.articleName || selectedBatchForStatusChange.productName }}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Quantité disponible :</span>
                <span class="info-value font-bold">{{ selectedBatchForStatusChange.currentQuantity }} unités</span>
              </div>
              <div class="info-row status-transition-row">
                <span class="info-label">Transition :</span>
                <div class="status-transition">
                  <span class="badge badge-lg" [ngClass]="getStatusBadge(selectedBatchForStatusChange.status || 'ACTIVE')">
                    {{ formatBatchStatus(selectedBatchForStatusChange.status || 'ACTIVE') }}
                  </span>
                  <span class="transition-arrow">&rarr;</span>
                  <span class="badge badge-lg" [ngClass]="getStatusBadge(targetStatus)">
                    {{ formatBatchStatus(targetStatus) }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Impact warning message -->
            @if (targetStatus === 'QUARANTINE') {
              <div class="consequence-box consequence-quarantine">
                <div class="consequence-header">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <span>Mise sous Séquestre / Quarantaine</span>
                </div>
                <p class="consequence-text">
                  Ce lot sera temporairement bloqué et <strong>exclu des sorties de stock</strong> (FEFO & FIFO).
                  Aucune délivrance ne sera autorisée tant que le contrôle qualité n'aura pas validé la levée de quarantaine.
                </p>
              </div>
            } @else if (targetStatus === 'RECALLED') {
              <div class="consequence-box consequence-recalled">
                <div class="consequence-header">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                  <span>Rappel Sanitaire / Retrait de Lot</span>
                </div>
                <p class="consequence-text">
                  Ce lot sera <strong>désactivé immédiatement</strong> et retiré de tout circuit de dispensation.
                  Toutes les unités restantes devront être isolées physiquement.
                </p>
              </div>
            } @else if (targetStatus === 'EXHAUSTED') {
              <div class="consequence-box consequence-exhausted">
                <div class="consequence-header">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <span>Clôture du Lot (Stock Épuisé)</span>
                </div>
                <p class="consequence-text">
                  Ce lot sera archivé comme épuisé et retiré du cycle opérationnel actif.
                </p>
              </div>
            } @else if (targetStatus === 'ACTIVE') {
              <div class="consequence-box consequence-active">
                <div class="consequence-header">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <polyline points="9 12 11 14 15 10" />
                  </svg>
                  <span>Remise en Circulation (Statut Conforme)</span>
                </div>
                <p class="consequence-text">
                  Le lot est réactivé et redevient <strong>disponible pour les sorties de stock</strong> selon les règles FEFO / FIFO en vigueur.
                </p>
              </div>
            }
          </div>

          <div class="modal-footer">
            <button
              type="button"
              class="btn btn-secondary btn-modal-action"
              (click)="cancelStatusChange()"
              [disabled]="updatingStatus"
            >
              Annuler
            </button>
            <button
              type="button"
              class="btn btn-modal-action"
              [ngClass]="getConfirmBtnClass(targetStatus)"
              (click)="confirmStatusChange()"
              [disabled]="updatingStatus"
            >
              {{ updatingStatus ? 'Mise à jour en cours...' : 'Confirmer le changement' }}
            </button>
          </div>
        </div>
      </div>
    }

    @if (showQrModal) {
      <app-qr-generator-modal
        [code]="qrModalCode"
        [title]="qrModalTitle"
        [familyName]="qrModalFamilyName"
        [subFamilyName]="qrModalSubFamilyName"
        [subtitle]="qrModalSubtitle"
        entityType="Lot"
        prefix="LOT"
        [allowEditCode]="false"
        (closed)="showQrModal = false"
      ></app-qr-generator-modal>
    }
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

    /* Confirmation Modal Styling */
    .modal-confirm-card {
      max-width: 620px;
      padding: 32px 34px;
      border-radius: 12px;
    }
    .modal-header-icon-title {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .status-icon {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .icon-active {
      background: #ecfdf5;
      color: #059669;
    }
    .icon-quarantine {
      background: #f5f3ff;
      color: #7c3aed;
    }
    .icon-recalled {
      background: #fef2f2;
      color: #dc2626;
    }
    .icon-exhausted {
      background: #fffbeb;
      color: #d97706;
    }
    .modal-title {
      font-size: 1.3rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0;
    }
    .modal-subtitle {
      font-size: 0.875rem;
      color: #64748b;
      margin: 4px 0 0 0;
    }
    .lot-info-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 16px 20px;
      margin-bottom: 20px;
    }
    .info-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 0;
      font-size: 0.9375rem;
      border-bottom: 1px dashed #e2e8f0;
    }
    .info-row:last-child {
      border-bottom: none;
      padding-bottom: 0;
    }
    .info-label {
      color: #64748b;
      font-weight: 500;
    }
    .info-value {
      font-size: 0.975rem;
      color: #0f172a;
    }
    .status-transition {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .badge-lg {
      padding: 6px 14px;
      font-size: 0.8125rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      border-radius: 6px;
    }
    .transition-arrow {
      font-size: 1.25rem;
      font-weight: 700;
      color: #94a3b8;
    }

    /* Consequence Callout Box */
    .consequence-box {
      display: block;
      padding: 16px 20px;
      border-radius: 10px;
      border: 1px solid;
      margin-top: 4px;
    }
    .consequence-header {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 700;
      font-size: 0.9375rem;
      margin-bottom: 8px;
    }
    .consequence-text {
      font-size: 0.875rem;
      line-height: 1.6;
      margin: 0;
    }

    /* Consequence Themes */
    .consequence-quarantine {
      background-color: #faf5ff;
      border-color: #e9d5ff;
      color: #581c87;
    }
    .consequence-quarantine .consequence-header {
      color: #6b21a8;
    }
    .consequence-quarantine strong {
      color: #4c1d95;
    }

    .consequence-recalled {
      background-color: #fef2f2;
      border-color: #fecaca;
      color: #991b1b;
    }
    .consequence-recalled .consequence-header {
      color: #b91c1c;
    }
    .consequence-recalled strong {
      color: #7f1d1d;
    }

    .consequence-exhausted {
      background-color: #fffbeb;
      border-color: #fde68a;
      color: #92400e;
    }
    .consequence-exhausted .consequence-header {
      color: #b45309;
    }

    .consequence-active {
      background-color: #f0fdf4;
      border-color: #bbf7d0;
      color: #166534;
    }
    .consequence-active .consequence-header {
      color: #15803d;
    }
    .consequence-active strong {
      color: #14532d;
    }

    .btn-modal-action {
      padding: 10px 22px;
      font-size: 0.9375rem;
      font-weight: 600;
      border-radius: 8px;
    }
    .btn-purple {
      background-color: #7c3aed;
      color: #ffffff;
      border: 1px solid #7c3aed;
    }
    .btn-purple:hover {
      background-color: #6d28d9;
    }
  `]
})
export class BatchListComponent implements OnInit {
  batches: Batch[] = [];
  loading = false;
  currentFilter: 'ALL' | 'EXPIRING' | 'EXPIRED' = 'ALL';

  // Backdrop Modal confirmation state
  showStatusModal = false;
  selectedBatchForStatusChange: Batch | null = null;
  targetStatus: BatchStatus | null = null;
  previousSelectElement: HTMLSelectElement | null = null;
  updatingStatus = false;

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

  onSelectStatus(batch: Batch, event: Event): void {
    const target = event.target as HTMLSelectElement;
    const newStatus = target.value as BatchStatus;
    if (!newStatus || newStatus === (batch.status || 'ACTIVE')) return;

    this.selectedBatchForStatusChange = batch;
    this.targetStatus = newStatus;
    this.previousSelectElement = target;
    this.showStatusModal = true;
  }

  cancelStatusChange(): void {
    if (this.previousSelectElement && this.selectedBatchForStatusChange) {
      this.previousSelectElement.value = this.selectedBatchForStatusChange.status || 'ACTIVE';
    }
    this.showStatusModal = false;
    this.selectedBatchForStatusChange = null;
    this.targetStatus = null;
    this.previousSelectElement = null;
  }

  confirmStatusChange(): void {
    if (!this.selectedBatchForStatusChange || !this.targetStatus) return;
    this.updatingStatus = true;
    const batch = this.selectedBatchForStatusChange;
    const newStatus = this.targetStatus;

    this.batchService.updateStatus(batch.id, newStatus).subscribe({
      next: (res) => {
        this.updatingStatus = false;
        this.showStatusModal = false;
        if (res.success) {
          batch.status = res.data.status;
          this.toastService.success(`Statut du lot ${batch.batchNumber} changé vers ${this.formatBatchStatus(res.data.status)} avec succès.`);
        }
        this.selectedBatchForStatusChange = null;
        this.targetStatus = null;
        this.previousSelectElement = null;
        this.loadBatches();
      },
      error: (err) => {
        this.updatingStatus = false;
        this.toastService.error(err.error?.message || 'Erreur lors du changement de statut');
        this.cancelStatusChange();
      }
    });
  }

  getStatusIconClass(status: BatchStatus): string {
    switch (status) {
      case 'QUARANTINE': return 'icon-quarantine';
      case 'RECALLED': return 'icon-recalled';
      case 'EXHAUSTED': return 'icon-exhausted';
      case 'ACTIVE': return 'icon-active';
      default: return 'icon-active';
    }
  }

  getConfirmBtnClass(status: BatchStatus): string {
    switch (status) {
      case 'RECALLED': return 'btn-danger';
      case 'QUARANTINE': return 'btn-purple';
      case 'EXHAUSTED': return 'btn-warning';
      case 'ACTIVE': return 'btn-primary';
      default: return 'btn-primary';
    }
  }

  showQrModal = false;
  qrModalCode = '';
  qrModalTitle = '';
  qrModalFamilyName = '';
  qrModalSubFamilyName = '';
  qrModalSubtitle = '';

  openQrForBatch(b: Batch): void {
    this.qrModalCode = b.batchNumber;
    this.qrModalTitle = b.articleName || b.productName;
    this.qrModalFamilyName = b.familyName || '';
    this.qrModalSubFamilyName = b.subFamilyName || '';
    this.qrModalSubtitle = `Pér: ${b.expiryDate} · ${b.storageLocation || 'Zone Principale'}`;
    this.showQrModal = true;
  }
}

