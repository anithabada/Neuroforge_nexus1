import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { AuthResponse, User } from './models';
import { roleConfig } from './role-config';

const TOKEN_KEY = 'nexus.token';
const USER_KEY = 'nexus.user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  readonly user = signal<User | null>(this.load<User>(USER_KEY));
  readonly isLoggedIn = computed(() => !!this.user() && !!this.token());
  readonly config = computed(() => (this.user() ? roleConfig(this.user()!.role) : null));

  token(): string | null {
    return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY);
  }

  /** URL of the signed-in user's own dashboard, e.g. /admin/overview. */
  home(): string {
    const c = this.config();
    return c ? `/${c.slug}/overview` : '/login';
  }

  login(email: string, password: string, remember: boolean): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/login', { email, password }).pipe(
      tap((res) => {
        this.clearStorage();
        const store = remember ? localStorage : sessionStorage;
        store.setItem(TOKEN_KEY, res.token);
        store.setItem(USER_KEY, JSON.stringify(res.user));
        this.user.set(res.user);
      }),
    );
  }

  register(fullName: string, email: string, password: string, confirmPassword: string): Observable<User> {
    return this.http.post<User>('/api/auth/register', { fullName, email, password, confirmPassword });
  }

  updateUser(user: User): void {
    const store = localStorage.getItem(TOKEN_KEY) ? localStorage : sessionStorage;
    store.setItem(USER_KEY, JSON.stringify(user));
    this.user.set(user);
  }

  logout(): void {
    this.clearStorage();
    this.user.set(null);
    this.router.navigate(['/login']);
  }

  private clearStorage(): void {
    for (const s of [localStorage, sessionStorage]) {
      s.removeItem(TOKEN_KEY);
      s.removeItem(USER_KEY);
    }
  }

  private load<T>(key: string): T | null {
    const raw = localStorage.getItem(key) ?? sessionStorage.getItem(key);
    try {
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
}
