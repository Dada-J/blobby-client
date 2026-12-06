import { HttpClient } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import { Observable, tap } from 'rxjs';
import { decodeJwtClaims } from './jwt.utils';
import { JwtClaims } from '../models/jwt-claims.model';
import { JwtResponse } from '../models/jwt-response.model';

@Service()
export class AuthService {
  httpClient = inject(HttpClient);
  baseUrl = environment.apiUrl + 'auth';

  readonly ACCESS_TOKEN_STORAGE_KEY = 'blobby_access_token';

  private readonly accessTokenSignal = signal<string | null>(
    this.loadTokenFromStorage()
  );

  readonly accessToken = this.accessTokenSignal.asReadonly();

  readonly claims = computed<JwtClaims | null>(() => {
    const token = this.accessTokenSignal();
    return token ? decodeJwtClaims<JwtClaims>(token) : null;
  });

  readonly isAuthenticated = computed<boolean>(() => {
    const token = this.accessTokenSignal();
    const exp = this.claims()?.exp;
    if (!token || !exp) {
      return false;
    }
    return Date.now() < exp * 1000;
  });

  logout() {
    return this.httpClient.post(`${this.baseUrl}/logout`, {})
      .pipe(tap(() => {
        this.setAccessToken(null);
      }))
  }

  login(username: string, password: string) {
    return this.httpClient
      .post<JwtResponse>(`${this.baseUrl}/login`, {username, password}, { withCredentials: true })
      .pipe(tap((token) => {
        this.accessTokenSignal.set(token.accessToken);
      }))
  }

  register(username: string, password: string) {
    return this.httpClient
      .post<JwtResponse>(`${this.baseUrl}/register`, {username, password}, { withCredentials: true })
      .pipe(tap((token) => {
        this.accessTokenSignal.set(token.accessToken);
      }))
  }

  refreshAccessToken(): Observable<JwtResponse> {
    return this.httpClient
      .post<JwtResponse>(
        `${this.baseUrl}/refresh`,
        {},
        { withCredentials: true }
      )
      .pipe(
        tap((res) => {
          this.setAccessToken(res.accessToken);
        })
      );
  }

  setAccessToken(token: string | null): void {
    this.accessTokenSignal.set(token);

    try {
      if (token) {
        localStorage.setItem(this.ACCESS_TOKEN_STORAGE_KEY, token);
      } else {
        localStorage.removeItem(this.ACCESS_TOKEN_STORAGE_KEY);
      }
    } catch {
      // Ignore si localStorage est inaccessible (navigation privée stricte / quota)
    }
  }

  private loadTokenFromStorage(): string | null {
    try {
      const savedToken = localStorage.getItem(this.ACCESS_TOKEN_STORAGE_KEY);
      if (!savedToken) {
        return null;
      }

      const claims = decodeJwtClaims<JwtClaims>(savedToken);
      if (!claims?.exp || Date.now() >= claims.exp * 1000) {
        localStorage.removeItem(this.ACCESS_TOKEN_STORAGE_KEY);
        return null;
      }

      return savedToken;
    } catch {
      return null;
    }
  }
}
