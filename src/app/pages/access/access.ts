import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, filter, map, of, switchMap, take } from 'rxjs';

import {
  AppUser,
  AuthService,
  ROLE_LABEL,
  UserSyncResponse,
  sanitizeReturnTo,
} from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';

type AccessMode = 'landing' | 'login' | 'register';

/**
 * Estado de la vista de acceso tras volver de Auth0:
 * - `idle`: sin sesión, se muestran los botones de Universal Login.
 * - `syncing`: sesión válida; sincronizando con el backend antes de redirigir.
 * - `no-role`: sesión válida pero sin rol en el token → mensaje, sin redirección (evita bucles).
 */
type AccessPhase = 'idle' | 'syncing' | 'no-role';

@Component({
  selector: 'app-access',
  imports: [RouterLink],
  templateUrl: './access.html',
  styleUrl: './access.scss',
})
export class Access {
  protected readonly theme = inject(ThemeService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly mode = this.route.snapshot.data['mode'] as AccessMode;
  private readonly returnTo = sanitizeReturnTo(this.route.snapshot.queryParamMap.get('returnTo'));

  protected readonly labels = ROLE_LABEL;
  protected readonly user = this.auth.user;
  protected readonly isLoading = toSignal(this.auth.isLoading$, { initialValue: true });
  protected readonly authError = toSignal(
    this.auth.error$.pipe(map((e) => `No se pudo completar el acceso: ${e.message || 'error desconocido'}.`)),
    { initialValue: '' },
  );
  protected readonly phase = signal<AccessPhase>(
    this.route.snapshot.queryParamMap.get('motivo') === 'sin-rol' ? 'no-role' : 'idle',
  );

  constructor() {
    if (this.mode !== 'landing') this.resumeAuthenticatedSession();
  }

  protected get currentHome(): string {
    return this.auth.getHomeRouteForRole(this.user()?.role ?? null);
  }

  protected login(): void {
    this.auth.login(this.returnTo ?? undefined);
  }

  /** Registro público exclusivo para estudiantes. */
  protected signup(): void {
    this.auth.registerStudent();
  }

  protected logout(): void {
    this.auth.logout();
  }

  /**
   * Si el usuario vuelve autenticado de Auth0 (o ya tenía sesión), sincroniza su perfil
   * y lo envía a `returnTo` o a su HOME (`/diagnostico` si es estudiante nuevo).
   */
  private resumeAuthenticatedSession(): void {
    this.auth.isLoading$
      .pipe(
        filter((loading) => !loading),
        take(1),
        switchMap(() => this.auth.user$.pipe(take(1))),
        filter((user): user is AppUser => user !== null),
        switchMap((user) => {
          if (!user.role) {
            this.phase.set('no-role');
            return of(null);
          }
          this.phase.set('syncing');
          return this.auth.syncCurrentUser().pipe(
            catchError((err: unknown) => {
              // Backend no disponible: no bloquear el acceso. Un registro recién hecho se
              // trata como estudiante nuevo para no saltarse el diagnóstico.
              console.warn('[Access] No se pudo sincronizar con el backend:', err);
              return of<UserSyncResponse>({ isNewStudent: this.mode === 'register' });
            }),
            map((sync) => this.returnTo ?? this.auth.getHomeRouteForRole(user.role, sync.isNewStudent)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((target) => {
        if (target) void this.router.navigateByUrl(target, { replaceUrl: true });
      });
  }
}
