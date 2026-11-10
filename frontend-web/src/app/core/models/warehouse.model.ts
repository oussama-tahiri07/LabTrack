export interface WarehouseRow {
  id: string;
  warehouseId?: string;
  rowCode: string;
  rowName: string;
  description?: string;
  active: boolean;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  location?: string;
  description?: string;
  rows: string[];
  rowDetails?: WarehouseRow[];
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface WarehouseRequest {
  code: string;
  name: string;
  location?: string;
  description?: string;
  rows?: string[];
  active?: boolean;
}
