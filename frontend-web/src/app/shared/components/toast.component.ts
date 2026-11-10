import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';
import { Toast } from '../../core/models/toast.model';

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-container" *ngIf="toastService.toasts().length > 0">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast-card" [ngClass]="'toast-' + toast.type" (click)="dismiss(toast.id)">
          <div class="toast-icon-wrapper">
            @switch (toast.type) {
              @case ('success') {
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
              }
              @case ('error') {
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="15" y1="9" x2="9" y2="15"></line>
                  <line x1="9" y1="9" x2="15" y2="15"></line>
                </svg>
              }
              @case ('warning') {
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path>
                  <line x1="12" y1="9" x2="12" y2="13"></line>
                  <line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
              }
              @default {
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="16" x2="12" y2="12"></line>
                  <line x1="12" y1="8" x2="12.01" y2="8"></line>
                </svg>
              }
            }
          </div>

          <div class="toast-content">
            @if (toast.title) {
              <div class="toast-title">{{ toast.title }}</div>
            }
            <div class="toast-message">{{ toast.message }}</div>
          </div>

          <button class="toast-close" (click)="dismiss(toast.id, $event)" aria-label="Fermer la notification">
            &times;
          </button>
        </div>
      }
    </div>
  `,
  styles: [`
    .toast-container {
      position: fixed;
      top: 24px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 9999999;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      pointer-events: none;
      width: 100%;
      max-width: 480px;
      padding: 0 16px;
    }

    .toast-card {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      background: #ffffff;
      border-radius: 12px;
      padding: 12px 16px;
      box-shadow: 0 12px 28px -4px rgba(0, 0, 0, 0.15), 0 4px 12px -2px rgba(0, 0, 0, 0.08);
      border: 1px solid #e2e8f0;
      border-left: 5px solid #0d9488;
      cursor: pointer;
      transition: all 0.2s ease;
      animation: toastSlideDown 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    .toast-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 16px 32px -4px rgba(0, 0, 0, 0.18);
    }

    @keyframes toastSlideDown {
      0% {
        opacity: 0;
        transform: translateY(-20px) scale(0.96);
      }
      100% {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    /* Type-specific styling */
    .toast-success {
      border-left-color: #10b981;
      background: #ffffff;
    }
    .toast-success .toast-icon-wrapper {
      color: #10b981;
      background: #ecfdf5;
    }

    .toast-error {
      border-left-color: #ef4444;
      background: #ffffff;
    }
    .toast-error .toast-icon-wrapper {
      color: #ef4444;
      background: #fef2f2;
    }

    .toast-warning {
      border-left-color: #f59e0b;
      background: #ffffff;
    }
    .toast-warning .toast-icon-wrapper {
      color: #f59e0b;
      background: #fffbeb;
    }

    .toast-info {
      border-left-color: #0284c7;
      background: #ffffff;
    }
    .toast-info .toast-icon-wrapper {
      color: #0284c7;
      background: #f0f9ff;
    }

    .toast-icon-wrapper {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .toast-content {
      flex: 1;
      min-width: 0;
    }

    .toast-title {
      font-size: 0.875rem;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 2px;
    }

    .toast-message {
      font-size: 0.84rem;
      color: #334155;
      line-height: 1.35;
      word-break: break-word;
    }

    .toast-close {
      background: none;
      border: none;
      font-size: 1.25rem;
      line-height: 1;
      color: #94a3b8;
      cursor: pointer;
      padding: 4px;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s ease;
    }

    .toast-close:hover {
      color: #0f172a;
      background: #f1f5f9;
    }

    @media (max-width: 640px) {
      .toast-container {
        top: 16px;
        padding: 0 12px;
      }
      .toast-card {
        padding: 10px 14px;
      }
    }
  `]
})
export class ToastComponent {
  constructor(public toastService: ToastService) {}

  dismiss(id: string, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.toastService.remove(id);
  }
}

