import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { ConfirmDialogType } from '../../core/models/confirm-dialog.model';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (dialogService.state().isOpen) {
      <div class="modal-backdrop" (click)="dialogService.handleCancel()">
        <div class="modal-card modal-confirm-card" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div class="modal-header-icon-title">
              <div class="dialog-icon" [ngClass]="'icon-' + (dialogService.state().type || 'danger')">
                @if (dialogService.state().type === 'danger') {
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                } @else if (dialogService.state().type === 'warning') {
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                } @else if (dialogService.state().type === 'success') {
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <polyline points="9 12 11 14 15 10" />
                  </svg>
                } @else {
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="16" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12.01" y2="8" />
                  </svg>
                }
              </div>
              <div>
                <h2 class="modal-title">{{ dialogService.state().title }}</h2>
              </div>
            </div>
            <button class="close-btn" (click)="dialogService.handleCancel()">&times;</button>
          </div>

          <div class="modal-body">
            <p class="dialog-message">{{ dialogService.state().message }}</p>

            @if (dialogService.state().itemDetails) {
              <div class="item-highlight-card">
                @if (dialogService.state().itemDetails?.name) {
                  <div class="item-name font-bold">{{ dialogService.state().itemDetails?.name }}</div>
                }
                @if (dialogService.state().itemDetails?.code) {
                  <div class="item-code text-xs font-mono font-bold">{{ dialogService.state().itemDetails?.code }}</div>
                }
                @if (dialogService.state().itemDetails?.subtitle) {
                  <div class="item-subtitle text-xs text-muted mt-1">{{ dialogService.state().itemDetails?.subtitle }}</div>
                }
                @if (dialogService.state().itemDetails?.extra) {
                  <div class="item-extra text-xs text-muted mt-1">{{ dialogService.state().itemDetails?.extra }}</div>
                }
              </div>
            }

            @if (dialogService.state().consequence) {
              <div class="consequence-callout" [ngClass]="'consequence-' + (dialogService.state().type || 'danger')">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <span>{{ dialogService.state().consequence }}</span>
              </div>
            }
          </div>

          <div class="modal-footer">
            <button
              type="button"
              class="btn btn-secondary btn-dialog-action"
              (click)="dialogService.handleCancel()"
            >
              {{ dialogService.state().cancelText || 'Annuler' }}
            </button>
            <button
              type="button"
              class="btn btn-dialog-action"
              [ngClass]="getButtonClass(dialogService.state().type)"
              (click)="dialogService.handleConfirm()"
            >
              {{ dialogService.state().confirmText || 'Confirmer' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .modal-confirm-card {
      max-width: 580px;
      padding: 30px 32px;
      border-radius: 12px;
    }
    .modal-header-icon-title {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .dialog-icon {
      width: 46px;
      height: 46px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .icon-danger {
      background: #fef2f2;
      color: #dc2626;
    }
    .icon-warning {
      background: #fffbeb;
      color: #d97706;
    }
    .icon-success {
      background: #ecfdf5;
      color: #059669;
    }
    .icon-info {
      background: #eff6ff;
      color: #2563eb;
    }
    .modal-title {
      font-size: 1.25rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0;
    }
    .dialog-message {
      font-size: 0.9375rem;
      color: #334155;
      line-height: 1.6;
      margin: 0 0 16px 0;
    }
    .item-highlight-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 14px 18px;
      margin-bottom: 16px;
    }
    .item-name {
      font-size: 1rem;
      color: #0f172a;
    }
    .item-code {
      color: var(--primary);
      margin-top: 2px;
    }
    .consequence-callout {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 12px 16px;
      border-radius: 8px;
      font-size: 0.8125rem;
      line-height: 1.5;
      border: 1px solid;
    }
    .consequence-callout svg {
      flex-shrink: 0;
      margin-top: 1px;
    }
    .consequence-danger {
      background: #fef2f2;
      border-color: #fecaca;
      color: #991b1b;
    }
    .consequence-warning {
      background: #fffbeb;
      border-color: #fde68a;
      color: #92400e;
    }
    .consequence-info {
      background: #eff6ff;
      border-color: #bfdbfe;
      color: #1e40af;
    }
    .consequence-success {
      background: #f0fdf4;
      border-color: #bbf7d0;
      color: #166534;
    }
    .btn-dialog-action {
      padding: 9px 20px;
      font-size: 0.9375rem;
      font-weight: 600;
      border-radius: 8px;
    }
  `]
})
export class ConfirmDialogComponent {
  constructor(public dialogService: ConfirmDialogService) {}

  getButtonClass(type?: ConfirmDialogType): string {
    switch (type) {
      case 'danger': return 'btn-danger';
      case 'warning': return 'btn-warning';
      case 'success': return 'btn-primary';
      case 'info': return 'btn-primary';
      default: return 'btn-primary';
    }
  }
}

