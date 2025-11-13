// src/app/core/service/auth.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  BehaviorSubject, Observable, of, throwError, timer, Subject, Subscription
} from 'rxjs';
import {
  catchError, filter, map, shareReplay, switchMap, take, tap
} from 'rxjs/operators';

/* ================== API ROOTS ================== */
const HOST = 'https://localhost:7286';
const BASE = `${HOST}/CMESManagement/Authentication`;
const SIGN_IN = `${BASE}/SignIn`;
const REFRESH = `${BASE}/Refresh-Token`;
const VALIDATE = `${BASE}/Validate-Token`; // optionnel si tu valides côté back

/* ================== DTOs BACK ================== */
export interface RefreshTokenDto {
  userName: string;
  tokenString: string;
  expireAt: string; // ISO
}
export interface JwtAuthResult {
  accessToken: string;
  refreshToken: RefreshTokenDto;
}
type ApiResponse<T> =
  | { succeeded?: boolean; message?: string | null; statusCode?: number | string; data: T; errors?: any; meta?: any }
  | T;
const unwrap = <T>(r: ApiResponse<T>): T =>
  r && typeof r === 'object' && 'data' in (r as any) ? ((r as any).data as T) : (r as T);

/* ================== PROFIL DÉDUIT DU JWT ================== */
export interface JwtProfile {
  id?: string;
  userName?: string;
  email?: string;
  roles: string[];
  exp?: number; // seconds since epoch
}

/* ================== STORAGE KEYS ================== */
const K_ACCESS = 'access_token';
const K_REFRESH = 'refresh_token';
const K_REMEMBER = 'remember_me';

