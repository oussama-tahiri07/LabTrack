import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { Article, ArticleRequest } from '../models/article.model';

@Injectable({
  providedIn: 'root'
})
export class ArticleService {
  private readonly baseUrl = `${environment.apiUrl}/articles`;

  constructor(private http: HttpClient) {}

  getAll(
    familyId?: string,
    subFamilyIdOrActiveOnly?: string | boolean,
    activeOnly?: boolean | string,
    search?: string
  ): Observable<ApiResponse<Article[]>> {
    let params = new HttpParams();
    if (familyId) params = params.set('familyId', familyId);

    if (typeof subFamilyIdOrActiveOnly === 'boolean') {
      params = params.set('activeOnly', subFamilyIdOrActiveOnly.toString());
      if (typeof activeOnly === 'string') {
        params = params.set('search', activeOnly);
      }
    } else {
      if (subFamilyIdOrActiveOnly) params = params.set('subFamilyId', subFamilyIdOrActiveOnly);
      if (typeof activeOnly === 'boolean') params = params.set('activeOnly', activeOnly.toString());
      if (search) params = params.set('search', search);
    }

    return this.http.get<ApiResponse<Article[]>>(this.baseUrl, { params });
  }

  getById(id: string): Observable<ApiResponse<Article>> {
    return this.http.get<ApiResponse<Article>>(`${this.baseUrl}/${id}`);
  }

  getByCode(code: string): Observable<ApiResponse<Article>> {
    return this.http.get<ApiResponse<Article>>(`${this.baseUrl}/code/${encodeURIComponent(code)}`);
  }

  create(req: ArticleRequest): Observable<ApiResponse<Article>> {
    return this.http.post<ApiResponse<Article>>(this.baseUrl, req);
  }

  update(id: string, req: ArticleRequest): Observable<ApiResponse<Article>> {
    return this.http.put<ApiResponse<Article>>(`${this.baseUrl}/${id}`, req);
  }

  delete(id: string): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`);
  }
}

