import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApprovalService } from '../../core/services/approval.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ApprovalRequestResponse, ApprovalStatus } from '../../core/models/approval.model';

@Component({
  selector: 'app-approval-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Workflow de Validation & Approbations</h1>
        <p class="page-subtitle">
          Supervision des demandes temporaires émises par les Adjoints (Sorties de stock et opérations CRUD)
        </p>
      </div>
      <div class="header-actions">
        @if (authService.isAdmin()) {
          <button class="btn btn-secondary btn-sm" (click)="checkExpired()">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M12 2v4"/><path d="m4.93 4.93 2.83 2.83"/><path d="M2 12h4"/><path d="m4.93 19.07 2.83-2.83"/><path d="M12 22v-4"/><path d="m19.07 19.07-2.83-2.83"/><path d="M22 12h-4"/><path d="m19.07 4.93-2.83 2.83"/></svg>
            Vérifier Expirations
          </button>
        }
      </div>
    </div>

    <!-- Overview Banner 
    <div class="approval-info-banner">
      <div class="info-icon">
        <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none">
          <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
      </div>
      <div>
        <div class="info-title">Principe du Double Contrôle Pharmaceutique (4-Eyes Workflow)</div>
        <div class="info-desc">
          Les sorties et créations effectuées par les <strong>Adjoints</strong> sont provisionnées à titre <strong>temporaire</strong>.
          Si aucun <strong>Admin</strong> ni <strong>Super Admin</strong> ne confirme ou ne refuse la demande dans son délai de validité (24h), la demande devient <strong>invalide et son contenu est automatiquement annulé (VOID)</strong> avec restitution intégrale du stock.
        </div>
      </div>
    </div>-->

    <!-- Tabs Filter -->
    <div class="filter-tabs">
      <button class="tab-btn" [class.active]="currentTab === 'PENDING'" (click)="setTab('PENDING')">
        En attente de confirmation
        <span class="count-pill">{{ pendingCount }}</span>
      </button>
      <button class="tab-btn" [class.active]="currentTab === 'ALL'" (click)="setTab('ALL')">
        Toutes les demandes
      </button>
      @if (authService.isAdjoint()) {
        <button class="tab-btn" [class.active]="currentTab === 'MY'" (click)="setTab('MY')">
          Mes demandes
        </button>
      }
    </div>

    <!-- Requests List -->
    @if (loading) {
      <div class="card p-6 text-center text-muted">Chargement des demandes de validation...</div>
    } @else if (filteredRequests.length === 0) {
      <div class="card p-6 text-center empty-state">
        <svg viewBox="0 0 24 24" width="48" height="48" stroke="#94a3b8" stroke-width="1.5" fill="none"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
        <h3>Aucune demande {{ currentTab === 'PENDING' ? 'en attente de confirmation' : 'trouvée' }}</h3>
        <p class="text-muted">Toutes les opérations d'inventaire sont actuellement à jour et validées.</p>
      </div>
    } @else {
      <div class="requests-grid">
        @for (req of filteredRequests; track req.id) {
          <div class="card request-card" [class.border-pending]="req.status === 'PENDING'">
            <div class="request-header">
              <div>
                <span class="badge" [ngClass]="getTypeBadge(req.requestType)">{{ formatType(req.requestType) }}</span>
                <span class="badge ml-2" [ngClass]="getStatusBadge(req.status)">{{ formatStatus(req.status) }}</span>
              </div>
              <div class="request-time text-xs text-muted">
                Demandé le {{ req.requestedAt | date:'dd/MM/yyyy HH:mm' }}
              </div>
            </div>

            <div class="request-body">
              <h3 class="request-title">{{ req.title }}</h3>
              <p class="request-desc">{{ req.description }}</p>

              <div class="request-meta-grid">
                <div>
                  <span class="meta-label">Adjoint Demandeur :</span>
                  <strong class="meta-value">{{ req.requestedByName || req.requestedByUsername }}</strong>
                </div>
                <div>
                  <span class="meta-label">Expiration validité :</span>
                  <span class="meta-value font-mono" [class.text-danger]="req.status === 'PENDING' && isExpiringSoon(req.expiresAt)">
                    {{ req.expiresAt | date:'dd/MM/yyyy HH:mm' }}
                  </span>
                </div>
                @if (req.reviewedByName) {
                  <div>
                    <span class="meta-label">Revu par :</span>
                    <strong class="meta-value">{{ req.reviewedByName }}</strong>
                  </div>
                  <div>
                    <span class="meta-label">Date revue :</span>
                    <span class="meta-value">{{ req.reviewedAt | date:'dd/MM/yyyy HH:mm' }}</span>
                  </div>
                }
              </div>

              @if (req.reviewNotes) {
                <div class="review-notes-box">
                  <strong>Notes de révision :</strong> {{ req.reviewNotes }}
                </div>
              }
            </div>

            @if (req.status === 'PENDING' && authService.isAdmin()) {
              <div class="request-footer">
                <button class="btn btn-sm btn-danger" [disabled]="processingId === req.id" (click)="openReviewModal(req, 'REJECT')">
                  Refuser (Annuler / Void)
                </button>
                <button class="btn btn-sm btn-primary" [disabled]="processingId === req.id" (click)="openReviewModal(req, 'APPROVE')">
                  Confirmer & Valider
                </button>
              </div>
            } @else if ((req.status === 'EXPIRED' || req.status === 'VOID') && authService.isSuperAdmin()) {
              <div class="request-footer">
                <span class="text-xs text-muted">Délai 24h dépassé (Invalidé)</span>
                <button class="btn btn-sm btn-warning" [disabled]="processingId === req.id" (click)="openReviewModal(req, 'RE_APPROVE')">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                  Ré-accepter (Super Admin)
                </button>
              </div>
            }
          </div>
        }
      </div>
    }

    <!-- Action Confirmation Modal -->
    @if (showModal && selectedRequest) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">
              {{ reviewAction === 'APPROVE' ? 'Confirmer la demande' : (reviewAction === 'RE_APPROVE' ? 'Ré-accepter la demande expirée (Privilège Super Admin)' : 'Refuser et annuler (Void)') }}
            </h2>
            <button class="close-btn" (click)="closeModal()">&times;</button>
          </div>

          <div class="modal-body">
            <p>
              Êtes-vous sûr de vouloir
              <strong [class.text-danger]="reviewAction === 'REJECT'" [class.text-success]="reviewAction === 'APPROVE'" [class.text-warning]="reviewAction === 'RE_APPROVE'">
                {{ reviewAction === 'APPROVE' ? 'CONFIRMER' : (reviewAction === 'RE_APPROVE' ? 'RÉ-ACCEPTER EXCEPTIONNELLEMENT' : 'REFUSER (ANNULER)') }}
              </strong>
              cette opération :
            </p>
            <div class="card p-3 my-3 bg-light">
              <strong>{{ selectedRequest.title }}</strong>
              <div class="text-xs text-muted mt-1">{{ selectedRequest.description }}</div>
            </div>

            @if (reviewAction === 'REJECT') {
              <div class="alert alert-warning text-xs">
                En refusant cette demande, les articles provisionnés seront <strong>restitués immédiatement au stock balance</strong> et l'opération sera marquée définitivement comme <strong>ANNULÉE (VOID)</strong>.
              </div>
            } @else if (reviewAction === 'RE_APPROVE') {
              <div class="alert alert-warning text-xs">
                <strong>Privilège Super Admin :</strong> Cette demande avait dépassé le délai de 24 heures et avait été invalidée. En la ré-acceptant, <strong>la sortie de stock sera ré-exécutée et débitée à nouveau du stock disponible</strong>.
              </div>
            }

            <div class="form-group mt-3">
              <label class="form-label">Notes de validation / Motif (Optionnel)</label>
              <textarea
                class="form-control"
                rows="3"
                [(ngModel)]="reviewNotes"
                placeholder="Notes de révision ou motif de validation / ré-acceptation"
              ></textarea>
            </div>
          </div>

          <div class="modal-footer">
            <button class="btn btn-secondary" (click)="closeModal()">Annuler</button>
            <button
              class="btn"
              [ngClass]="reviewAction === 'APPROVE' ? 'btn-primary' : (reviewAction === 'RE_APPROVE' ? 'btn-warning' : 'btn-danger')"
              [disabled]="submitting"
              (click)="submitReview()"
            >
              {{ submitting ? 'Traitement...' : (reviewAction === 'APPROVE' ? 'Confirmer définitivement' : (reviewAction === 'RE_APPROVE' ? 'Ré-accepter Définitivement' : 'Refuser & Rendre Void')) }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .approval-info-banner {
      display: flex;
      align-items: flex-start;
      gap: 16px;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 8px;
      padding: 16px;
      margin-bottom: 24px;
    }
    .info-icon {
      color: #16a34a;
      flex-shrink: 0;
      margin-top: 2px;
    }
    .info-title {
      font-weight: 700;
      color: #15803d;
      font-size: 0.9375rem;
      margin-bottom: 4px;
    }
    .info-desc {
      font-size: 0.8438rem;
      color: #166534;
      line-height: 1.45;
    }
    .filter-tabs {
      display: flex;
      gap: 8px;
      border-bottom: 2px solid var(--border-color);
      margin-bottom: 20px;
    }
    .tab-btn {
      background: none;
      border: none;
      padding: 10px 16px;
      font-size: 0.875rem;
      font-weight: 600;
      color: #64748b;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
      border-bottom: 2px solid transparent;
      margin-bottom: -2px;
      transition: all 0.15s ease;
    }
    .tab-btn.active {
      color: var(--primary);
      border-bottom-color: var(--primary);
    }
    .count-pill {
      background: #fee2e2;
      color: #b91c1c;
      font-size: 0.75rem;
      padding: 2px 8px;
      border-radius: 12px;
      font-weight: 700;
    }
    .requests-grid {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .request-card {
      border: 1px solid var(--border-color);
      border-radius: 8px;
      padding: 20px;
      transition: box-shadow 0.15s ease;
    }
    .border-pending {
      border-left: 4px solid #f59e0b;
    }
    .request-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }
    .request-title {
      font-size: 1.0625rem;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .request-desc {
      font-size: 0.875rem;
      color: #475569;
      margin-bottom: 14px;
    }
    .request-meta-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 12px;
      background: #f8fafc;
      padding: 12px 14px;
      border-radius: 6px;
      font-size: 0.8125rem;
    }
    .meta-label {
      color: #64748b;
      margin-right: 6px;
    }
    .meta-value {
      color: #1e293b;
    }
    .review-notes-box {
      margin-top: 12px;
      padding: 10px 12px;
      background: #fffbeb;
      border-left: 3px solid #f59e0b;
      font-size: 0.8125rem;
      color: #92400e;
      border-radius: 0 4px 4px 0;
    }
    .request-footer {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 16px;
      padding-top: 14px;
      border-top: 1px dashed var(--border-color);
    }
    .empty-state {
      padding: 60px 20px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }
    .ml-2 { margin-left: 8px; }
    .my-3 { margin-top: 12px; margin-bottom: 12px; }
    .p-3 { padding: 12px; }
    .p-6 { padding: 32px; }
    .bg-light { background: #f8fafc; }
    .text-success { color: #16a34a; }
    .font-mono { font-family: monospace; }

    @media (max-width: 768px) {
      .filter-tabs {
        overflow-x: auto;
        white-space: nowrap;
        -webkit-overflow-scrolling: touch;
        padding-bottom: 4px;
      }
      .tab-btn {
        padding: 8px 12px;
        font-size: 0.8125rem;
      }
      .request-header {
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
      }
      .request-footer {
        flex-direction: column;
        gap: 8px;
      }
      .request-footer .btn {
        width: 100%;
        justify-content: center;
      }
      .request-meta-grid {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class ApprovalListComponent implements OnInit {
  requests: ApprovalRequestResponse[] = [];
  pendingCount = 0;
  loading = false;
  currentTab: 'PENDING' | 'ALL' | 'MY' = 'PENDING';

  showModal = false;
  selectedRequest: ApprovalRequestResponse | null = null;
  reviewAction: 'APPROVE' | 'REJECT' | 'RE_APPROVE' = 'APPROVE';
  reviewNotes = '';
  submitting = false;
  processingId: string | null = null;

  constructor(
    public approvalService: ApprovalService,
    public authService: AuthService,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    this.loadRequests();
    this.refreshPendingCount();
  }

  loadRequests(): void {
    this.loading = true;
    if (this.currentTab === 'MY') {
      this.approvalService.getMyRequests().subscribe({
        next: (res) => {
          this.loading = false;
          if (res.success) this.requests = res.data;
        },
        error: () => { this.loading = false; }
      });
    } else {
      this.approvalService.getAll().subscribe({
        next: (res) => {
          this.loading = false;
          if (res.success) this.requests = res.data;
        },
        error: () => { this.loading = false; }
      });
    }
  }

  refreshPendingCount(): void {
    if (this.authService.isAdmin()) {
      this.approvalService.countPending().subscribe({
        next: (res) => {
          if (res.success) this.pendingCount = res.data.count;
        }
      });
    }
  }

  setTab(tab: 'PENDING' | 'ALL' | 'MY'): void {
    this.currentTab = tab;
    this.loadRequests();
  }

  get filteredRequests(): ApprovalRequestResponse[] {
    if (this.currentTab === 'PENDING') {
      return this.requests.filter(r => r.status === 'PENDING');
    }
    return this.requests;
  }

  formatType(type: string): string {
    switch (type) {
      case 'STOCK_EXIT': return 'Sortie de Stock';
      case 'STOCK_ENTRY': return 'Entrée de Stock';
      case 'ARTICLE_CREATE': return 'Création Article';
      case 'ARTICLE_UPDATE': return 'Modification Article';
      case 'ARTICLE_DELETE': return 'Suppression Article';
      default: return type;
    }
  }

  getTypeBadge(type: string): string {
    switch (type) {
      case 'STOCK_EXIT': return 'badge-danger';
      case 'STOCK_ENTRY': return 'badge-success';
      default: return 'badge-info';
    }
  }

  formatStatus(status: ApprovalStatus): string {
    switch (status) {
      case 'PENDING': return 'Temporaire (En attente)';
      case 'APPROVED': return 'Confirmé (Validé)';
      case 'REJECTED': return 'Refusé (Void)';
      case 'EXPIRED': return 'Expiré (Void)';
      case 'VOID': return 'Annulé (Void)';
      default: return status;
    }
  }

  getStatusBadge(status: ApprovalStatus): string {
    switch (status) {
      case 'PENDING': return 'badge-warning';
      case 'APPROVED': return 'badge-success';
      case 'REJECTED':
      case 'EXPIRED':
      case 'VOID': return 'badge-danger';
      default: return 'badge-secondary';
    }
  }

  isExpiringSoon(expiresAtStr: string): boolean {
    if (!expiresAtStr) return false;
    const diff = new Date(expiresAtStr).getTime() - new Date().getTime();
    return diff < 4 * 3600 * 1000; // less than 4 hours remaining
  }

  openReviewModal(req: ApprovalRequestResponse, action: 'APPROVE' | 'REJECT' | 'RE_APPROVE'): void {
    this.selectedRequest = req;
    this.reviewAction = action;
    this.reviewNotes = '';
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
    this.selectedRequest = null;
  }

  submitReview(): void {
    if (!this.selectedRequest) return;
    this.submitting = true;
    const reqId = this.selectedRequest.id;

    let obs;
    if (this.reviewAction === 'APPROVE') {
      obs = this.approvalService.approve(reqId, this.reviewNotes);
    } else if (this.reviewAction === 'RE_APPROVE') {
      obs = this.approvalService.reApprove(reqId, this.reviewNotes);
    } else {
      obs = this.approvalService.reject(reqId, this.reviewNotes);
    }

    obs.subscribe({
      next: (res) => {
        this.submitting = false;
        if (res.success) {
          if (this.reviewAction === 'APPROVE') {
            this.toastService.success('Demande confirmée et validée avec succès.');
          } else if (this.reviewAction === 'RE_APPROVE') {
            this.toastService.success('Demande ré-acceptée avec succès par le Super Admin.');
          } else {
            this.toastService.warning('Demande refusée et annulée (Void).');
          }
          this.closeModal();
          this.loadRequests();
          this.refreshPendingCount();
        }
      },
      error: (err) => {
        this.submitting = false;
        this.toastService.error(err.error?.message || 'Erreur lors du traitement de la validation');
      }
    });
  }

  checkExpired(): void {
    this.approvalService.checkExpired().subscribe({
      next: () => {
        this.toastService.info('Vérification des expirations terminée.');
        this.loadRequests();
        this.refreshPendingCount();
      },
      error: (err) => {
        this.toastService.error(err.error?.message || 'Erreur lors de la vérification.');
      }
    });
  }
}
