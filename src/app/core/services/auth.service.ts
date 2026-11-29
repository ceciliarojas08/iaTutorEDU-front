import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AuthService as Auth0Service, IdToken } from '@auth0/auth0-angular';
import { Observable, map, shareReplay } from 'rxjs';

import { environment } from '../../../environments/environment';

/** Roles oficiales emitidos por Auth0 en el claim `environment.auth0.rolesClaim`. */
export type AppRole = 'ESTUDIANTE' | 'TUTOR' | 'ASESOR_ACADEMICO' | 'ADMIN';

export const APP_ROLES: readonly AppRole[] = ['ESTUDIANTE', 'TUTOR', 'ASESOR_ACADEMICO', 'ADMIN'];

export const ROLE_LABEL: Record<AppRole, string> = {
  ESTUDIANTE: 'Alumno',
  TUTOR: 'Tutor humano',
  ASESOR_ACADEMICO: 'Asesor académico',
  ADMIN: 'Administrador',
};

/** Ruta pública segura: no tiene guard, por lo que nunca provoca bucles de redirección. */
export const ACCESS_ROUTE = '/login';
/** Vista pública de registro de estudiantes (destino de retorno tras `signup()`). */
export const SIGNUP_ROUTE = '/registro';

/**
 * Acepta solo rutas internas de la app (evita open redirects como `//evil.com` o `https://...`)
 * y descarta las vistas de acceso para no generar ciclos.
 */
export function sanitizeReturnTo(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null;
  const path = value.split(/[?#]/)[0];
  if (path === '/' || path === ACCESS_ROUTE || path === SIGNUP_ROUTE) return null;
  return value;
}

/**
 * Ruta de inicio por rol.
 * ADMIN: la vista `/admin/inicio` aún no existe; temporalmente se envía a `/asesor/inicio`
 * (esa ruta acepta ADMIN en `app.routes.ts`). Cambiar a `/admin/inicio` al crear la vista.
 */
export const HOME: Record<AppRole, string> = {
  ESTUDIANTE: '/dashboard',
  TUTOR: '/tutor/inicio',
  ASESOR_ACADEMICO: '/asesor/inicio',
  ADMIN: '/asesor/inicio',
};

/** Prioridad para resolver el rol principal si el usuario tiene varios. */
const ROLE_PRIORITY: readonly AppRole[] = ['ADMIN', 'ASESOR_ACADEMICO', 'TUTOR', 'ESTUDIANTE'];

export interface AppUser {
  /** `sub` de Auth0. */
  id: string;
  name: string;
  email: string;
  roles: AppRole[];
  /** Rol principal resuelto, o `null` si el token no trae ningún rol válido. */
  role: AppRole | null;
}

/** Respuesta esperada de `POST /users/me/sync` (ajustar al contrato real del backend). */
export interface UserSyncResponse {
  isNewStudent: boolean;
}

function isAppRole(value: unknown): value is AppRole {
  return typeof value === 'string' && (APP_ROLES as readonly string[]).includes(value);
}

/** Lee los roles exclusivamente desde el custom claim del token emitido por Auth0. */
function extractRoles(claims: IdToken): AppRole[] {
  const raw: unknown = claims[environment.auth0.rolesClaim];
  return Array.isArray(raw) ? raw.filter(isAppRole) : [];
}

function resolvePrimaryRole(roles: readonly AppRole[]): AppRole | null {
  return ROLE_PRIORITY.find((r) => roles.includes(r)) ?? null;
}

function toAppUser(claims: IdToken | null | undefined): AppUser | null {
  if (!claims) return null;
  const sub: unknown = claims['sub'];
  const roles = extractRoles(claims);
  return {
    id: typeof sub === 'string' ? sub : '',
    name: claims.name ?? claims.nickname ?? '',
    email: claims.email ?? '',
    roles,
    role: resolvePrimaryRole(roles),
  };
}

function browserOrigin(): string | undefined {
  return typeof window !== 'undefined' ? window.location.origin : undefined;
}

/**
 * Envoltorio reactivo sobre el SDK oficial de Auth0.
 * No persiste sesión manualmente: el SDK es la única fuente de identidad.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth0 = inject(Auth0Service);
  private readonly http = inject(HttpClient);

  readonly isLoading$ = this.auth0.isLoading$;
  readonly isAuthenticated$ = this.auth0.isAuthenticated$;
  readonly error$ = this.auth0.error$;

  /**
   * Usuario de la app derivado de `idTokenClaims$`. Se comparte (`shareReplay`) para que
   * guard y componentes lean la misma emisión; el SDK solo emite cuando `isLoading` es `false`.
   */
  readonly user$: Observable<AppUser | null> = this.auth0.idTokenClaims$.pipe(
    map(toAppUser),
    shareReplay({ bufferSize: 1, refCount: false }),
  );
  readonly roles$: Observable<AppRole[]> = this.user$.pipe(map((u) => u?.roles ?? []));
  readonly primaryRole$: Observable<AppRole | null> = this.user$.pipe(map((u) => u?.role ?? null));

  /** Snapshot síncrono para componentes existentes (ya hidratado cuando `roleGuard` deja pasar). */
  readonly user = toSignal(this.user$, { initialValue: null });

  /**
   * Inicia sesión con Auth0 Universal Login (todos los roles).
   * Al volver, el SDK navega a la vista de acceso, que sincroniza con el backend y
   * redirige a `returnTo` (si es una ruta interna segura) o al HOME del rol.
   */
  login(returnTo?: string): void {
    const safe = sanitizeReturnTo(returnTo);
    const target = safe ? `${ACCESS_ROUTE}?returnTo=${encodeURIComponent(safe)}` : ACCESS_ROUTE;
    this.auth0.loginWithRedirect({ appState: { target } }).subscribe();
  }

  /**
   * Auto-registro público, exclusivo para estudiantes (Auth0 asigna `ESTUDIANTE`).
   * Vuelve a `/registro` para sincronizar y enviar al estudiante nuevo a `/diagnostico`.
   */
  signup(): void {
    this.auth0
      .loginWithRedirect({
        appState: { target: SIGNUP_ROUTE },
        authorizationParams: { screen_hint: 'signup' },
      })
      .subscribe();
  }

  /** Alias alineado con la nomenclatura del plan (`registerStudent`). */
  registerStudent(): void {
    this.signup();
  }

  logout(): void {
    this.auth0.logout({ logoutParams: { returnTo: browserOrigin() } }).subscribe();
  }

  /** Sincroniza/crea el perfil del usuario autenticado en el backend (MySQL). */
  syncCurrentUser(): Observable<UserSyncResponse> {
    return this.http.post<UserSyncResponse>(`${environment.apiBaseUrl}/users/me/sync`, {});
  }

  /** Ruta de inicio por rol. Sin rol válido → ruta pública de acceso (sin guard, sin bucle). */
  getHomeRouteForRole(role: AppRole | null, isNewStudent = false): string {
    if (!role) return ACCESS_ROUTE;
    if (role === 'ESTUDIANTE' && isNewStudent) return '/diagnostico';
    return HOME[role];
  }

  /** Llave de almacenamiento de datos de la app (no de sesión) aislada por usuario. */
  scoped(key: string): string {
    return `${key}:${this.user()?.id || 'anonymous'}`;
  }
}
