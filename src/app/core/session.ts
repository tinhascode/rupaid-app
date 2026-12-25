import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { API_URL } from './api';
import { Credentials, TokenResponse } from './models';

const key = 'rupaid.session';
interface SessionData {
  token: string;
  expiresAt: number;
  email?: string;
}

function restore(): SessionData | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (typeof data?.token === 'string' && Number.isFinite(data.expiresAt)) return data;
  } catch {
    // Storage is optional: keep an in-memory session if unavailable.
  }
  return null;
}

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly url = inject(API_URL);
  private data = restore();
  readonly expired = signal(false);

  get email() {
    return this.data?.email ?? '';
  }

  get token() {
    if (this.data && this.data.expiresAt <= Date.now()) this.clear(true);
    return this.data?.token;
  }

  login(credentials: Credentials) {
    return this.http.post<TokenResponse>(`${this.url}/auth/login`, credentials).pipe(
      tap(({ accessToken, expiresIn }) => {
        this.data = {
          token: accessToken,
          expiresAt: Date.now() + expiresIn * 1000,
          email: credentials.email,
        };
        this.expired.set(false);
        try {
          sessionStorage.setItem(key, JSON.stringify(this.data));
        } catch {
          /* In memory only. */
        }
      }),
    );
  }

  private clear(expired: boolean) {
    this.data = null;
    this.expired.set(expired);
    try {
      sessionStorage.removeItem(key);
    } catch {
      /* In memory only. */
    }
  }

  logout(expired = false) {
    this.clear(expired);
    void this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const api = inject(API_URL);
  if (!request.url.startsWith(`${api}/`) || request.url === `${api}/auth/login`)
    return next(request);
  const session = inject(Session);
  const token = session.token;
  const authorized = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;
  return next(authorized).pipe(
    tap({
      error: (error: HttpErrorResponse) => {
        if (error.status === 401 && (!session.token || token === session.token))
          session.logout(true);
      },
    }),
  );
};
