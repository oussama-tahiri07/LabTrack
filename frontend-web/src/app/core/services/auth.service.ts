import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { AuthResponse, LoginRequest, Role, UserSummary } from '../models/auth.model';
import { Router } from '@angular/router';
import { ToastService } from './toast.service';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly baseUrl = `${environment.apiUrl}/auth`;
  private readonly TOKEN_KEY = 'pharma_auth_token';
  private readonly USER_KEY = 'pharma_auth_user';

  currentUserSignal = signal<UserSummary | null>(this.getStoredUser());
  private heartbeatInterval: any;
  private autoLogoutTimer: any;

  constructor(
    private http: HttpClient,
    private router: Router,
    private toastService: ToastService
  ) {
    if (this.isAuthenticated()) {
      this.startHeartbeat();
      this.scheduleAutoLogout();
    }
  }

  login(credentials: LoginRequest): Observable<ApiResponse<AuthResponse>> {
    return this.http.post<ApiResponse<AuthResponse>>(`${this.baseUrl}/login`, credentials).pipe(
      tap((res) => {
        if (res.success && res.data) {
          localStorage.setItem(this.TOKEN_KEY, res.data.token);
          localStorage.setItem(this.USER_KEY, JSON.stringify(res.data.user));
          this.currentUserSignal.set(res.data.user);
          this.startHeartbeat();
          this.scheduleAutoLogout();
        }
      })
    );
  }

  logout(isExpired: boolean = false): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    if (this.autoLogoutTimer) {
      clearTimeout(this.autoLogoutTimer);
    }
    // Inform backend to mark user offline immediately
    this.http.post(`${environment.apiUrl}/users/logout`, {}).subscribe({ error: () => {} });

    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    this.currentUserSignal.set(null);

    if (isExpired) {
      this.toastService.warning(
        'Votre session a expiré pour des raisons de sécurité. Veuillez vous reconnecter.',
        'Session Expirée'
      );
    }

    this.router.navigate(['/login']);
  }

  private scheduleAutoLogout(): void {
    if (this.autoLogoutTimer) clearTimeout(this.autoLogoutTimer);
    const remainingMs = this.getTokenRemainingTimeMs();
    if (remainingMs > 0) {
      this.autoLogoutTimer = setTimeout(() => {
        this.logout(true);
      }, remainingMs);
    }
  }

  isTokenExpired(token?: string | null): boolean {
    const t = token || this.getToken();
    if (!t) return true;
    try {
      const parts = t.split('.');
      if (parts.length !== 3) return true;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(decodeURIComponent(escape(atob(base64))));
      if (!payload.exp) return false;
      return payload.exp * 1000 <= Date.now();
    } catch {
      return true;
    }
  }

  getTokenRemainingTimeMs(): number {
    const token = this.getToken();
    if (!token) return 0;
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return 0;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(decodeURIComponent(escape(atob(base64))));
      if (!payload.exp) return 0;
      return Math.max(0, payload.exp * 1000 - Date.now());
    } catch {
      return 0;
    }
  }

  private startHeartbeat(): void {
    if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
    if (!this.isAuthenticated()) return;

    // Send initial heartbeat
    this.http.post(`${environment.apiUrl}/users/heartbeat`, {}).subscribe({ error: () => {} });

    this.heartbeatInterval = setInterval(() => {
      if (this.isAuthenticated()) {
        this.http.post(`${environment.apiUrl}/users/heartbeat`, {}).subscribe({ error: () => {} });
      } else {
        clearInterval(this.heartbeatInterval);
      }
    }, 30000);
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  isAuthenticated(): boolean {
    const token = this.getToken();
    if (!token) return false;
    if (this.isTokenExpired(token)) {
      this.logout(true);
      return false;
    }
    return true;
  }

  getUser(): UserSummary | null {
    return this.currentUserSignal();
  }

  updateCurrentUser(user: UserSummary): void {
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
    this.currentUserSignal.set(user);
  }

  hasRole(role: Role): boolean {
    const user = this.getUser();
    return user?.role === role;
  }

  isSuperAdmin(): boolean {
    return this.hasRole('ROLE_SUPER_ADMIN');
  }

  isAdmin(): boolean {
    return this.hasRole('ROLE_SUPER_ADMIN') || this.hasRole('ROLE_ADMIN');
  }

  isAdjoint(): boolean {
    return this.hasRole('ROLE_ADJOINT') || this.hasRole('ROLE_EMPLOYEE');
  }

  isManagerOrAdmin(): boolean {
    return this.isAdmin() || this.hasRole('ROLE_MANAGER');
  }

  private getStoredUser(): UserSummary | null {
    const userStr = localStorage.getItem(this.USER_KEY);
    if (!userStr) return null;
    try {
      return JSON.parse(userStr) as UserSummary;
    } catch {
      return null;
    }
  }
}

