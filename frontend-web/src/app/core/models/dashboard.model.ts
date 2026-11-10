import { UnitOfMeasure } from './product.model';

export interface DashboardStats {
  totalProducts: number;
  totalFamilies: number;
  totalWarehouses: number;
  totalSuppliers: number;
  totalBatches: number;
  totalStockUnits: number;
  lowStockAlertsCount: number;
  expiringBatchesCount: number;
  expiredBatchesCount: number;
  totalEntriesLast30Days: number;
  totalUnitsEnteredLast30Days: number;
  totalExitsLast30Days: number;
  totalUnitsExitedLast30Days: number;
  familySummaries?: FamilyStockSummary[];
}

export interface FamilyStockSummary {
  familyId: string;
  familyCode: string;
  familyName: string;
  description?: string;
  articleCount: number;
  totalStock: number;
  lowStockCount: number;
}

export interface StockAlert {
  productId: string;
  productCode: string;
  productName: string;
  familyName: string;
  categoryName?: string;
  warehouseName: string;
  rowLocation: string;
  unitOfMeasure: UnitOfMeasure;
  currentStock: number;
  minStockThreshold: number;
  deficit: number;
}