/* ===========================================================
   SERVICE
   =========================================================== */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);

  /** État courant (isAuth + profil) */
  private _profile$ = new BehaviorSubject<JwtProfile | null>(null);
  profile$ = this._profile$.asObservable();
  isAuthenticated$ = this.profile$.pipe(map(p => !!p));

  /** Orchestrateur d’auto-refresh */
  private refreshTimerSub?: Subscription;      // ✅ Subscription (et non Observable)
  private refreshInFlight = false;
  private refreshGate$ = new Subject<boolean>(); // pour réveiller les attentes pendant un refresh

  /* ========= PUBLIC API ========= */

  /** Login JSON : { userName, password } */
  signIn(userName: string, password: string, remember = true): Observable<void> {
    const body = { userName, password };

    return this.http.post<ApiResponse<JwtAuthResult>>(SIGN_IN, body).pipe(
      map(unwrap),
      tap(tokens => this.storeTokens(tokens, remember)),
      tap(tokens => this.hydrateProfile(tokens.accessToken)),
      tap(() => this.planAutoRefresh()),
      map(() => void 0)
    );
  }

  /** Déconnexion */
  logout(): void {
    this.clearStorage();
    this._profile$.next(null);
    this.cancelAutoRefresh();
  }

  /** Jeton actuel (ou null) */
  get accessToken(): string | null {
    return this.readFromStorage(K_ACCESS);
  }

  /** Init au boot : tente de restaurer la session */
  restoreSession(): void {
    const at = this.accessToken;
    if (!at) {
      this._profile$.next(null);
      return;
    }
    const prof = this.decodeProfile(at);
    if (!prof || this.isExpired(at)) {
      // token périmé → essayer un refresh silencieux
      this.refreshToken().subscribe({
        next: newAt => this.hydrateProfile(newAt),
        error: () => this._profile$.next(null)
      });
    } else {
      this._profile$.next(prof);
      this.planAutoRefresh();
    }
  }

  /** Refresh manuel/silencieux */
  refreshToken(): Observable<string> {
    const rt = this.readFromStorage(K_REFRESH);
    if (!rt) return throwError(() => new Error('no refresh token'));

    this.refreshInFlight = true;
    return this.http.post<ApiResponse<JwtAuthResult>>(REFRESH, { refreshToken: rt }).pipe(
      map(unwrap),
      tap(tokens => {
        this.storeTokens(tokens, this.isRemembered());
        this.hydrateProfile(tokens.accessToken);
        this.planAutoRefresh();
        this.refreshGate$.next(true); // succès
      }),
      map(tokens => tokens.accessToken),
      catchError(err => {
        this.refreshInFlight = false;
        this.refreshGate$.next(false); // échec
        return throwError(() => err);
      }),
      tap({ complete: () => this.refreshInFlight = false })
    );
  }

  /* ========= DECODAGE + EXP ========= */

  private isExpired(token: string, skewSeconds = 60): boolean {
    const p = this.decodeProfile(token);
    if (!p?.exp) return true;
    return Date.now() >= (p.exp - skewSeconds) * 1000;
  }

  private decodeProfile(token: string): JwtProfile | null {
    try {
      const payload = token.split('.')[1];
      const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
      const rolesRaw = ([] as any[]).concat(
        json['role'] ?? json['roles'] ?? json['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] ?? []
      );
      return {
        id: json['Id'] ?? json['nameid'] ?? json['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'],
        userName: json['UserName'] ?? json['unique_name'] ?? json['name'],
        email: json['email'] ?? json['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'],
        roles: rolesRaw.map(String),
        exp: json['exp']
      };
    } catch {
      return null;
    }
  }

  private hydrateProfile(accessToken: string) {
    const prof = this.decodeProfile(accessToken);
    this._profile$.next(prof);
  }

  private planAutoRefresh() {
    this.cancelAutoRefresh();
    const at = this.accessToken;
    if (!at) return;

    const prof = this.decodeProfile(at);
    if (!prof?.exp) return;

    const msToExp = prof.exp * 1000 - Date.now();
    const msBefore = Math.max(msToExp - 60_000, 0); // refresh 60s avant l’expiration

    // ✅ on conserve la Subscription, et non l'Observable
    this.refreshTimerSub = timer(msBefore).subscribe(() => {
      // éviter double appel si déjà en cours
      if (!this.refreshInFlight) {
        this.refreshToken().subscribe({ error: () => this.logout() });
      }
    });
  }

  private cancelAutoRefresh() {
    // ✅ unsubscribe sur la Subscription
    this.refreshTimerSub?.unsubscribe();
    this.refreshTimerSub = undefined;
  }

  private storeTokens(tokens: JwtAuthResult, remember: boolean) {
    this.writeToStorage(K_REMEMBER, remember ? '1' : '0', true); // toujours en localStorage
    const access = tokens.accessToken ?? '';
    const refresh = tokens.refreshToken?.tokenString ?? '';

    // remember ? localStorage : sessionStorage
    this.writeToStorage(K_ACCESS, access, remember);
    this.writeToStorage(K_REFRESH, refresh, remember);
  }

  private clearStorage() {
    localStorage.removeItem(K_ACCESS);
    localStorage.removeItem(K_REFRESH);
    sessionStorage.removeItem(K_ACCESS);
    sessionStorage.removeItem(K_REFRESH);
    localStorage.removeItem(K_REMEMBER);
  }

  private isRemembered(): boolean {
    return (localStorage.getItem(K_REMEMBER) ?? '1') === '1';
  }

  private writeToStorage(key: string, value: string, persistent: boolean) {
    (persistent ? localStorage : sessionStorage).setItem(key, value);
    // supprime dans l’autre pour éviter les ambiguïtés
    (persistent ? sessionStorage : localStorage).removeItem(key);
  }

  private readFromStorage(key: string): string | null {
    return localStorage.getItem(key) ?? sessionStorage.getItem(key);
  }

  private waitRefreshResult(): Observable<string> {
    return this.refreshGate$.pipe(
      filter(x => x === true || x === false),
      take(1),
      switchMap(ok => ok
        ? (this.accessToken ? of(this.accessToken) : throwError(() => new Error('no access token')))
        : throwError(() => new Error('refresh failed'))
      )
    );
  }

  // NEW: Method to check if the user has a specific claim (e.g., "Material.Create" === "true")
  hasClaim(claimType: string): boolean {
    const token = this.accessToken;
    if (!token) return false;

    try {
      const payload = token.split('.')[1];
      const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
      const json = JSON.parse(decoded);
      const value = json[claimType];
      return value === 'true' || value === true;
    } catch {
      return false;
    }
  }
}