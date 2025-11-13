// src/app/core/http/auth/auth.interceptor.ts
import { inject } from '@angular/core';
import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { switchMap, catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { AuthService } from '../../service/auth.service';

const AUTH_BASE = 'https://localhost:7286/CMESManagement/Authentication';
const SKIP = [`${AUTH_BASE}/SignIn`, `${AUTH_BASE}/Refresh-Token`, `${AUTH_BASE}/Validate-Token`];
const isAuthUrl = (url: string) => SKIP.some(u => url.startsWith(u));

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.accessToken;
  const isAuth = isAuthUrl(req.url);

  const authReq = (!isAuth && token)
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && !isAuth) {
        return auth.refreshToken().pipe(
          switchMap((newAccess) => next(
            req.clone({ setHeaders: { Authorization: `Bearer ${newAccess}` } })
          )),
          catchError(e => throwError(() => e))
        );
      }
      return throwError(() => err);
    })
  );
};
