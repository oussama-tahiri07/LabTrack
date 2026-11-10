import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { SubFamily, SubFamilyRequest } from '../models/sub-family.model';

@Injectable({
  providedIn: 'root'
})
export class SubFamilyService {
  private readonly baseUrl = `${environment.apiUrl}/subfamilies`;

  constructor(private http: HttpClient) {}

  getAll(familyId?: string, activeOnly?: boolean): Observable<ApiResponse<SubFamily[]>> {
    let params = new HttpParams();
    if (familyId) {
      params = params.set('familyId', familyId);
    }
    if (activeOnly !== undefined) {
      params = params.set('activeOnly', activeOnly.toString());
    }
    return this.http.get<ApiResponse<SubFamily[]>>(this.baseUrl, { params });
  }

  getById(id: string): Observable<ApiResponse<SubFamily>> {
    return this.http.get<ApiResponse<SubFamily>>(`${this.baseUrl}/${id}`);
  }

  create(req: SubFamilyRequest): Observable<ApiResponse<SubFamily>> {
    return this.http.post<ApiResponse<SubFamily>>(this.baseUrl, req);
  }

  update(id: string, req: SubFamilyRequest): Observable<ApiResponse<SubFamily>> {
    return this.http.put<ApiResponse<SubFamily>>(`${this.baseUrl}/${id}`, req);
  }

  delete(id: string): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`);
  }
}

