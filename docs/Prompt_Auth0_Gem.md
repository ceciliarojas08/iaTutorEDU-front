# Flujo de Trabajo para Agentes de Código: Integración de Auth0 en Angular

**Proyecto:** iaTutorEDU (Frontend Web / PWA)

**Stack:** Angular `^22.2.0` (Standalone), TypeScript `~6.0.2`

**Proveedor de identidad:** Auth0 (Universal Login + OIDC/JWT)

**Backend objetivo:** Microservicio Administrativo Spring Boot (`http://localhost:8080/api/v1`)

**Contexto:** Sustitución de la autenticación local de demostración por Auth0 real para el prototipo operativo.

## 0. Reglas Globales para los Agentes (Guardrails)

Todo agente que ejecute una fase de este plan **debe cumplir estrictamente** las siguientes reglas:

1. **Cero secretos en el frontend:** Una SPA es un cliente público. Solo se usan `domain`, `clientId` y `audience`. **Nunca** incluir `client_secret` ni credenciales M2M de Auth0 Management API en el frontend.
2. **No degradar Angular ni usar patrones obsoletos:** El proyecto es **Angular 22 standalone** (`bootstrapApplication` en `src/main.ts`). No crear `AppModule`, no usar `AuthModule.forRoot()` y no degradar la versión de Angular para copiar ejemplos viejos. Usar exclusivamente `provideAuth0(...)`, `provideHttpClient(...)`, `authHttpInterceptorFn` y guards funcionales. Evitar casts inseguros como `as any`.
3. **Una sola fuente de identidad:** Retirar por completo la lógica de autenticación local demo (cuentas ficticias, hashes en el navegador y persistencia manual de sesión en `localStorage`/`sessionStorage`) para evitar estados inconsistentes.
4. **Roles únicamente desde el claim confiable:** Nunca confiar en un rol seleccionado en un formulario del navegador. Leer los roles exclusivamente desde el custom claim configurado en Auth0 (`https://api.iatutoredu.com/roles`).
5. **Access Token para APIs, nunca ID Token:** El interceptor HTTP debe adjuntar el **Access Token** (con el `audience` del backend Spring Boot) únicamente a las URLs declaradas en `allowedList`.
6. **Validación obligatoria al cierre de cada fase:** Ninguna fase se considera terminada si `npm run build` falla o si existen errores de compilación de TypeScript.

## Modelo de Registro y Provisión de Usuarios

* **`ESTUDIANTE` (Auto-registro público):** El estudiante se registra por su cuenta desde la plataforma mediante Auth0 Universal Login (`screen_hint: 'signup'`). La Action `Post Login` de Auth0 le asigna `['ESTUDIANTE']` por defecto si no tiene roles previos. Al volver autenticado, Angular llama a `POST /api/v1/users/me/sync` para crear/vincular su perfil en MySQL y lo dirige a `/diagnostico` (si es nuevo) o a `/dashboard`.
* **`ADMIN` (Pre-generado):** Las cuentas de administrador se crean previamente en Auth0 con el rol `ADMIN`; únicamente inician sesión en la plataforma.
* **`TUTOR` y `ASESOR_ACADEMICO` (Alta exclusiva por `ADMIN`):** No existe auto-registro público para estos roles. Un usuario con rol `ADMIN` los da de alta desde la plataforma consumiendo los endpoints protegidos de Spring Boot (`POST /api/v1/users/tutors` y `POST /api/v1/users/advisors`); posteriormente, tutores y asesores solo usan **Iniciar sesión**.

## Fase 0: Dependencias y Configuración de Entornos

**Objetivo:** Instalar el SDK oficial de Auth0 verificando compatibilidad con Angular 22 y crear la estructura de entornos que actualmente no existe en el repositorio.

### Tareas del agente

1. **Instalación del SDK oficial:**
   * Instalar la versión más reciente compatible de `@auth0/auth0-angular` (`npm install @auth0/auth0-angular`).
   * Verificar que no existan conflictos críticos de `peerDependencies` con Angular `^22.2.0` y TypeScript `~6.0.2`. Documentar la versión instalada si se requiere algún ajuste de compatibilidad.
