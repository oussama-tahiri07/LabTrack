import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { ApprovalRequestResponse, ReviewApprovalRequest } from '../models/approval.model';

@Injectable({
  providedIn: 'root'
})
export class ApprovalService {
  private readonly baseUrl = `${environment.apiUrl}/approvals`;

  constructor(private http: HttpClient) {}

  getPending(): Observable<ApiResponse<ApprovalRequestResponse[]>> {
    return this.http.get<ApiResponse<ApprovalRequestResponse[]>>(`${this.baseUrl}/pending`);
  }

  getAll(): Observable<ApiResponse<ApprovalRequestResponse[]>> {
    return this.http.get<ApiResponse<ApprovalRequestResponse[]>>(`${this.baseUrl}/all`);
  }

  getMyRequests(): Observable<ApiResponse<ApprovalRequestResponse[]>> {
    return this.http.get<ApiResponse<ApprovalRequestResponse[]>>(`${this.baseUrl}/my`);
  }

  countPending(): Observable<ApiResponse<{ count: number }>> {
    return this.http.get<ApiResponse<{ count: number }>>(`${this.baseUrl}/count-pending`);
  }

  approve(id: string, notes?: string): Observable<ApiResponse<ApprovalRequestResponse>> {
    return this.http.post<ApiResponse<ApprovalRequestResponse>>(`${this.baseUrl}/${id}/approve`, { notes });
  }

  reject(id: string, notes?: string): Observable<ApiResponse<ApprovalRequestResponse>> {
    return this.http.post<ApiResponse<ApprovalRequestResponse>>(`${this.baseUrl}/${id}/reject`, { notes });
  }

  reApprove(id: string, notes?: string): Observable<ApiResponse<ApprovalRequestResponse>> {
    return this.http.post<ApiResponse<ApprovalRequestResponse>>(`${this.baseUrl}/${id}/re-approve`, { notes });
  }

  checkExpired(): Observable<ApiResponse<string>> {
    return this.http.post<ApiResponse<string>>(`${this.baseUrl}/check-expired`, {});
  }
}

