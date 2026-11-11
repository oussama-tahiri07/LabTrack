export type MovementType = 'ENTRY' | 'EXIT';

export type ExitReason =
  | 'DISPENSING'
  | 'LAB_ANALYSIS'
  | 'EXPIRED_DISPOSAL'
  | 'DAMAGED_RETURN'
  | 'INTERNAL_TRANSFER'
  | 'OTHER';

export type PickingStrategy = 'FEFO' | 'FIFO' | 'SINGLE_BATCH' | 'CLEAN_SWEEP';

export interface StockEntryItemRequest {
  articleId?: string;
  productId?: string; // Backward compatibility
  batchNumber: string;
  manufacturingDate?: string;
  expiryDate: string;
  warehouseRowId?: string;
  rowLocation?: string;
  quantity: number;
  unitPrice?: number;
  qualityStatus?: string;
  storageLocation?: string;
}

export interface StockEntryRequest {
  deliveryNoteNumber?: string;
  reference?: string;
  supplierId: string;
  entryDate?: string;
  notes?: string;
  items: StockEntryItemRequest[];
}

export interface StockEntryItemResponse {
  id: string;
  articleId: string;
  articleCode: string;
  articleName: string;
  productId?: string;
  productCode?: string;
  productName?: string;
  batchId: string;
  batchNumber: string;
  manufacturingDate?: string;
  expiryDate: string;
  warehouseRowId?: string;
  rowName?: string;
  warehouseName?: string;
  quantity: number;
  unitPrice?: number;
}

export interface StockEntryResponse {
  id: string;
  deliveryNoteNumber?: string;
  reference: string;
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  entryDate: string;
  status?: string;
  isTemporary?: boolean;
  expiresAt?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  recordedByUsername: string;
  recordedByName: string;
  notes?: string;
  items: StockEntryItemResponse[];
}

export interface StockExitItemRequest {
  articleId?: string;
  productId?: string; // Backward compatibility
  batchId?: string; // If omitted, pickingStrategy applies
  warehouseRowId?: string;
  quantity: number;
  pickingStrategy?: PickingStrategy;
}

export interface StockExitRequest {
  reference?: string;
  reason: string;
  responsibleEmployeeId?: string;
  notes?: string;
  items: StockExitItemRequest[];
}

export interface StockExitItemResponse {
  id: string;
  articleId: string;
  articleCode: string;
  articleName: string;
  productId?: string;
  productCode?: string;
  productName?: string;
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  warehouseRowId?: string;
  rowName?: string;
  warehouseName?: string;
  quantity: number;
  pickingStrategy?: string;
}

export interface StockExitResponse {
  id: string;
  reference: string;
  exitDate: string;
  reason: string;
  status?: string;
  isTemporary?: boolean;
  expiresAt?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  responsibleEmployeeId: string;
  responsibleEmployeeName: string;
  recordedByUsername: string;
  recordedByName: string;
  notes?: string;
  items: StockExitItemResponse[];
}

export interface MovementHistoryItem {
  id: string;
  type: MovementType;
  reference: string;
  deliveryNoteNumber?: string;
  timestamp: string;
  articleCode: string;
  articleName: string;
  productCode?: string;
  productName?: string;
  batchNumber: string;
  warehouseRow?: string;
  quantity: number;
  partyOrReason: string;
  userFullName: string;
}
