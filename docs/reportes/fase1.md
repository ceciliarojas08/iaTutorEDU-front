# Reporte — Fase 1: AuthService, mapeo de roles y `roleGuard`

> Numeración: esta "Fase 1" corresponde a las Fases 2 y 3 de `docs/Prompt_Auth0_Gem.md`
> (la configuración de `app.config.ts` ya se hizo en la iteración anterior).

## Archivos modificados

| Archivo | Cambio |
|---|---|
| `src/app/core/services/auth.service.ts` | Reescrito. Se eliminaron las cuentas demo, el hash SHA-256 en el navegador y la sesión en `sessionStorage`/`localStorage`. Ahora envuelve el `AuthService` de `@auth0/auth0-angular`. |
| `src/app/core/guards/role.guard.ts` | `roleGuard(...roles)` es reactivo y devuelve `Observable<boolean \| UrlTree>`. Acepta varios roles. |
| `src/app/app.routes.ts` | Se usan los roles oficiales. `asesor/:section` acepta `ASESOR_ACADEMICO` y `ADMIN` (de forma temporal). Se dejó un TODO para las rutas `/admin`. |
| `src/app/pages/staff/staff.ts` | Ajuste mínimo: `isTutor` compara contra `'TUTOR'` y la etiqueta tolera `role === null`. |
| `src/app/pages/access/access.ts` | Ajuste mínimo **temporal** para que compile (ver más abajo). |
| `src/app/pages/access/access.html` | Ajuste mínimo: `role!=='student'` cambia a `role!=='ESTUDIANTE'`. |

### API pública de `AuthService`

- Observables: `isLoading$`, `isAuthenticated$`, `error$`, `user$` (`AppUser | null`), `roles$`, `primaryRole$`.
- Signal `user()`: copia síncrona para los componentes que ya lo usaban. Cuando `roleGuard` deja pasar, ya está cargado.
- Métodos:
  - `login(returnTo?)`
  - `signup()` con `screen_hint: 'signup'`, más el alias `registerStudent()`
  - `logout()`, que regresa a `window.location.origin`
  - `syncCurrentUser()`, que llama a `POST {apiBaseUrl}/users/me/sync`
  - `getHomeRouteForRole(role, isNewStudent?)`
- `scoped(key)` se conserva. Solo genera la llave de los datos locales de la app por usuario (ahora usa el `sub` de Auth0). **No** guarda la sesión.
- Los roles se leen **solo** del claim `environment.auth0.rolesClaim` (`https://api.iatutoredu.com/roles`) dentro de `idTokenClaims$`. Se descartan los valores que no son `AppRole`.
- `user$` usa `shareReplay(1)` porque `idTokenClaims$` del SDK no comparte su suscripción. Así, el guard y el signal leen el mismo valor.

## Mapeo de roles y rutas

| Rol (claim Auth0) | HOME | Rutas que permite |
|---|---|---|
| `ESTUDIANTE` | `/dashboard` (o `/diagnostico` con `getHomeRouteForRole(role, true)`) | Layout de estudiante |
| `TUTOR` | `/tutor/inicio` | `tutor/:section` |
| `ASESOR_ACADEMICO` | `/asesor/inicio` | `asesor/:section` |
| `ADMIN` | `/asesor/inicio` **(temporal)** | `asesor/:section` |
| *(sin rol válido)* | `/login?motivo=sin-rol` | Ninguna ruta protegida |

- **ADMIN:** `/admin/inicio` todavía no existe, así que `HOME.ADMIN = '/asesor/inicio'`. Esa ruta acepta `ADMIN`; si no lo aceptara, el guard redirigiría en bucle. Cuando exista la vista de admin hay que cambiar `HOME.ADMIN`, crear las rutas `/admin/...` con `roleGuard('ADMIN')` y quitar `ADMIN` de `asesor/:section`. Está marcado con un TODO en `app.routes.ts`.
- **Varios roles:** el rol principal se elige con esta prioridad: `ADMIN` > `ASESOR_ACADEMICO` > `TUTOR` > `ESTUDIANTE`. El guard deja pasar si el usuario tiene **cualquiera** de los roles permitidos en la ruta.

### Flujo del guard
1. Espera a `isLoading$ === false`, para que recargar con F5 no rebote al usuario.
2. Si no está autenticado, redirige a `/login?returnTo=<url>`.
3. Si tiene un rol permitido, deja pasar.
4. Si tiene otro rol válido, lo envía a su HOME. Cada HOME acepta su propio rol, así que no hay bucle.
5. Si no tiene ningún rol válido, lo envía a `/login?motivo=sin-rol`. Esa ruta es pública y no tiene guard, así que tampoco hay bucle.

## Resultado de `ng build`

✅ Compila sin errores.
⚠️ Queda el warning de budget que ya existía (bundle inicial de 915 kB contra el límite de 500 kB; está debajo del límite de error de 1 MB). Es el mismo que en la Fase 0.

## Ajustes mínimos temporales en `Access` (para la Fase 2)

La interfaz **no** se rediseñó. Solo se hizo lo necesario para que compile sin el login demo:
- `submit()`: en modo `register` llama a `auth.signup()`; en modo `login` llama a `auth.login()`. **El correo, la contraseña y el rol del formulario se ignoran.**
- `enter(role)` (botones "Acceso de demostración"): ahora llama a `auth.login()`. El rol elegido se ignora.
- `currentHome` usa `getHomeRouteForRole(...)`.
- La lista `roles` y el selector de rol usan `AppRole`. El selector sigue visible, pero **no tiene ningún efecto**.

**Pendiente para la Fase 2:**
- Quitar los formularios de correo y contraseña, el selector de rol, la recuperación local y el bloque "Acceso de demostración".
- Mostrar `isLoading$` y `error$`.
- Manejar `?returnTo=` (pasarlo a `login(returnTo)`) y `?motivo=sin-rol` (mostrar un mensaje y **no** redirigir automáticamente, para evitar un bucle).
- Al volver autenticado: llamar a `syncCurrentUser()` y redirigir a HOME o a `/diagnostico`.
- El campo `router` de `Access` quedó sin usar; se usará en esa redirección.
- `StudentLayout.logout()` y `Staff.logout()` ya llaman al nuevo `auth.logout()`, que redirige a Auth0. El `navigateByUrl('/login')` que viene después es redundante y conviene revisarlo en la Fase 4.

**Supuesto por validar con el backend:** la respuesta de `POST /users/me/sync` se tipó como `{ isNewStudent: boolean }`. Hay que ajustarla al contrato real de Spring Boot.
