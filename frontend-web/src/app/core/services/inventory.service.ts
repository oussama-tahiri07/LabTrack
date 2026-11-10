import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { StockAlert } from '../models/dashboard.model';
import { Batch } from '../models/batch.model';

@Injectable({
  providedIn: 'root'
})
export class InventoryService {
  private readonly baseUrl = `${environment.apiUrl}/inventory`;

  constructor(private http: HttpClient) {}

  getLowStockAlerts(): Observable<ApiResponse<StockAlert[]>> {
    return this.http.get<ApiResponse<StockAlert[]>>(`${this.baseUrl}/alerts/low-stock`);
  }

  getExpirationAlerts(days: number = 30): Observable<ApiResponse<Batch[]>> {
    const params = new HttpParams().set('days', days.toString());
    return this.http.get<ApiResponse<Batch[]>>(`${this.baseUrl}/alerts/expirations`, { params });
  }

  reconcileStock(batchId: string, actualQuantity: number, reason: string): Observable<ApiResponse<Batch>> {
    return this.http.post<ApiResponse<Batch>>(`${this.baseUrl}/reconcile`, {
      batchId,
      actualQuantity,
      reason
    });
  }
}

