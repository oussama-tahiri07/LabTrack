export type UnitOfMeasure =
  | 'BOX'
  | 'BOTTLE'
  | 'VIAL'
  | 'AMPOULE'
  | 'TABLET'
  | 'CAPSULE'
  | 'LITER'
  | 'MILLILITER'
  | 'KILOGRAM'
  | 'GRAM'
  | 'KIT';

export interface Article {
  id: string;
  articleCode: string;
  code?: string; // Backward compatibility alias
  name: string;
  reference?: string;
  familyId?: string;
  familyName?: string;
  familyCode?: string;
  subFamilyId?: string;
  subFamilyName?: string;
  subFamilyCode?: string;
  unitOfMeasure: UnitOfMeasure;
  unitPrice: number;
  minStock: number;
  maxStock: number;
  description?: string;
  active: boolean;
  currentStock: number;
  isLowStock: boolean;
  isOverStock: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ArticleRequest {
  articleCode: string;
  code?: string;
  name: string;
  reference?: string;
  familyId?: string;
  subFamilyId?: string;
  unitOfMeasure: UnitOfMeasure;
  unitPrice: number;
  minStock: number;
  maxStock: number;
  description?: string;
  active?: boolean;
}

// Aliases for transition
export type Product = Article;
export type ProductRequest = ArticleRequest;

