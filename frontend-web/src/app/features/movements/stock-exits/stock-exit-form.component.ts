import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MovementService } from '../../../core/services/movement.service';
import { ArticleService } from '../../../core/services/article.service';
import { BatchService } from '../../../core/services/batch.service';
import { UserService } from '../../../core/services/user.service';
import { AuthService } from '../../../core/services/auth.service';
import { ApprovalService } from '../../../core/services/approval.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';
import { Article } from '../../../core/models/article.model';
import { Batch } from '../../../core/models/batch.model';
import { UserResponse, UserSummary } from '../../../core/models/auth.model';
import { ExitReason, PickingStrategy, StockExitRequest, StockExitResponse, StockExitItemRequest } from '../../../core/models/movement.model';
import { CodeScannerModalComponent } from '../../../shared/components/code-scanner-modal.component';

export interface StagedExitItem {
  id: string;
  articleId: string;
  articleName: string;
  articleCode: string;
  unitOfMeasure: string;
  batchId?: string;
  batchNumber?: string;
  storageLocation?: string;
  pickingStrategy?: PickingStrategy;
  pickingStrategyLabel?: string;
  quantity: number;
}

@Component({
  selector: 'app-stock-exit-form',
  standalone: true,
  imports: [CommonModule, FormsModule, CodeScannerModalComponent],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Sorties de Stock & Dispensations</h1>
        <p class="page-subtitle">Dispensations multi-articles vers les services, analyses contrôle qualité et sorties par lot</p>
      </div>
      <button class="btn btn-primary" (click)="showNewExitForm = !showNewExitForm">
        {{ showNewExitForm ? 'Masquer le Formulaire' : '+ Nouvelle Sortie / Dispensation' }}
      </button>
    </div>

    <!-- New Stock Exit Form -->
    @if (showNewExitForm) {
      <div class="card exit-card">
        <div class="flex-between mb-3">
          <h2 class="card-title">Enregistrer une Sortie de Stock (Bon de Sortie)</h2>
          @if (authService.isAdjoint()) {
            <span class="badge badge-warning">Workflow Adjoint : Soumis à validation Admin</span>
          }
        </div>

        <!--@if (authService.isAdjoint()) {
          <div class="adjoint-notice-banner mb-4">
            <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <div>
              <strong>Mode Adjoint :</strong> Cette sortie est enregistrée de manière <strong>temporaire</strong>. Un Administrateur doit la confirmer sous 24 heures. En l'absence de confirmation, la sortie deviendra <strong>invalide et annulée (VOID)</strong> et le stock sera intégralement restitué.
            </div>
          </div>
        }-->
        <br>

        <form (ngSubmit)="submitExit()">
          <!-- Header Information -->
          <div class="grid-3">
            <div class="form-group">
              <label class="form-label">Motif de la Sortie *</label>
              <select class="form-control" [(ngModel)]="request.reason" name="reason" (change)="onReasonChanged()" required>
                @for (r of exitReasons; track r.value) {
                  <option [value]="r.value">{{ r.label }}</option>
                }
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Collaborateur / Demandeur *</label>
              <select class="form-control" [(ngModel)]="request.responsibleEmployeeId" name="responsibleEmployeeId" required>
                <option value="" disabled>Sélectionner le collaborateur</option>
                @for (u of users; track u.id) {
                  <option [value]="u.id">{{ u.fullName }} ({{ formatRole(u.role) }})</option>
                }
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Référence du Bon de Sortie (Optionnel)</label>
              <input type="text" class="form-control" [(ngModel)]="request.reference" name="reference" placeholder="Génération automatique si vide" />
            </div>
          </div>

          <!-- Article & Batch Selection Box -->
          <div class="item-box">
            <div class="item-box-header">
              <div class="item-box-title">Ajout d'Articles à Déstocker</div>
              <button type="button" class="btn btn-secondary btn-sm" (click)="showScanner = true">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/></svg>
                Scanner Code-barres / QR
              </button>
            </div>

            <div class="grid-3">
              <div class="form-group">
                <label class="form-label">Article à Sortir *</label>
                <select class="form-control" [(ngModel)]="item.articleId" name="articleId" (change)="onArticleChanged()">
                  <option value="" disabled>Sélectionner l'article</option>
                  @for (a of articles; track a.id) {
                    <option [value]="a.id">{{ a.name }} ({{ a.articleCode || a.code }}) — Stock: {{ a.currentStock }} {{ a.unitOfMeasure }}</option>
                  }
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">Sélection du Lot</label>
                <select class="form-control" [(ngModel)]="item.batchId" name="batchId" (change)="onBatchChanged()">
                  <option value="">(Attribution Automatique) Selon la stratégie ci-dessous</option>
                  @for (b of availableBatches; track b.id) {
                    <option [value]="b.id">
                      Lot: {{ b.batchNumber }} · {{ b.storageLocation || 'Zone Principale' }} (Stock: {{ b.currentStock || b.currentQuantity }} · Pér: {{ b.expiryDate }})
                    </option>
                  }
                </select>
              </div>

              @if (!item.batchId) {
                <div class="form-group">
                  <label class="form-label">Règle d'Allocation Automatique *</label>
                  <select class="form-control" [(ngModel)]="item.pickingStrategy" name="pickingStrategy">
                    @for (s of pickingStrategies; track s.value) {
                      <option [value]="s.value">{{ s.label }}</option>
                    }
                  </select>
                  <div class="text-xs text-muted mt-1">{{ getStrategyDesc(item.pickingStrategy) }}</div>
                </div>
              }

              <div class="form-group">
                <label class="form-label">Quantité à Sortir *</label>
                <input
                  type="number"
                  step="0.001"
                  class="form-control"
                  [(ngModel)]="item.quantity"
                  name="quantity"
                  min="0.001"
                  [max]="maxAvailableQuantity"
                />
                <div class="stock-indicator-info">
                  Disponible max: <strong>{{ maxAvailableQuantity }}</strong> {{ selectedArticle?.unitOfMeasure || 'unités' }}
                </div>
              </div>
            </div>

            <div class="item-box-actions">
              <button
                type="button"
                class="btn btn-secondary btn-add-line"
                (click)="addStagedItem()"
                [disabled]="maxAvailableQuantity <= 0"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="12" y1="5" x2="12" y2="19"/>
                  <line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                Ajouter cet article au Bon de Sortie
              </button>
            </div>
            <br>

            <!-- Emplacement & Ordre de Sortie Recommandé (FEFO) -->
            @if (selectedArticle && availableBatches.length > 0) {
              <div class="picking-order-box mt-3">
                <div class="picking-order-header">
                  <span class="font-bold text-xs uppercase tracking-wider">
                    Emplacements & Ordre de Sortie (À prélever en premier)
                  </span>
                  <span class="text-xs text-muted">{{ availableBatches.length }} lot(s) disponible(s)</span>
                </div>
                <div class="picking-order-list">
                  @for (b of availableBatches; track b.id; let idx = $index) {
                    <div
                      class="picking-lot-row"
                      [class.picking-first]="idx === 0 && !item.batchId"
                      [class.picking-selected]="item.batchId === b.id"
                    >
                      <div class="picking-lot-left">
                        @if (idx === 0 && !item.batchId) {
                          <span class="badge badge-success">#1 À sortir en 1er</span>
                        } @else if (item.batchId === b.id) {
                          <span class="badge badge-purple">Lot sélectionné</span>
                        } @else {
                          <span class="badge badge-secondary">#{{ idx + 1 }}</span>
                        }
                        <span class="font-mono font-bold">{{ b.batchNumber }}</span>
                        <span class="badge badge-info">
                          📍 {{ b.storageLocation || 'Zone Principale' }}
                        </span>
                      </div>
                      <div class="picking-lot-right text-xs">
                        <span>Pér: <strong>{{ b.expiryDate }}</strong></span>
                        <span>Stock: <strong>{{ b.currentStock ?? b.currentQuantity }}</strong></span>
                      </div>
                    </div>
                  }
                </div>
              </div>
            }
          </div>

          <!-- Staged Exit Items Grid -->
          @if (stagedExitItems.length > 0) {
            <div class="staged-table-box mb-4">
              <div class="staged-table-header">
                <div class="staged-title-wrap">
                  <h3 class="staged-table-title">Articles dans cette sortie</h3>
                  <span class="badge badge-warning">{{ stagedExitItems.length }} ligne(s)</span>
                </div>
                <button
                  type="button"
                  class="btn-link-danger text-xs"
                  (click)="clearAllStaged()"
                >
                  Tout vider
                </button>
              </div>

              <div class="table-responsive">
                <table class="table staged-table">
                  <thead>
                    <tr>
                      <th style="width: 40px">#</th>
                      <th>Article</th>
                      <th>Attribution du Lot / Règle</th>
                      <th>Emplacement à Prélever</th>
                      <th class="text-right">Quantité à Sortir</th>
                      <th class="text-center" style="width: 60px">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (se of stagedExitItems; track se.id; let idx = $index) {
                      <tr>
                        <td>{{ idx + 1 }}</td>
                        <td>
                          <div class="font-bold">{{ se.articleName }}</div>
                          <div class="text-xs text-muted">{{ se.articleCode }}</div>
                        </td>
                        <td>
                          @if (se.batchId) {
                            <span class="badge badge-purple">Lot spécifique : {{ se.batchNumber }}</span>
                          } @else {
                            <span class="badge badge-secondary">{{ se.pickingStrategyLabel || se.pickingStrategy }}</span>
                          }
                        </td>
                        <td>
                          <span class="badge badge-info">{{ se.storageLocation || 'Zone Principale' }}</span>
                        </td>
                        <td class="text-right font-bold text-danger">
                          -{{ se.quantity }} {{ se.unitOfMeasure }}
                        </td>
                        <td class="text-center">
                          <button
                            type="button"
                            class="btn-icon btn-icon-delete"
                            (click)="removeStagedItem(se.id)"
                            title="Retirer cette ligne"
                          >
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                              <polyline points="3 6 5 6 21 6"/>
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            </svg>
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                  <tfoot>
                    <tr class="staged-summary-row">
                      <td colspan="4" class="text-right font-bold">Total Articles à Déstocker :</td>
                      <td class="text-right font-bold text-lg text-danger">-{{ totalExitQuantity }}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          }

          <div class="form-group">
            <label class="form-label">Observations / Détails du Service</label>
            <input type="text" class="form-control" [(ngModel)]="request.notes" name="notes" placeholder="ex: Dispensation au service Médecine Interne / QA" />
          </div>

          <div class="form-actions">
            <button
              type="submit"
              class="btn"
              [ngClass]="authService.isAdjoint() ? 'btn-primary' : 'btn-danger'"
              [disabled]="submitting"
            >
              {{
                submitting
                  ? 'Traitement en cours...'
                  : authService.isAdjoint()
                    ? stagedExitItems.length > 0
                      ? 'Soumettre pour validation Administrateur (' + stagedExitItems.length + ' article(s))'
                      : 'Soumettre pour validation Administrateur'
                    : stagedExitItems.length > 0
                      ? 'Valider & Déstocker (' + stagedExitItems.length + ' article(s))'
                      : 'Valider & Déstocker'
              }}
            </button>
          </div>
        </form>
      </div>
    }

    <!-- Exits History Table -->
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Historique des Sorties de Stock</h2>
        <span class="badge badge-warning">{{ exits.length }} sortie(s)</span>
      </div>

      <div class="table-responsive">
        <table class="table">
          <thead>
            <tr>
              <th>Référence</th>
              <th>Date & Heure</th>
              <th>Statut / Contrôle</th>
              <th>Motif</th>
              <th>Articles & Lots Sortis</th>
              <th>Collaborateur Demandeur</th>
              <th>Enregistré Par</th>
              <th>Observations</th>
            </tr>
          </thead>
          <tbody>
            @if (loadingExits) {
              <tr><td colspan="8" class="text-center py-4">Chargement de l'historique des sorties...</td></tr>
            } @else if (exits.length === 0) {
              <tr><td colspan="8" class="text-center py-4 text-muted">Aucune sortie de stock enregistrée pour le moment.</td></tr>
            } @else {
              @for (exit of exits; track exit.id) {
                <tr [class.row-temporary]="exit.status === 'PENDING'" [class.row-void]="exit.status === 'VOID' || exit.status === 'REJECTED'">
                  <td><span class="font-mono font-bold">{{ exit.reference }}</span></td>
                  <td>{{ exit.exitDate | date:'dd/MM/yyyy HH:mm' }}</td>
                  <td>
                    @if (exit.status === 'PENDING') {
                      <div class="status-action-cell">
                        <span class="badge badge-warning">TEMPORAIRE (En attente)</span>
                        @if (authService.isAdmin()) {
                          <div class="mt-1 flex-gap">
                            <button class="btn btn-xs btn-primary" (click)="quickApprove(exit)" title="Confirmer définitivement">Valider</button>
                            <button class="btn btn-xs btn-danger" (click)="quickReject(exit)" title="Refuser et restituer le stock">Void</button>
                          </div>
                        }
                      </div>
                    } @else if (exit.status === 'VOID' || exit.status === 'REJECTED' || exit.status === 'EXPIRED') {
                      <span class="badge badge-danger">ANNULÉ (VOID)</span>
                    } @else {
                      <span class="badge badge-success">CONFIRMÉ</span>
                    }
                  </td>
                  <td><span class="badge badge-info">{{ exit.reason }}</span></td>
                  <td>
                    @for (it of exit.items; track it.id) {
                      <div class="exit-item-badge">
                        <strong>{{ it.articleName || it.productName }}</strong> (Lot: {{ it.batchNumber }})
                        @if (it.warehouseName || it.rowName) {
                          <span class="badge badge-info ml-1">{{ it.warehouseName }}{{ it.rowName ? ' · ' + it.rowName : '' }}</span>
                        }
                        <span class="badge badge-danger ml-2">-{{ it.quantity }}</span>
                        @if (it.pickingStrategy) {
                          <span class="badge badge-secondary ml-1">{{ it.pickingStrategy }}</span>
                        }
                      </div>
                    }
                  </td>
                  <td>{{ exit.responsibleEmployeeName }}</td>
                  <td>{{ exit.recordedByName }}</td>
                  <td class="text-muted text-xs">{{ exit.notes || '—' }}</td>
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
  styles: [`
    .exit-card {
      margin-bottom: 24px;
      border-top: 4px solid var(--danger);
    }
    .grid-3 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
    }
    .item-box {
      background: #f8fafc;
      border: 1px solid var(--border-color);
      border-radius: var(--radius-sm);
      padding: 16px;
      margin: 16px 0;
    }
    .item-box-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }
    .item-box-title {
      font-size: 0.8125rem;
      font-weight: 700;
      color: #b91c1c;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .item-box-actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 14px;
    }
    .btn-add-line {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-weight: 600;
      background: #fee2e2;
      color: #991b1b;
      border: 1px solid #fecaca;
    }
    .btn-add-line:hover {
      background: #fecaca;
    }
    .staged-table-box {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 16px;
      margin-top: 20px;
      margin-bottom: 20px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
    }
    .staged-table-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }
    .staged-title-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .staged-table-title {
      font-size: 1rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0;
    }
    .staged-table th {
      font-size: 0.75rem;
      text-transform: uppercase;
      color: #64748b;
      background: #f8fafc;
    }
    .staged-summary-row {
      background-color: #f8fafc;
      border-top: 2px solid #cbd5e1;
    }
    .text-right {
      text-align: right;
    }
    .text-center {
      text-align: center;
    }
    .text-danger {
      color: #ef4444;
    }
    .text-lg {
      font-size: 1.0625rem;
    }
    .btn-link-danger {
      background: none;
      border: none;
      color: var(--danger, #ef4444);
      cursor: pointer;
      font-weight: 600;
      text-decoration: underline;
    }
    .stock-indicator-info {
      font-size: 0.8125rem;
      color: #475569;
      margin-top: 8px;
    }
    .form-actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
    }
    .exit-item-badge {
      font-size: 0.8125rem;
      margin-bottom: 4px;
    }
    .adjoint-notice-banner {
      display: flex;
      align-items: center;
      gap: 12px;
      background: #fef3c7;
      border: 1px solid #fde68a;
      border-radius: 6px;
      padding: 12px 16px;
      font-size: 0.8125rem;
      color: #92400e;
    }
    .flex-between {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .row-temporary {
      background-color: #fffbeb !important;
    }
    .row-void {
      opacity: 0.6;
      background-color: #fef2f2 !important;
    }
    .status-action-cell {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .flex-gap {
      display: flex;
      gap: 4px;
    }
    .btn-xs {
      padding: 2px 6px;
      font-size: 0.6875rem;
      border-radius: 4px;
    }
    .font-mono { font-family: monospace; }
    .font-bold { font-weight: 600; }
    .text-xs { font-size: 0.75rem; }
    .text-muted { color: var(--text-muted); }
    .text-center { text-align: center; }
    .py-4 { padding-top: 16px; padding-bottom: 16px; }
    .ml-2 { margin-left: 8px; }

    @media (max-width: 768px) {
      .grid-2, .grid-3 {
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

    /* Emplacement & Picking Order Preview */
    .picking-order-box {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 12px 14px;
    }
    .picking-order-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
      padding-bottom: 6px;
      border-bottom: 1px dashed #e2e8f0;
    }
    .picking-order-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .picking-lot-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding: 7px 10px;
      border-radius: 6px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
    }
    .picking-lot-row.picking-first {
      background: #f0fdf4;
      border-color: #86efac;
    }
    .picking-lot-row.picking-selected {
      background: #f5f3ff;
      border-color: #c4b5fd;
    }
    .picking-lot-left,
    .picking-lot-right {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
  `]
})
export class StockExitFormComponent implements OnInit {
  articles: Article[] = [];
  users: (UserResponse | UserSummary)[] = [];
  exits: StockExitResponse[] = [];
  availableBatches: Batch[] = [];

  showNewExitForm = true;
  showScanner = false;
  loadingExits = false;
  submitting = false;

  selectedArticle: Article | null = null;
  maxAvailableQuantity = 0;

  exitReasons: { value: ExitReason; label: string }[] = [
    { value: 'DISPENSING', label: 'Dispensation / Distribution aux services' },
    { value: 'LAB_ANALYSIS', label: 'Contrôle Qualité & Analyse Laboratoire' },
    { value: 'EXPIRED_DISPOSAL', label: 'Destruction / Rebut de produits périmés' },
    { value: 'DAMAGED_RETURN', label: 'Retour pour avarie / Non-conformité' },
    { value: 'INTERNAL_TRANSFER', label: 'Transfert vers entrepôt secondaire' },
    { value: 'OTHER', label: 'Autre motif interne' }
  ];

  pickingStrategies: { value: PickingStrategy; label: string; desc: string }[] = [
    { value: 'FEFO', label: 'FEFO (Premier Périmé, Premier Sorti)', desc: 'Standard pharmaceutique : déstocke en priorité les lots à péremption la plus proche' },
    { value: 'FIFO', label: 'FIFO (Premier Entré, Premier Sorti)', desc: 'Recommandé pour consommables, plastiques, verrerie et matériel non-périssable' },
    { value: 'SINGLE_BATCH', label: 'Mono-Lot (Anti-Morcellement)', desc: 'Exige que la totalité de la ligne provienne d\'un lot unique (évite de fragmenter)' },
    { value: 'CLEAN_SWEEP', label: 'Vidange d\'Entames (Batch Exhaustion)', desc: 'Pour les lots proches en péremption, vide en priorité les entames et petits reliquats' }
  ];

  request: StockExitRequest = {
    reason: 'DISPENSING',
    responsibleEmployeeId: '',
    reference: '',
    notes: '',
    items: []
  };

  item: {
    articleId: string;
    batchId: string;
    quantity: number;
    pickingStrategy: PickingStrategy;
  } = {
    articleId: '',
    batchId: '',
    quantity: 1,
    pickingStrategy: 'FEFO'
  };

  // Multi-item staged exits
  stagedExitItems: StagedExitItem[] = [];

  constructor(
    private movementService: MovementService,
    private articleService: ArticleService,
    private batchService: BatchService,
    private userService: UserService,
    public authService: AuthService,
    private approvalService: ApprovalService,
    private toastService: ToastService,
    private confirmDialogService: ConfirmDialogService
  ) {}

  ngOnInit(): void {
    this.loadArticles();
    this.loadUsers();
    this.loadExits();
  }

  get totalExitQuantity(): number {
    return this.stagedExitItems.reduce((acc, curr) => acc + (curr.quantity || 0), 0);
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

  loadArticles(): void {
    this.articleService.getAll(undefined, true).subscribe({
      next: (res) => {
        if (res.success) {
          this.articles = res.data;
          if (this.articles.length > 0 && !this.item.articleId) {
            this.item.articleId = this.articles[0].id;
            this.onArticleChanged();
          }
        }
      }
    });
  }

  loadUsers(): void {
    this.userService.getCollaborators().subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.users = res.data;
          const me = this.authService.getUser();
          const found = this.users.find((u) => u.id === me?.id);
          this.request.responsibleEmployeeId = found ? found.id : (this.users[0]?.id || '');
        }
      },
      error: () => {
        const me = this.authService.getUser();
        if (me) {
          this.users = [me];
          this.request.responsibleEmployeeId = me.id;
        }
      }
    });
  }

  loadExits(): void {
    this.loadingExits = true;
    this.movementService.getAllExits().subscribe({
      next: (res) => {
        this.loadingExits = false;
        if (res.success) this.exits = res.data;
      },
      error: () => { this.loadingExits = false; }
    });
  }

  getStrategyDesc(strat: PickingStrategy): string {
    const found = this.pickingStrategies.find((s) => s.value === strat);
    return found ? found.desc : '';
  }

  onReasonChanged(): void {
    if (this.selectedArticle) {
      this.loadBatchesForSelectedArticle();
    }
  }

  loadBatchesForSelectedArticle(): void {
    if (!this.selectedArticle) return;
    const isDisposal = this.request.reason === 'EXPIRED_DISPOSAL';
    this.batchService.getFefoBatches(this.selectedArticle.id, isDisposal).subscribe({
      next: (res) => {
        if (res.success) this.availableBatches = res.data;
      }
    });
  }

  onArticleChanged(): void {
    this.selectedArticle = this.articles.find((a) => a.id === this.item.articleId) || null;
    this.item.batchId = '';

    if (this.selectedArticle) {
      this.maxAvailableQuantity = this.selectedArticle.currentStock;
      // Auto-adapt picking strategy based on article nature
      if (this.selectedArticle.perishable === false) {
        this.item.pickingStrategy = 'FIFO';
      } else if (this.selectedArticle.defaultPickingStrategy) {
        this.item.pickingStrategy = this.selectedArticle.defaultPickingStrategy;
      } else {
        this.item.pickingStrategy = 'FEFO';
      }
      this.loadBatchesForSelectedArticle();
    } else {
      this.maxAvailableQuantity = 0;
      this.availableBatches = [];
    }
  }

  onCodeScanned(scannedCode: string): void {
    this.showScanner = false;
    const found = this.articles.find(
      (a) => (a.articleCode || a.code || '').toLowerCase() === scannedCode.trim().toLowerCase()
    );
    if (found) {
      this.item.articleId = found.id;
      this.onArticleChanged();
      this.toastService.info(`Article "${found.name}" scanné et sélectionné.`);
    } else {
      this.toastService.warning(`Article avec le code '${scannedCode}' non trouvé dans le catalogue.`);
    }
  }

  onBatchChanged(): void {
    if (this.item.batchId) {
      const selectedBatch = this.availableBatches.find((b) => b.id === this.item.batchId);
      this.maxAvailableQuantity = selectedBatch ? (selectedBatch.currentStock ?? selectedBatch.currentQuantity) : 0;
    } else if (this.selectedArticle) {
      this.maxAvailableQuantity = this.selectedArticle.currentStock;
    }
  }

  // --- Multi-Item Staging Logic for Exit ---

  addStagedItem(): boolean {
    if (!this.item.articleId || !this.selectedArticle || this.item.quantity <= 0) {
      this.toastService.warning('Veuillez sélectionner un article et une quantité valide (> 0).');
      return false;
    }

    // Calculate how much has already been staged for this article / batch
    const alreadyStaged = this.stagedExitItems
      .filter((se) => se.articleId === this.item.articleId && (!this.item.batchId || se.batchId === this.item.batchId))
      .reduce((sum, se) => sum + se.quantity, 0);

    const remainingAvailable = this.maxAvailableQuantity - alreadyStaged;
    if (this.item.quantity > remainingAvailable) {
      this.toastService.error(
        `La quantité demandée (${this.item.quantity}) dépasse le stock disponible restant (${remainingAvailable} ${this.selectedArticle.unitOfMeasure}).`,
      );
      return false;
    }

    const selectedBatch = this.item.batchId
      ? this.availableBatches.find((b) => b.id === this.item.batchId)
      : null;

    const stratObj = this.pickingStrategies.find((s) => s.value === this.item.pickingStrategy);

    const staged: StagedExitItem = {
      id: 'exit-staged-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
      articleId: this.selectedArticle.id,
      articleName: this.selectedArticle.name,
      articleCode: this.selectedArticle.articleCode || this.selectedArticle.code || '',
      unitOfMeasure: this.selectedArticle.unitOfMeasure || 'unités',
      batchId: this.item.batchId || undefined,
      batchNumber: selectedBatch ? selectedBatch.batchNumber : undefined,
      storageLocation: selectedBatch
        ? (selectedBatch.storageLocation || 'Zone Principale')
        : this.computeRecommendedLocations(Number(this.item.quantity)),
      pickingStrategy: !this.item.batchId ? this.item.pickingStrategy : undefined,
      pickingStrategyLabel: stratObj ? stratObj.label : undefined,
      quantity: Number(this.item.quantity),
    };

    this.stagedExitItems.push(staged);
    this.toastService.success(
      `Ligne ajoutée : ${staged.articleName} (-${staged.quantity} ${staged.unitOfMeasure}).`,
    );

    // Reset line quantity for next item
    this.item.quantity = 1;
    this.item.batchId = '';
    this.onBatchChanged();
    return true;
  }

  removeStagedItem(id: string): void {
    this.stagedExitItems = this.stagedExitItems.filter((i) => i.id !== id);
    this.toastService.info('Ligne retirée du Bon de Sortie.');
  }

  private computeRecommendedLocations(requestedQty: number): string {
    if (!this.availableBatches || this.availableBatches.length === 0) {
      return 'Zone Principale';
    }
    let remaining = requestedQty;
    const parts: string[] = [];
    for (const b of this.availableBatches) {
      if (remaining <= 0) break;
      const avail = b.currentStock ?? b.currentQuantity ?? 0;
      if (avail <= 0) continue;
      const loc = b.storageLocation || 'Zone Principale';
      parts.push(`${loc} (Lot ${b.batchNumber})`);
      remaining -= avail;
    }
    return parts.length > 0 ? parts.join(' -> ') : (this.availableBatches[0].storageLocation || 'Zone Principale');
  }

  clearAllStaged(): void {
    this.stagedExitItems = [];
    this.toastService.info('Liste des articles de sortie vidée.');
  }

  submitExit(): void {
    if (!this.request.responsibleEmployeeId) {
      this.toastService.warning('Veuillez sélectionner le collaborateur demandeur.');
      return;
    }

    // Auto-stage single pending item if table is empty
    if (this.stagedExitItems.length === 0) {
      if (
        this.item.articleId &&
        this.selectedArticle &&
        this.item.quantity > 0 &&
        this.item.quantity <= this.maxAvailableQuantity
      ) {
        this.addStagedItem();
      } else {
        this.toastService.warning(
          'Veuillez ajouter au moins un article à la sortie via le bouton "Ajouter cet article".',
        );
        return;
      }
    }

    this.submitting = true;
    const payloadItems: StockExitItemRequest[] = this.stagedExitItems.map((se) => ({
      articleId: se.articleId,
      productId: se.articleId,
      batchId: se.batchId || undefined,
      quantity: se.quantity,
      pickingStrategy: se.pickingStrategy || undefined,
    }));

    const payload: StockExitRequest = {
      reason: this.request.reason,
      responsibleEmployeeId: this.request.responsibleEmployeeId,
      reference: this.request.reference?.trim() || undefined,
      notes: this.request.notes,
      items: payloadItems,
    };

    this.movementService.createExit(payload).subscribe({
      next: (res) => {
        this.submitting = false;
        if (res.success) {
          const isTemp = res.data.isTemporary || res.data.status === 'PENDING';
          const itemsCount = res.data.items?.length || payloadItems.length;
          if (isTemp) {
            this.toastService.warning(
              `Sortie ${res.data.reference} (${itemsCount} article(s)) créée à titre TEMPORAIRE (soumise à confirmation Admin).`,
            );
          } else {
            this.toastService.success(
              `Sortie de stock ${res.data.reference} (${itemsCount} article(s)) confirmée et décaissée avec succès !`,
            );
          }
          this.request.reference = '';
          this.request.notes = '';
          this.stagedExitItems = [];
          this.loadArticles();
          this.loadExits();
        }
      },
      error: (err) => {
        this.submitting = false;
        this.toastService.error(err.error?.message || 'Erreur lors de la sortie de stock');
      }
    });
  }

  quickApprove(exit: StockExitResponse): void {
    this.confirmDialogService.confirm({
      title: 'Validation Définitive de Sortie',
      message: `Êtes-vous certain de vouloir confirmer définitivement la sortie de stock ${exit.reference} ?`,
      itemDetails: {
        name: `Référence : ${exit.reference}`,
        code: `Motif : ${exit.reason}`,
        subtitle: `Enregistré par : ${exit.recordedByName}`
      },
      consequence: 'Cette sortie sera approuvée et le déstockage des articles sera définitivement validé.',
      type: 'info',
      confirmText: 'Confirmer la sortie',
      cancelText: 'Annuler'
    }).then((confirmed) => {
      if (confirmed) {
        this.approvalService.getAll().subscribe({
          next: (res) => {
            if (res.success) {
              const req = res.data.find(r => r.entityId === exit.id && r.status === 'PENDING');
              if (req) {
                this.approvalService.approve(req.id, 'Confirmé via journal de sorties').subscribe({
                  next: () => {
                    this.toastService.success(`Sortie ${exit.reference} confirmée définitivement.`);
                    this.loadExits();
                    this.loadArticles();
                  },
                  error: (err) => this.toastService.error(err.error?.message || 'Erreur lors de la validation')
                });
              } else {
                this.toastService.warning('Demande d\'approbation correspondante non trouvée');
              }
            }
          }
        });
      }
    });
  }

  quickReject(exit: StockExitResponse): void {
    const reason = prompt(`Motif de refus / annulation pour ${exit.reference} :`);
    if (reason !== null) {
      this.approvalService.getAll().subscribe({
        next: (res) => {
          if (res.success) {
            const req = res.data.find(r => r.entityId === exit.id && r.status === 'PENDING');
            if (req) {
              this.approvalService.reject(req.id, reason || 'Rejeté par Admin').subscribe({
                next: () => {
                  this.toastService.warning(`Sortie ${exit.reference} annulée (Void).`);
                  this.loadExits();
                  this.loadArticles();
                },
                error: (err) => this.toastService.error(err.error?.message || 'Erreur lors du rejet')
              });
            } else {
              this.toastService.warning('Demande d\'approbation correspondante non trouvée');
            }
          }
        }
      });
    }
  }
}
