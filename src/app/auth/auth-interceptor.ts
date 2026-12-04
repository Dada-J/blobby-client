import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, catchError, filter, switchMap, take, throwError } from 'rxjs';
import { AuthService } from './auth-service';
import { environment } from '../../environments/environment';

let isRefreshing = false;
const refreshTokenSubject = new BehaviorSubject<string | null>(null);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const isApiRequest = req.url.startsWith(environment.apiUrl);
  const isAuthEndpoint =
    req.url.endsWith('/auth/login') ||
    req.url.endsWith('/auth/refresh') ||
    req.url.endsWith('/auth/logout');

  const currentToken = authService.accessToken();

  // Ajoute le Bearer token uniquement sur les requêtes API hors routes d'auth
  const authReq =
    isApiRequest && !isAuthEndpoint && currentToken
      ? req.clone({
          setHeaders: { Authorization: `Bearer ${currentToken}` },
        })
      : req;

  return next(authReq).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        isApiRequest &&
        !isAuthEndpoint
      ) {
        return handle401Error(authReq, next, authService, router);
      }
      return throwError(() => error);
    })
  );
};

function handle401Error(
  request: Parameters<HttpInterceptorFn>[0],
  next: Parameters<HttpInterceptorFn>[1],
  authService: AuthService,
  router: Router
) {
  if (!isRefreshing) {
    isRefreshing = true;
    refreshTokenSubject.next(null);

    return authService.refreshAccessToken().pipe(
      switchMap((res) => {
        isRefreshing = false;
        refreshTokenSubject.next(res.accessToken);

        const retriedReq = request.clone({
          setHeaders: { Authorization: `Bearer ${res.accessToken}` },
        });
        return next(retriedReq);
      }),
      catchError((refreshErr) => {
        isRefreshing = false;
        refreshTokenSubject.next(null);
        authService.logout();
        router.navigate(['/auth']);
        return throwError(() => refreshErr);
      })
    );
  }

  // D'autres requêtes ont déjà reçu 401 pendant le refresh en cours :
  // on attend le nouveau token puis on rejoue la requête.
  return refreshTokenSubject.pipe(
    filter((token): token is string => token !== null),
    take(1),
    switchMap((token) => {
      const retriedReq = request.clone({
        setHeaders: { Authorization: `Bearer ${token}` },
      });
      return next(retriedReq);
    })
  );
}