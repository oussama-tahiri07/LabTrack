export type ConfirmDialogType = 'danger' | 'warning' | 'info' | 'success';

export interface ConfirmDialogItemDetails {
  name?: string;
  code?: string;
  subtitle?: string;
  extra?: string;
}

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  itemDetails?: ConfirmDialogItemDetails;
  consequence?: string;
  confirmText?: string;
  cancelText?: string;
  type?: ConfirmDialogType;
}

export interface ConfirmDialogState extends ConfirmDialogOptions {
  isOpen: boolean;
  resolve?: (value: boolean) => void;
}

