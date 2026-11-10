import { Injectable, signal } from '@angular/core';
import { Toast, ToastType } from '../models/toast.model';

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  private toastsSignal = signal<Toast[]>([]);
  public readonly toasts = this.toastsSignal.asReadonly();

  show(message: string, type: ToastType = 'info', title?: string, duration?: number): void {
    const id = Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
    const resolvedDuration = duration ?? (type === 'error' ? 5000 : 3500);

    const toast: Toast = {
      id,
      type,
      title,
      message,
      duration: resolvedDuration
    };

    // Keep up to 4 toasts, latest on top
    this.toastsSignal.update((current) => [toast, ...current.slice(0, 3)]);

    if (resolvedDuration > 0) {
      setTimeout(() => {
        this.remove(id);
      }, resolvedDuration);
    }
  }

  success(message: string, title?: string, duration?: number): void {
    this.show(message, 'success', title, duration);
  }

  error(message: string, title?: string, duration?: number): void {
    this.show(message, 'error', title, duration);
  }

  warning(message: string, title?: string, duration?: number): void {
    this.show(message, 'warning', title, duration);
  }

  info(message: string, title?: string, duration?: number): void {
    this.show(message, 'info', title, duration);
  }

  remove(id: string): void {
    this.toastsSignal.update((current) => current.filter((t) => t.id !== id));
  }

  clear(): void {
    this.toastsSignal.set([]);
  }
}

