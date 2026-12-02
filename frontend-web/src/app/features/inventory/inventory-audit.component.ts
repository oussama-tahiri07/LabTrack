import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InventoryService } from '../../core/services/inventory.service';
import { BatchService } from '../../core/services/batch.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { Batch } from '../../core/models/batch.model';
import { CodeScannerModalComponent } from '../../shared/components/code-scanner-modal.component';

interface AuditSessionEntry {
  batchId: string;
  batchNumber: string;
  articleName: string;
  articleCode: string;
  storageLocation: string;
  theoreticalQty: number;
  countedQty: number;
  delta: number;
  status: 'CONFORME' | 'CALIBRE';
  reason?: string;
  checkedAt: Date;
}

@Component({
  selector: 'app-inventory-audit',
  standalone: true,
  imports: [CommonModule, FormsModule, CodeScannerModalComponent],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Audit d'Inventaire & Réconciliation</h1>
        <p class="page-subtitle">
          Vérification physique par scan d'article et sélection de lot, contrôle par emplacement et calibration des écarts
        </p>
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" (click)="showScanner = true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 7V5a2 2 0 0 1 2-2h2" />
            <path d="M17 3h2a2 2 0 0 1 2 2v2" />
            <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
            <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
            <line x1="7" y1="12" x2="17" y2="12" />
          </svg>
          Scanner un Article pour Audit
        </button>
      </div>
    </div>

    <!-- ===================================================================== -->
    <!-- SECTION 1 : Barre de Scan & Filtre par Emplacement / Lot              -->
    <!-- ===================================================================== -->
    <div class="card mb-4 filter-card">
      <div class="audit-toolbar">
        <div class="toolbar-group flex-1">
          <label class="form-label text-xs">Code Article / N° de Lot / Désignation (Scan ou Douchette USB)</label>
          <div class="input-with-scan">
            <input
              type="text"
              class="form-control"
              [(ngModel)]="searchQuery"
              (ngModelChange)="onSearchChange()"
              (keyup.enter)="onQuickScanEnter()"
              placeholder="Scanner ou saisir un code article, nom ou N° de lot..."
            />
            <button type="button" class="btn btn-secondary" (click)="showScanner = true">
              Caméra
            </button>
            @if (searchQuery || selectedLocation) {
              <button type="button" class="btn btn-secondary" (click)="resetFilters()">
                Réinitialiser
              </button>
            }
          </div>
        </div>

        <div class="toolbar-group location-select-group">
          <label class="form-label text-xs">Filtrer par Emplacement (Lieu)</label>
          <select
            class="form-control"
            [(ngModel)]="selectedLocation"
            (ngModelChange)="applyFilters()"
          >
            <option value="">Tous les emplacements ({{ batches.length }} lots)</option>
            @for (loc of availableLocations; track loc) {
              <option [value]="loc">{{ loc }}</option>
            }
          </select>
        </div>
      </div>
    </div>

    <!-- ===================================================================== -->
    <!-- SECTION 2 : Panneau de Vérification & Calibration par Lot (Scan Actif) -->
    <!-- ===================================================================== -->
    @if (scannedTargetCode && matchedBatchesForScan.length > 0) {
      <div class="card mb-4 verify-panel">
        <div class="verify-panel-header">
          <div>
            <span class="badge badge-info">ARTICLE / CODE IDENTIFIÉ : {{ scannedTargetCode }}</span>
            <h2 class="verify-title">
              {{ matchedBatchesForScan[0].articleName || matchedBatchesForScan[0].productName }}
            </h2>
            <p class="text-xs text-muted">
              {{ matchedBatchesForScan.length }} lot(s) trouvé(s)
              @if (selectedLocation) {
                dans « {{ selectedLocation }} »
              }
              — Sélectionnez le lot physique à vérifier ci-dessous :
            </p>
          </div>
          <button type="button" class="close-btn" (click)="clearScannedPanel()">&times;</button>
        </div>

        <!-- Lot Selector Pills -->
        <div class="lot-selector-grid">
          @for (lot of matchedBatchesForScan; track lot.id) {
            <button
              type="button"
              class="lot-pill-card"
              [class.active]="activeAuditBatch?.id === lot.id"
              [class.verified]="isBatchVerifiedInSession(lot.id)"
              (click)="selectAuditBatch(lot)"
            >
              <div class="lot-pill-top">
                <span class="font-mono font-bold">{{ lot.batchNumber }}</span>
                @if (isBatchVerifiedInSession(lot.id)) {
                  <span class="badge badge-success">✓ Vérifié</span>
                }
              </div>
              <div class="lot-pill-meta">
                <span>{{ lot.storageLocation || 'Zone Principale' }}</span>
                <span>Pér: {{ lot.expiryDate }}</span>
              </div>
              <div class="lot-pill-qty">
                Théorique : <strong>{{ getBatchQty(lot) }}</strong> unités
              </div>
            </button>
          }
        </div>

        <!-- Active Lot Verification / Calibration Form -->
        @if (activeAuditBatch) {
          <div class="calibration-box">
            <div class="calibration-summary">
              <div>
                <div class="text-xs text-muted">Lot sélectionné</div>
                <div class="font-mono font-bold text-base">{{ activeAuditBatch.batchNumber }}</div>
              </div>
              <div>
                <div class="text-xs text-muted">Emplacement</div>
                <div class="font-bold">{{ activeAuditBatch.storageLocation || 'Zone Principale' }}</div>
              </div>
              <div>
                <div class="text-xs text-muted">Stock Théorique (Système)</div>
                <div class="font-bold text-base">{{ getBatchQty(activeAuditBatch) }} unités</div>
              </div>
              <div>
                <div class="text-xs text-muted">Écart détecté</div>
                <div>
                  @if (auditDelta === 0) {
                    <span class="badge badge-success">Conforme (0)</span>
                  } @else if (auditDelta > 0) {
                    <span class="badge badge-warning">Surplus (+{{ auditDelta }})</span>
                  } @else {
                    <span class="badge badge-danger">Manquant ({{ auditDelta }})</span>
                  }
                </div>
              </div>
            </div>

            <div class="calibration-inputs">
              <div class="form-group">
                <label class="form-label">Quantité Physique Comptée *</label>
                <div class="qty-stepper">
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    (click)="adjustCountedQty(-1)"
                    [disabled]="auditCountedQty <= 0"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    class="form-control qty-input"
                    [(ngModel)]="auditCountedQty"
                    min="0"
                  />
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    (click)="adjustCountedQty(1)"
                  >
                    +
                  </button>
                </div>
              </div>

              @if (auditDelta !== 0) {
                <div class="form-group flex-1">
                  <label class="form-label">Motif de Calibration (Obligatoire si écart) *</label>
                  <input
                    type="text"
                    class="form-control"
                    [(ngModel)]="auditReason"
                    placeholder="ex: Boîte endommagée, erreur de comptage précédent..."
                  />
                </div>
              }
            </div>

            <div class="calibration-actions">
              @if (auditDelta === 0) {
                <button
                  type="button"
                  class="btn btn-success"
                  (click)="markBatchAsVerified()"
                >
                  ✓ Confirmer Quantité Conforme (Aucune calibration requise)
                </button>
              } @else if (authService.isManagerOrAdmin()) {
                <button
                  type="button"
                  class="btn btn-primary"
                  (click)="calibrateActiveBatch()"
                  [disabled]="submitting || !auditReason.trim()"
                >
                  {{ submitting ? 'Calibration...' : 'Calibrer le Stock (' + (auditDelta > 0 ? '+' : '') + auditDelta + ')' }}
                </button>
              } @else {
                <span class="text-xs text-danger font-bold">
                  Écart détecté ({{ auditDelta }}). Seul un Manager ou Administrateur peut calibrer le stock.
                </span>
              }

              <button type="button" class="btn btn-secondary" (click)="showScanner = true">
                Scanner le Produit Suivant
              </button>
            </div>
          </div>
        }
      </div>
    } @else if (scannedTargetCode && matchedBatchesForScan.length === 0) {
      <div class="alert alert-warning mb-4">
        Aucun lot trouvé pour le code <strong>{{ scannedTargetCode }}</strong>
        @if (selectedLocation) {
          dans l'emplacement <strong>{{ selectedLocation }}</strong>
        }.
        <button type="button" class="btn btn-secondary btn-xs ml-2" (click)="clearScannedPanel()">
          Fermer
        </button>
      </div>
    }

    <!-- ===================================================================== -->
    <!-- SECTION 3 : Liste des Lots Vérifiés / Calibrés durant cette Session   -->
    <!-- ===================================================================== -->
    @if (sessionAuditLog.length > 0) {
      <div class="card mb-4">
        <div class="card-header">
          <div>
            <h2 class="card-title">Liste de Contrôle — Lots Vérifiés (Session en cours)</h2>
            <p class="text-xs text-muted">
              Suivi des articles scannés et vérifiés/calibrés pendant cet audit
            </p>
          </div>
          <div class="header-actions">
            <span class="badge badge-success">{{ sessionAuditLog.length }} lot(s) contrôlé(s)</span>
            <button type="button" class="btn btn-secondary btn-sm" (click)="clearSessionLog()">
              Vider la liste
            </button>
          </div>
        </div>

        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>Heure</th>
                <th>N° de Lot</th>
                <th>Article</th>
                <th>Emplacement</th>
                <th>Théorique</th>
                <th>Compté</th>
                <th>Écart</th>
                <th>Résultat</th>
              </tr>
            </thead>
            <tbody>
              @for (entry of sessionAuditLog; track entry.batchId) {
                <tr>
                  <td class="text-xs text-muted">{{ entry.checkedAt | date:'HH:mm:ss' }}</td>
                  <td><span class="font-mono font-bold">{{ entry.batchNumber }}</span></td>
                  <td>
                    <div class="font-bold">{{ entry.articleName }}</div>
                    <div class="text-xs text-muted">{{ entry.articleCode }}</div>
                  </td>
                  <td><span class="badge badge-info">{{ entry.storageLocation }}</span></td>
                  <td>{{ entry.theoreticalQty }}</td>
                  <td><strong>{{ entry.countedQty }}</strong></td>
                  <td>
                    <span
                      class="font-bold"
                      [class.text-success]="entry.delta === 0"
                      [class.text-danger]="entry.delta < 0"
                      [class.text-warning]="entry.delta > 0"
                    >
                      {{ entry.delta > 0 ? '+' + entry.delta : entry.delta }}
                    </span>
                  </td>
                  <td>
                    @if (entry.status === 'CONFORME') {
                      <span class="badge badge-success">✓ Conforme</span>
                    } @else {
                      <span class="badge badge-warning">⚙ Calibré</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }

    <!-- ===================================================================== -->
    <!-- SECTION 4 : Table Complète de Réconciliation des Stocks par Lot       -->
    <!-- ===================================================================== -->
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Table de Réconciliation des Stocks par Lot</h2>
        <span class="badge badge-info">{{ filteredBatches.length }} lot(s) affiché(s)</span>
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
              <th>Statut Audit</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @if (loading) {
              <tr><td colspan="7" class="text-center py-4">Chargement des lots pour audit...</td></tr>
            } @else if (filteredBatches.length === 0) {
              <tr><td colspan="7" class="text-center py-4 text-muted">Aucun lot ne correspond aux critères de recherche.</td></tr>
            } @else {
              @for (b of filteredBatches; track b.id) {
                <tr [class.row-verified]="isBatchVerifiedInSession(b.id)">
                  <td><span class="font-mono font-bold">{{ b.batchNumber }}</span></td>
                  <td>
                    <div class="font-bold">{{ b.articleName || b.productName }}</div>
                    <div class="text-xs text-muted">{{ b.articleCode || b.productCode }}</div>
                  </td>
                  <td><span class="badge badge-info">{{ b.storageLocation || 'Zone Principale' }}</span></td>
                  <td>{{ b.expiryDate }}</td>
                  <td><span class="font-bold text-base">{{ getBatchQty(b) }} unités</span></td>
                  <td>
                    @if (isBatchVerifiedInSession(b.id)) {
                      <span class="badge badge-success">✓ Vérifié (Session)</span>
                    } @else {
                      <span class="badge badge-secondary">{{ b.qualityStatus || b.status || 'CONFORME' }}</span>
                    }
                  </td>
                  <td>
                    <div class="action-buttons">
                      <button class="btn btn-secondary btn-sm" (click)="inspectBatch(b)">
                        Vérifier
                      </button>
                      @if (authService.isManagerOrAdmin()) {
                        <button class="btn btn-primary btn-sm" (click)="openReconcileModal(b)">
                          Ajuster / Calibrer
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

    <!-- Reconciliation Modal (Direct Manual Adjustment) -->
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
              <input type="text" class="form-control" [value]="getBatchQty(selectedBatch) + ' unités'" disabled />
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

    <!-- Barcode / QR Scanner Modal -->
    @if (showScanner) {
      <app-code-scanner-modal
        (codeScanned)="onArticleScanned($event)"
        (closed)="showScanner = false"
      ></app-code-scanner-modal>
    }
  `,
  styles: [`
    .header-actions {
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
    }
    .mb-4 { margin-bottom: 20px; }
    .ml-2 { margin-left: 8px; }
    .filter-card {
      padding: 16px 20px;
    }
    .audit-toolbar {
      display: flex;
      gap: 16px;
      align-items: flex-end;
      flex-wrap: wrap;
    }
    .toolbar-group {
      display: flex;
      flex-direction: column;
    }
    .flex-1 {
      flex: 1;
      min-width: 260px;
    }
    .location-select-group {
      min-width: 240px;
    }
    .input-with-scan {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .input-with-scan .form-control {
      flex: 1;
      min-width: 180px;
    }

    /* Verify Panel */
    .verify-panel {
      border: 2px solid var(--primary);
      padding: 18px 20px;
    }
    .verify-panel-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 14px;
    }
    .verify-title {
      font-size: 1.125rem;
      font-weight: 700;
      margin: 6px 0 2px;
      color: var(--text-main);
    }
    .lot-selector-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 10px;
      margin-bottom: 16px;
    }
    .lot-pill-card {
      text-align: left;
      background: #f8fafc;
      border: 1.5px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px 12px;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .lot-pill-card:hover {
      border-color: var(--primary);
      background: #f0fdfa;
    }
    .lot-pill-card.active {
      border-color: var(--primary);
      background: #ccfbf1;
      box-shadow: 0 0 0 2px rgba(13, 148, 136, 0.2);
    }
    .lot-pill-card.verified {
      border-left: 4px solid #16a34a;
    }
    .lot-pill-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      margin-bottom: 4px;
    }
    .lot-pill-meta {
      display: flex;
      justify-content: space-between;
      font-size: 0.72rem;
      color: var(--text-muted);
      margin-bottom: 4px;
    }
    .lot-pill-qty {
      font-size: 0.8125rem;
      color: var(--text-main);
    }

    .calibration-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 14px 16px;
    }
    .calibration-summary {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 12px;
      padding-bottom: 12px;
      border-bottom: 1px solid #e2e8f0;
      margin-bottom: 14px;
    }
    .calibration-inputs {
      display: flex;
      gap: 16px;
      flex-wrap: wrap;
      align-items: flex-end;
    }
    .qty-stepper {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .qty-input {
      width: 110px;
      text-align: center;
      font-weight: 700;
    }
    .calibration-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      align-items: center;
      margin-top: 12px;
    }

    .action-buttons {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .row-verified {
      background-color: #f0fdf4;
    }
    .alert-warning {
      background-color: var(--warning-bg, #fef3c7);
      color: var(--warning-text, #92400e);
      border: 1px solid #fde68a;
      padding: 12px 16px;
      border-radius: 8px;
      font-size: 0.875rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }
    .text-success { color: #15803d; }
    .text-danger { color: #dc2626; }
    .text-warning { color: #d97706; }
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
  filteredBatches: Batch[] = [];
  availableLocations: string[] = [];

  loading = false;
  submitting = false;

  // Search & Scan Audit State
  showScanner = false;
  searchQuery = '';
  selectedLocation = '';

  scannedTargetCode = '';
  matchedBatchesForScan: Batch[] = [];
  activeAuditBatch: Batch | null = null;
  auditCountedQty = 0;
  auditReason = '';

  sessionAuditLog: AuditSessionEntry[] = [];

  // Direct Modal Reconciliation State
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
        if (res.success) {
          this.batches = res.data;
          this.extractLocations();
          this.applyFilters();
          if (this.scannedTargetCode) {
            this.refreshScannedMatches();
          }
        }
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  private extractLocations(): void {
    const set = new Set<string>();
    for (const b of this.batches) {
      set.add(b.storageLocation || 'Zone Principale');
    }
    this.availableLocations = Array.from(set).sort();
  }

  getBatchQty(b: Batch): number {
    return b.currentStock !== undefined ? b.currentStock : b.currentQuantity;
  }

  get auditDelta(): number {
    if (!this.activeAuditBatch) return 0;
    return Number(this.auditCountedQty || 0) - this.getBatchQty(this.activeAuditBatch);
  }

  onSearchChange(): void {
    this.applyFilters();
  }

  onQuickScanEnter(): void {
    const q = this.searchQuery.trim();
    if (q) {
      this.onArticleScanned(q);
    }
  }

  applyFilters(): void {
    const q = this.searchQuery.trim().toLowerCase();
    this.filteredBatches = this.batches.filter((b) => {
      const loc = b.storageLocation || 'Zone Principale';
      if (this.selectedLocation && loc !== this.selectedLocation) {
        return false;
      }
      if (!q) return true;
      const artCode = (b.articleCode || b.productCode || '').toLowerCase();
      const artName = (b.articleName || b.productName || '').toLowerCase();
      const lotNum = (b.batchNumber || '').toLowerCase();
      return artCode.includes(q) || artName.includes(q) || lotNum.includes(q);
    });
  }

  resetFilters(): void {
    this.searchQuery = '';
    this.selectedLocation = '';
    this.clearScannedPanel();
    this.applyFilters();
  }

  onArticleScanned(code: string): void {
    this.showScanner = false;
    const clean = code.trim();
    if (!clean) return;

    this.searchQuery = clean;
    this.scannedTargetCode = clean;
    this.applyFilters();
    this.refreshScannedMatches();

    if (this.matchedBatchesForScan.length > 0) {
      this.toastService.info(`${this.matchedBatchesForScan.length} lot(s) trouvé(s) pour "${clean}".`);
    } else {
      this.toastService.warning(`Aucun lot trouvé pour "${clean}".`);
    }
  }

  private refreshScannedMatches(): void {
    const q = this.scannedTargetCode.trim().toLowerCase();
    this.matchedBatchesForScan = this.batches.filter((b) => {
      const loc = b.storageLocation || 'Zone Principale';
      if (this.selectedLocation && loc !== this.selectedLocation) {
        return false;
      }
      const artCode = (b.articleCode || b.productCode || '').toLowerCase();
      const artName = (b.articleName || b.productName || '').toLowerCase();
      const lotNum = (b.batchNumber || '').toLowerCase();
      return artCode === q || lotNum === q || artCode.includes(q) || artName.includes(q);
    });

    if (this.matchedBatchesForScan.length > 0) {
      const stillPresent = this.activeAuditBatch
        ? this.matchedBatchesForScan.find((b) => b.id === this.activeAuditBatch!.id)
        : undefined;
      this.selectAuditBatch(stillPresent || this.matchedBatchesForScan[0]);
    } else {
      this.activeAuditBatch = null;
    }
  }

  inspectBatch(b: Batch): void {
    this.scannedTargetCode = b.articleCode || b.productCode || b.batchNumber;
    this.searchQuery = this.scannedTargetCode;
    this.applyFilters();
    this.refreshScannedMatches();
    this.selectAuditBatch(b);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  selectAuditBatch(lot: Batch): void {
    this.activeAuditBatch = lot;
    this.auditCountedQty = this.getBatchQty(lot);
    this.auditReason = '';
  }

  adjustCountedQty(delta: number): void {
    const next = Number(this.auditCountedQty || 0) + delta;
    this.auditCountedQty = Math.max(0, next);
  }

  clearScannedPanel(): void {
    this.scannedTargetCode = '';
    this.matchedBatchesForScan = [];
    this.activeAuditBatch = null;
    this.auditReason = '';
  }

  markBatchAsVerified(): void {
    if (!this.activeAuditBatch) return;
    const b = this.activeAuditBatch;
    this.recordSessionAuditEntry(b, this.getBatchQty(b), 'CONFORME');
    this.toastService.success(`Lot ${b.batchNumber} confirmé conforme (${this.getBatchQty(b)} unités).`);
  }

  calibrateActiveBatch(): void {
    if (!this.activeAuditBatch) return;
    if (!this.auditReason.trim()) {
      this.toastService.warning('Veuillez préciser le motif de la calibration.');
      return;
    }

    const targetBatch = this.activeAuditBatch;
    const counted = Number(this.auditCountedQty);
    const reason = this.auditReason.trim();

    this.submitting = true;
    this.inventoryService.reconcileStock(targetBatch.id, counted, reason).subscribe({
      next: (res) => {
        this.submitting = false;
        if (res.success) {
          this.recordSessionAuditEntry(targetBatch, counted, 'CALIBRE', reason);
          this.toastService.success(`Lot ${targetBatch.batchNumber} calibré à ${counted} unités !`);
          this.auditReason = '';
          this.loadBatches();
        }
      },
      error: (err) => {
        this.submitting = false;
        this.toastService.error(err.error?.message || 'Erreur lors de la calibration du stock.');
      }
    });
  }

  private recordSessionAuditEntry(
    b: Batch,
    countedQty: number,
    status: 'CONFORME' | 'CALIBRE',
    reason?: string
  ): void {
    const theoreticalQty = this.getBatchQty(b);
    const entry: AuditSessionEntry = {
      batchId: b.id,
      batchNumber: b.batchNumber,
      articleName: b.articleName || b.productName,
      articleCode: b.articleCode || b.productCode,
      storageLocation: b.storageLocation || 'Zone Principale',
      theoreticalQty,
      countedQty,
      delta: countedQty - theoreticalQty,
      status,
      reason,
      checkedAt: new Date()
    };

    const existingIdx = this.sessionAuditLog.findIndex((e) => e.batchId === b.id);
    if (existingIdx !== -1) {
      this.sessionAuditLog[existingIdx] = entry;
    } else {
      this.sessionAuditLog = [entry, ...this.sessionAuditLog];
    }
  }

  isBatchVerifiedInSession(batchId: string): boolean {
    return this.sessionAuditLog.some((e) => e.batchId === batchId);
  }

  clearSessionLog(): void {
    this.sessionAuditLog = [];
  }

  openReconcileModal(b: Batch): void {
    this.selectedBatch = b;
    this.actualQuantity = this.getBatchQty(b);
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

    const targetBatch = this.selectedBatch;
    const counted = Number(this.actualQuantity);
    const reason = this.reconcileReason;

    this.submitting = true;
    this.inventoryService.reconcileStock(targetBatch.id, counted, reason).subscribe({
      next: (res) => {
        this.submitting = false;
        if (res.success) {
          this.recordSessionAuditEntry(targetBatch, counted, counted === this.getBatchQty(targetBatch) ? 'CONFORME' : 'CALIBRE', reason);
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