2. **Creación de archivos de entorno:**
   * Crear `src/environments/environment.ts` (desarrollo local):

     ```typescript
     export const environment = {
       production: false,
       apiBaseUrl: 'http://localhost:8080/api/v1',
       auth0: {
         domain: 'dev-6uiton058obgdwka.us.auth0.com',
         clientId: '<AUTH0_CLIENT_ID>',
         audience: '<AUTH0_API_AUDIENCE>',
         rolesClaim: 'https://api.iatutoredu.com/roles',
       },
     };
     ```

   * Crear `src/environments/environment.prod.ts` con la misma estructura preparada para AWS (CloudFront + API Gateway) usando placeholders claros para despliegue.
   * Verificar en `angular.json` que `configurations.production.fileReplacements` reemplace `src/environments/environment.ts` por `src/environments/environment.prod.ts`.

### Criterio de aceptación (DoD)

* [ ] `@auth0/auth0-angular` instalado y registrado en `package.json`.
* [ ] `src/environments/environment.ts` y `src/environments/environment.prod.ts` creados y conectados en `angular.json`.
* [ ] `npm run build` compila sin errores.

## Fase 1: Configuración Standalone (`app.config.ts`) e Interceptor HTTP

**Objetivo:** Registrar Auth0 y `HttpClient` en la configuración standalone de la aplicación para habilitar la autenticación y el envío automático del Access Token hacia Spring Boot.

### Tareas del agente

