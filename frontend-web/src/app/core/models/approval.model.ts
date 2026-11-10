export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'VOID';

export type ApprovalRequestType =
  | 'STOCK_EXIT'
  | 'STOCK_ENTRY'
  | 'ARTICLE_CREATE'
  | 'ARTICLE_UPDATE'
  | 'ARTICLE_DELETE';

export interface ApprovalRequestResponse {
  id: string;
  requestType: ApprovalRequestType;
  title: string;
  description: string;
  entityType: string;
  entityId: string;
  status: ApprovalStatus;
  requestedById: string;
  requestedByName: string;
  requestedByUsername: string;
  requestedAt: string;
  reviewedById?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  expiresAt: string;
  isExpired: boolean;
  payload?: string;
}

export interface ReviewApprovalRequest {
  notes?: string;
}

