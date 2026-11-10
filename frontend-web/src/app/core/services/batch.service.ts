import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { Batch, BatchStatus } from '../models/batch.model';

@Injectable({
  providedIn: 'root'
})
export class BatchService {
  private readonly baseUrl = `${environment.apiUrl}/batches`;

  constructor(private http: HttpClient) {}

  getAll(): Observable<ApiResponse<Batch[]>> {
    return this.http.get<ApiResponse<Batch[]>>(this.baseUrl);
  }

  getByProduct(productId: string): Observable<ApiResponse<Batch[]>> {
    return this.http.get<ApiResponse<Batch[]>>(`${this.baseUrl}/product/${productId}`);
  }

  getFefoBatches(productId: string, expiredOnly: boolean = false): Observable<ApiResponse<Batch[]>> {
    let params = new HttpParams();
    if (expiredOnly) {
      params = params.set('expiredOnly', 'true');
    }
    return this.http.get<ApiResponse<Batch[]>>(`${this.baseUrl}/product/${productId}/fefo`, { params });
  }

  getExpiring(days: number = 30): Observable<ApiResponse<Batch[]>> {
    const params = new HttpParams().set('days', days.toString());
    return this.http.get<ApiResponse<Batch[]>>(`${this.baseUrl}/expiring`, { params });
  }

  getExpired(): Observable<ApiResponse<Batch[]>> {
    return this.http.get<ApiResponse<Batch[]>>(`${this.baseUrl}/expired`);
  }

  updateStatus(id: string, status: BatchStatus): Observable<ApiResponse<Batch>> {
    return this.http.patch<ApiResponse<Batch>>(`${this.baseUrl}/${id}/status`, { status });
  }
}

