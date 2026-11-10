import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { Article, ArticleRequest, Product, ProductRequest } from '../models/article.model';

@Injectable({
  providedIn: 'root'
})
export class ProductService {
  private readonly baseUrl = `${environment.apiUrl}/articles`;

  constructor(private http: HttpClient) {}

  getAll(
    familyId?: string,
    warehouseId?: string,
    activeOnly?: boolean,
    search?: string
  ): Observable<ApiResponse<Product[]>> {
    let params = new HttpParams();
    if (familyId) params = params.set('familyId', familyId);
    if (activeOnly !== undefined) params = params.set('activeOnly', activeOnly.toString());
    if (search) params = params.set('search', search);

    return this.http.get<ApiResponse<Product[]>>(this.baseUrl, { params });
  }

  getById(id: string): Observable<ApiResponse<Product>> {
    return this.http.get<ApiResponse<Product>>(`${this.baseUrl}/${id}`);
  }

  getByCode(code: string): Observable<ApiResponse<Product>> {
    return this.http.get<ApiResponse<Product>>(`${this.baseUrl}/code/${encodeURIComponent(code)}`);
  }

  create(req: ProductRequest): Observable<ApiResponse<Product>> {
    return this.http.post<ApiResponse<Product>>(this.baseUrl, req);
  }

  update(id: string, req: ProductRequest): Observable<ApiResponse<Product>> {
    return this.http.put<ApiResponse<Product>>(`${this.baseUrl}/${id}`, req);
  }

  delete(id: string): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`);
  }
}
