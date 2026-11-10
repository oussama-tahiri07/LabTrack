export interface Family {
  id: string;
  code: string;
  name: string;
  description?: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface FamilyRequest {
  code: string;
  name: string;
  description?: string;
  active?: boolean;
}

