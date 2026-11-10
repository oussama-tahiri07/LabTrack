import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { Family, FamilyRequest } from '../models/family.model';

@Injectable({
  providedIn: 'root'
})
export class FamilyService {
  private readonly baseUrl = `${environment.apiUrl}/families`;

  constructor(private http: HttpClient) {}

  getAll(activeOnly?: boolean): Observable<ApiResponse<Family[]>> {
    let params = new HttpParams();
    if (activeOnly !== undefined) {
      params = params.set('activeOnly', activeOnly.toString());
    }
    return this.http.get<ApiResponse<Family[]>>(this.baseUrl, { params });
  }

  getById(id: string): Observable<ApiResponse<Family>> {
    return this.http.get<ApiResponse<Family>>(`${this.baseUrl}/${id}`);
  }

  create(req: FamilyRequest): Observable<ApiResponse<Family>> {
    return this.http.post<ApiResponse<Family>>(this.baseUrl, req);
  }

  update(id: string, req: FamilyRequest): Observable<ApiResponse<Family>> {
    return this.http.put<ApiResponse<Family>>(`${this.baseUrl}/${id}`, req);
  }

  delete(id: string): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`);
  }
}