1. **Configurar `src/app/app.config.ts`:**
   * Registrar `provideHttpClient(withInterceptors([authHttpInterceptorFn]))`.
   * Registrar `provideAuth0(...)` con:
     * `domain: environment.auth0.domain`
     * `clientId: environment.auth0.clientId`
     * `authorizationParams`:
       * `redirect_uri: window.location.origin`
       * `audience: environment.auth0.audience`
     * `httpInterceptor`:
       * `allowedList`: incluir únicamente `{ uri: `${environment.apiBaseUrl}/*` }` para evitar fugas de tokens a terceros.
   * Asegurar que el acceso a `window.location.origin` sea seguro (si el proyecto llegara a habilitar SSR en el futuro, documentar o resguardar el acceso).

### Criterio de aceptación (DoD)

* [ ] `app.config.ts` registra `provideHttpClient` con `authHttpInterceptorFn` y `provideAuth0` sin casts `as any`.
* [ ] La aplicación arranca en `http://localhost:4200` sin errores en consola.

## Fase 2: Refactorización de `AuthService`, Sincronización y Mapeo de Roles

**Objetivo:** Reemplazar la autenticación local demo en `src/app/core/services/auth.service.ts` por un servicio envoltorio reactivo conectado al SDK de Auth0, con sincronización contra Spring Boot y alineado a los roles reales del backend.

### Mapeo de roles acordado (Auth0 / Backend → Rutas Frontend)

| Rol en Auth0 (`https://api.iatutoredu.com/roles`) | Rol anterior (demo) | Ruta de inicio (`HOME`) |
|---|---|---|
| `ESTUDIANTE` | `student` | `/dashboard` (o `/diagnostico` si es estudiante recién registrado) |
| `TUTOR` | `tutor` | `/tutor/inicio` |
| `ASESOR_ACADEMICO` | `advisor` | `/asesor/inicio` |
| `ADMIN` | *(nuevo)* | `/admin/inicio` *(o `/asesor/inicio` temporalmente hasta crear la vista de administración)* |

### Tareas del agente

1. **Limpieza de autenticación demo en `src/app/core/services/auth.service.ts`:**
   * Eliminar cuentas de demostración hardcodeadas, cálculo de hashes en navegador y lectura/escritura manual de sesiones en `sessionStorage`/`localStorage`.
2. **Integración con `AuthService` de `@auth0/auth0-angular`:**
   * Inyectar el servicio oficial de Auth0 (`Auth0Service`) y `HttpClient`, exponiendo estado reactivo claro para componentes y guards:
     * `isAuthenticated$`
     * `isLoading$`
     * `user$`
     * `roles$`: `Observable<AppRole[]>` extraído de `idTokenClaims$` leyendo la clave `environment.auth0.rolesClaim`. (Los estudiantes recién auto-registrados recibirán `['ESTUDIANTE']` desde Auth0).
     * `primaryRole$`: rol principal resuelto (o `null` como respaldo defensivo si llegara vacío).
   * Exponer métodos:
     * `login(returnTo?: string)` → `loginWithRedirect(...)`
     * `registerStudent()` → `loginWithRedirect({ authorizationParams: { screen_hint: 'signup' } })` (auto-registro exclusivo para estudiantes).
     * `syncCurrentUser()` → llama a `POST ${environment.apiBaseUrl}/users/me/sync` para sincronizar/crear el perfil en MySQL y conocer si un estudiante nuevo debe pasar primero por `/diagnostico`.
     * `logout()` → `logout({ logoutParams: { returnTo: window.location.origin } })`
     * `getHomeRouteForRole(role: AppRole | null, isNewStudent?: boolean)` → devuelve la ruta según la tabla de mapeo (si `role` es `null`, devuelve ruta de acceso sin provocar bucle).

### Criterio de aceptación (DoD)

* [ ] No quedan referencias a cuentas demo ni contraseñas/hashes en `auth.service.ts`.
* [ ] Los roles se leen exclusivamente desde `https://api.iatutoredu.com/roles` en el token de Auth0.
* [ ] El tipado `AppRole` contempla `ESTUDIANTE`, `TUTOR`, `ASESOR_ACADEMICO` y `ADMIN`.
* [ ] Existe el método de sincronización con Spring Boot (`POST /api/v1/users/me/sync`).

## Fase 3: Actualización de `roleGuard` y Rutas (`app.routes.ts`)

**Objetivo:** Hacer que las guardas de navegación esperen la hidratación del estado de Auth0 (evitando rebotes al recargar con F5) y validen los roles reales antes de permitir el acceso.

### Tareas del agente

1. **Actualizar `roleGuard`:**
   * Convertir el guard en reactivo (retornando `Observable<boolean | UrlTree>`):
     1. Esperar a que `isLoading$` emita `false` (`filter(loading => !loading), take(1)`).
     2. Verificar `isAuthenticated$`. Si no está autenticado, redirigir a la pantalla pública de acceso (o disparar login).
     3. Consultar `roles$` y validar si incluye alguno de los roles permitidos en la ruta.
     4. Si está autenticado pero no tiene el rol requerido:
        * Si tiene otro rol válido, redirigir a su ruta `HOME`.
        * Si por alguna anomalía no tiene ningún rol asignado, redirigir a una vista/estado seguro evitando bucles infinitos de redirección.
2. **Actualizar `src/app/app.routes.ts`:**
   * Actualizar las definiciones de roles en `data` de las rutas de `StudentLayout`, tutor y asesor para usar los nombres oficiales (`ESTUDIANTE`, `TUTOR`, `ASESOR_ACADEMICO`, `ADMIN`).
   * Dejar contemplada la protección con rol `ADMIN` para las rutas administrativas donde se dará de alta a tutores (`POST /api/v1/users/tutors`) y asesores académicos (`POST /api/v1/users/advisors`).

### Criterio de aceptación (DoD)

* [ ] Recargar (F5) una ruta protegida como `/dashboard`, `/tutor/inicio` o `/asesor/inicio` mantiene al usuario en la ruta sin rebotarlo al login.
* [ ] Un usuario con rol `ESTUDIANTE` no puede entrar a `/tutor/inicio`, `/asesor/inicio` ni rutas de `ADMIN`.
* [ ] Un usuario autenticado sin rol asignado no entra en bucle infinito ni accede a rutas protegidas.

## Fase 4: Adaptación de `Access`, Provisión Admin y Cierre de Sesión

**Objetivo:** Reemplazar los formularios manuales de inicio de sesión, registro y recuperación por Auth0 Universal Login, reflejando claramente que el registro público es solo para estudiantes, y conectar el cierre de sesión en todos los layouts.

### Tareas del agente

1. **Refactorizar `src/app/pages/access/access.ts` y su plantilla:**
   * Eliminar formularios manuales de correo/contraseña, **eliminar cualquier selector de rol en el registro** y retirar el flujo local de recuperación de contraseña (Auth0 Universal Login gestiona estos flujos).
   * Conectar el botón de **Iniciar sesión** (para todos los roles: estudiante, tutor, asesor y admin) a `authService.login()`.
   * Conectar el botón de **Crear cuenta de estudiante / Registrarse** a `authService.registerStudent()`. Indicar visualmente si es necesario que tutores y asesores reciben sus accesos por medio de un administrador.
   * Mostrar un estado de carga mientras `isLoading$` sea `true` (durante el retorno del callback de Auth0) y mostrar un mensaje claro si Auth0 retorna un error (`error$`).
   * Al regresar autenticado a esta vista: ejecutar `syncCurrentUser()` (cuando el backend esté disponible) y redirigir automáticamente a la ruta `HOME` correspondiente (o `/diagnostico` si es estudiante nuevo).
2. **Servicio de provisión para `ADMIN` (preparación):**
   * Crear un servicio ligero (ej. `AdminUserProvisioningService`) que encapsule las llamadas HTTP a `POST ${environment.apiBaseUrl}/users/tutors` y `POST ${environment.apiBaseUrl}/users/advisors` para ser consumido desde la vista administrativa de alta de personal.
3. **Conectar cierre de sesión en los layouts:**
   * Revisar los botones de cerrar sesión en `StudentLayout`, vista de tutor y vista de asesor para asegurar que todos invoquen `authService.logout()`.

### Criterio de aceptación (DoD)

* [ ] El botón de iniciar sesión redirige a Auth0 Universal Login y regresa autenticado a `http://localhost:4200`.
* [ ] El botón de registro abre directamente la pestaña de registro (`screen_hint: 'signup'`) en Auth0 y no permite elegir rol desde el navegador.
* [ ] Cerrar sesión limpia la sesión en Auth0 y regresa a `http://localhost:4200`.
* [ ] Existe el servicio tipado para que un `ADMIN` registre tutores y asesores contra el backend.

## Fase 5: Verificación Integral en Local

**Objetivo:** Confirmar de punta a punta que el frontend autentica contra Auth0, respeta el modelo de registro/provisión por rol y envía el Access Token válido al backend Spring Boot.

### Checklist de verificación

* [ ] **Compilación:** `npm run build` finaliza sin errores ni warnings críticos de TypeScript.
* [ ] **Auto-registro de estudiante:** Crear una cuenta nueva desde *Registrarse* en `http://localhost:4200` → confirmar que Auth0 inyecta `ESTUDIANTE`, se invoca `POST /api/v1/users/me/sync` y redirige a `/diagnostico` (o `/dashboard`).
* [ ] **Login por rol:** Probado con cuentas reales en Auth0 para `ADMIN` pre-creado, `TUTOR` (`/tutor/inicio`) y `ASESOR_ACADEMICO` (`/asesor/inicio`).
* [ ] **Persistencia:** Presionar `F5` en una ruta protegida mantiene la sesión activa.
* [ ] **Logout:** Al cerrar sesión y presionar "Atrás" en el navegador, `roleGuard` impide volver a las rutas protegidas.
* [ ] **Interceptor HTTP (JWT hacia Spring Boot):** Al ejecutar una petición `HttpClient` hacia `http://localhost:8080/api/v1/...`, la pestaña *Network* muestra el header `Authorization: Bearer <token>`. Al decodificar ese token en `jwt.io`, se confirman:
  * `aud` coincide con el `audience` de la API Spring Boot.
  * `https://api.iatutoredu.com/roles` contiene el arreglo de roles del usuario.
* [ ] **Actualización documental:** Actualizar `Analisis-Auth0.md` marcando la integración como completada y documentando la ruta definitiva de administración (`/admin/inicio`) y el alta de tutores/asesores.