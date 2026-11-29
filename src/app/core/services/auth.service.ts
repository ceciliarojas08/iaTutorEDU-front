import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AuthService as Auth0Service, IdToken } from '@auth0/auth0-angular';
import { Observable, map, shareReplay, tap } from 'rxjs';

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

/** Ruta de inicio por rol. Cada HOME acepta su propio rol en `app.routes.ts` (evita bucles). */
export const HOME: Record<AppRole, string> = {
  ESTUDIANTE: '/dashboard',
  TUTOR: '/tutor/inicio',
  ASESOR_ACADEMICO: '/asesor/inicio',
  ADMIN: '/admin/inicio',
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

/** Los IDs locales pueden ser numéricos o UUID, según el contrato del backend. */
export type LocalUserId = number | string;

/** Respuesta de `POST /users/me/sync`. */
export interface UserSyncResponse {
  isNewStudent: boolean;
  /** Opcionales para admitir el fallback local que solo contiene `isNewStudent`. */
  userId?: LocalUserId | null;
  role?: AppRole | null;
  studentId?: LocalUserId | null;
  tutorId?: LocalUserId | null;
  advisorId?: LocalUserId | null;
}

interface SyncedLocalProfile {
  userId: LocalUserId | null;
  role: AppRole | null;
  studentId: LocalUserId | null;
  tutorId: LocalUserId | null;
  advisorId: LocalUserId | null;
}

const EMPTY_LOCAL_PROFILE: SyncedLocalProfile = {
  userId: null,
  role: null,
  studentId: null,
  tutorId: null,
  advisorId: null,
};

const LOCAL_PROFILE_STORAGE_PREFIX = 'iatutoredu:synced-profile:v1:';

function isLocalUserId(value: unknown): value is LocalUserId {
  return (typeof value === 'number' && Number.isSafeInteger(value)) ||
    (typeof value === 'string' && value.trim().length > 0);
}

function isNullableLocalUserId(value: unknown): value is LocalUserId | null {
  return value === null || isLocalUserId(value);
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
  private readonly localUserId = signal<LocalUserId | null>(null);
  private readonly localRole = signal<AppRole | null>(null);
  private readonly localStudentId = signal<LocalUserId | null>(null);
  private readonly localTutorId = signal<LocalUserId | null>(null);
  private readonly localAdvisorId = signal<LocalUserId | null>(null);
  private storedProfileOwner: string | null = null;

  /** IDs locales del backend, expuestos como signals de solo lectura. */
  readonly userId = this.localUserId.asReadonly();
  readonly studentId = this.localStudentId.asReadonly();
  readonly tutorId = this.localTutorId.asReadonly();
  readonly advisorId = this.localAdvisorId.asReadonly();

  readonly isLoading$ = this.auth0.isLoading$;
  readonly isAuthenticated$ = this.auth0.isAuthenticated$;
  readonly error$ = this.auth0.error$;

  /**
   * Usuario de la app derivado de `idTokenClaims$`. Se comparte (`shareReplay`) para que
   * guard y componentes lean la misma emisión; el SDK solo emite cuando `isLoading` es `false`.
   */
  readonly user$: Observable<AppUser | null> = this.auth0.idTokenClaims$.pipe(
    map(toAppUser),
    tap((user) => this.restoreLocalProfile(user?.id ?? null)),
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
    this.clearLocalProfile();
    this.auth0.logout({ logoutParams: { returnTo: browserOrigin() } }).subscribe();
  }

  /** Sincroniza/crea el perfil del usuario autenticado en el backend (MySQL). */
  syncCurrentUser(): Observable<UserSyncResponse> {
    return this.http
      .post<UserSyncResponse>(`${environment.apiBaseUrl}/users/me/sync`, {})
      .pipe(tap((profile) => this.saveLocalProfile(profile)));
  }

  private storageKey(auth0Sub: string): string {
    return `${LOCAL_PROFILE_STORAGE_PREFIX}${encodeURIComponent(auth0Sub)}`;
  }

  /** Restaura el perfil de esta identidad; así los IDs están disponibles después de F5. */
  private restoreLocalProfile(auth0Sub: string | null): void {
    this.setLocalProfile(EMPTY_LOCAL_PROFILE);
    this.storedProfileOwner = auth0Sub;
    if (!auth0Sub) return;

    try {
      const raw = globalThis.sessionStorage?.getItem(this.storageKey(auth0Sub));
      if (!raw) return;
      const value: unknown = JSON.parse(raw);
      if (!value || typeof value !== 'object') return;
      const profile = value as Partial<SyncedLocalProfile>;
      if (
        !isNullableLocalUserId(profile.userId) ||
        !isNullableLocalUserId(profile.studentId) ||
        !isNullableLocalUserId(profile.tutorId) ||
        !isNullableLocalUserId(profile.advisorId) ||
        !(profile.role === null || isAppRole(profile.role))
      ) return;
      this.setLocalProfile(profile as SyncedLocalProfile);
    } catch {
      // El perfil puede seguir usándose en memoria aunque sessionStorage no esté disponible.
    }
  }

  private saveLocalProfile(response: UserSyncResponse): void {
    const profile: SyncedLocalProfile = {
      // Campos omitidos aparecen solo en el fallback de conectividad; conservan lo restaurado.
      userId: response.userId === undefined
        ? this.localUserId()
        : isNullableLocalUserId(response.userId) ? response.userId : null,
      role: response.role === undefined
        ? this.localRole()
        : response.role && isAppRole(response.role) ? response.role : null,
      studentId: response.studentId === undefined
        ? this.localStudentId()
        : isNullableLocalUserId(response.studentId) ? response.studentId : null,
      tutorId: response.tutorId === undefined
        ? this.localTutorId()
        : isNullableLocalUserId(response.tutorId) ? response.tutorId : null,
      advisorId: response.advisorId === undefined
        ? this.localAdvisorId()
        : isNullableLocalUserId(response.advisorId) ? response.advisorId : null,
    };
    this.setLocalProfile(profile);

    const auth0Sub = this.user()?.id;
    this.storedProfileOwner = auth0Sub || null;
    if (!auth0Sub) return;
    try {
      globalThis.sessionStorage?.setItem(this.storageKey(auth0Sub), JSON.stringify(profile));
    } catch {
      // La sincronización y los IDs en memoria siguen funcionando si el navegador bloquea storage.
    }
  }

  private clearLocalProfile(): void {
    const owner = this.storedProfileOwner ?? this.user()?.id ?? null;
    if (owner) {
      try {
        globalThis.sessionStorage?.removeItem(this.storageKey(owner));
      } catch {
        // El cierre de Auth0 no debe depender del acceso a sessionStorage.
      }
    }
    this.storedProfileOwner = null;
    this.setLocalProfile(EMPTY_LOCAL_PROFILE);
  }

  private setLocalProfile(profile: SyncedLocalProfile): void {
    this.localUserId.set(profile.userId);
    this.localRole.set(profile.role);
    this.localStudentId.set(profile.studentId);
    this.localTutorId.set(profile.tutorId);
    this.localAdvisorId.set(profile.advisorId);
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
