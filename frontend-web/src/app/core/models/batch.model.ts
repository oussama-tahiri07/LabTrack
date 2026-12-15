export type BatchStatus = 'ACTIVE' | 'QUARANTINE' | 'RECALLED' | 'EXPIRED' | 'EXHAUSTED';

export interface Batch {
  id: string;
  articleId?: string;
  articleCode?: string;
  articleName?: string;
  // Backward compatibility
  productId: string;
  productCode: string;
  productName: string;
  familyName?: string;
  subFamilyName?: string;
  batchNumber: string;
  manufacturingDate?: string;
  expiryDate: string;
  qualityStatus?: string;
  currentStock?: number;
  initialQuantity?: number;
  currentQuantity: number;
  status?: BatchStatus;
  storageLocation?: string;
  expired: boolean;
  daysUntilExpiry: number;
  createdAt: string;
  updatedAt: string;
}
