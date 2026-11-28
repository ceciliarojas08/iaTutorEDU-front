import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { Observable, filter, map, of, switchMap, take } from 'rxjs';

import { ACCESS_ROUTE, AppRole, AuthService } from '../services/auth.service';

/**
 * Guard reactivo basado en Auth0.
 * 1. Espera a que el SDK termine de hidratar (`isLoading$ === false`) → sin rebotes al recargar (F5).
 * 2. Sin autenticar → ruta pública de acceso (con `returnTo` para volver tras el login).
 * 3. Con un rol permitido → acceso.
 * 4. Con otro rol válido → su HOME (cada HOME acepta su propio rol, así que no hay bucle).
 * 5. Sin ningún rol válido → ruta pública de acceso con `motivo=sin-rol` (sin guard, sin bucle).
 */
export const roleGuard =
  (...allowed: AppRole[]): CanActivateFn =>
  (_route, state): Observable<boolean | UrlTree> => {
    const auth = inject(AuthService);
    const router = inject(Router);

    return auth.isLoading$.pipe(
      filter((loading) => !loading),
      take(1),
      switchMap(() => auth.isAuthenticated$.pipe(take(1))),
      switchMap((isAuthenticated) => {
        if (!isAuthenticated) {
          return of(router.createUrlTree([ACCESS_ROUTE], { queryParams: { returnTo: state.url } }));
        }
        return auth.user$.pipe(
          take(1),
          map((user): boolean | UrlTree => {
            const roles = user?.roles ?? [];
            if (roles.some((r) => allowed.includes(r))) return true;

            const home = auth.getHomeRouteForRole(user?.role ?? null);
            if (home === ACCESS_ROUTE) {
              return router.createUrlTree([ACCESS_ROUTE], { queryParams: { motivo: 'sin-rol' } });
            }
            return router.parseUrl(home);
          }),
        );
      }),
    );
  };
