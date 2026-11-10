export interface SubFamily {
  id: string;
  code: string;
  name: string;
  description?: string;
  familyId: string;
  familyName?: string;
  familyCode?: string;
  active: boolean;
  articleCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubFamilyRequest {
  code: string;
  name: string;
  description?: string;
  familyId: string;
  active?: boolean;
}

