import { Injectable, signal } from '@angular/core';
import { ConfirmDialogOptions, ConfirmDialogState } from '../models/confirm-dialog.model';

@Injectable({
  providedIn: 'root'
})
export class ConfirmDialogService {
  private dialogStateSignal = signal<ConfirmDialogState>({
    isOpen: false,
    title: '',
    message: ''
  });

  public readonly state = this.dialogStateSignal.asReadonly();

  confirm(options: ConfirmDialogOptions): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.dialogStateSignal.set({
        ...options,
        isOpen: true,
        type: options.type || 'danger',
        confirmText: options.confirmText || 'Confirmer',
        cancelText: options.cancelText || 'Annuler',
        resolve
      });
    });
  }

  handleConfirm(): void {
    const currentState = this.dialogStateSignal();
    if (currentState.resolve) {
      currentState.resolve(true);
    }
    this.close();
  }

  handleCancel(): void {
    const currentState = this.dialogStateSignal();
    if (currentState.resolve) {
      currentState.resolve(false);
    }
    this.close();
  }

  private close(): void {
    this.dialogStateSignal.set({
      isOpen: false,
      title: '',
      message: ''
    });
  }
}

