import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import {
  MovementHistoryItem,
  StockEntryRequest,
  StockEntryResponse,
  StockExitRequest,
  StockExitResponse
} from '../models/movement.model';

@Injectable({
  providedIn: 'root'
})
export class MovementService {
  private readonly baseUrl = `${environment.apiUrl}/movements`;

  constructor(private http: HttpClient) {}

  createEntry(req: StockEntryRequest): Observable<ApiResponse<StockEntryResponse>> {
    return this.http.post<ApiResponse<StockEntryResponse>>(`${this.baseUrl}/entries`, req);
  }

  getAllEntries(): Observable<ApiResponse<StockEntryResponse[]>> {
    return this.http.get<ApiResponse<StockEntryResponse[]>>(`${this.baseUrl}/entries`);
  }

  getEntriesBySupplier(supplierId: string): Observable<ApiResponse<StockEntryResponse[]>> {
    return this.http.get<ApiResponse<StockEntryResponse[]>>(`${this.baseUrl}/entries/supplier/${supplierId}`);
  }

  createExit(req: StockExitRequest): Observable<ApiResponse<StockExitResponse>> {
    return this.http.post<ApiResponse<StockExitResponse>>(`${this.baseUrl}/exits`, req);
  }

  getAllExits(): Observable<ApiResponse<StockExitResponse[]>> {
    return this.http.get<ApiResponse<StockExitResponse[]>>(`${this.baseUrl}/exits`);
  }

  getHistory(limit: number = 100): Observable<ApiResponse<MovementHistoryItem[]>> {
    const params = new HttpParams().set('limit', limit.toString());
    return this.http.get<ApiResponse<MovementHistoryItem[]>>(`${this.baseUrl}/history`, { params });
  }
}

