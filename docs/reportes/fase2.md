# Reporte — Fase 2: Adaptación de `Access`, provisión de ADMIN y cierre de sesión

> Numeración: esta "Fase 2" corresponde a la **Fase 4** de `docs/Prompt_Auth0_Gem.md`
> (las Fases 2 y 3 del documento se cubrieron en `fase1.md`).

## Archivos

| Archivo | Cambio |
|---|---|
| `src/app/pages/access/access.ts` | Reescrito. Sin formularios, sin `FormsModule` y sin acceso demo. Maneja la carga, los errores, el caso sin rol, la sincronización y la redirección. |
| `src/app/pages/access/access.html` | Se quitaron los formularios de correo/contraseña, el selector de rol, la recuperación local y el bloque "Acceso de demostración". Ahora hay botones de Universal Login. |
| `src/app/pages/access/access.scss` | Se agregaron `.auth-actions` y `.status`. |
| `src/app/core/services/admin-user-provisioning.service.ts` | **Nuevo.** `createTutor()` y `createAdvisor()`. |
| `src/app/core/services/auth.service.ts` | `login()` y `signup()` regresan a la vista de acceso. Se agregaron `SIGNUP_ROUTE` y `sanitizeReturnTo()`. |
| `src/app/app.config.ts` | `errorPath: '/login'`: los errores del callback de Auth0 se muestran en la vista de acceso. |
| `src/app/app.routes.ts` | `/recuperar` redirige a `/login`. Auth0 gestiona la recuperación de contraseña. |
| `src/app/layout/student-layout/student-layout.ts` | `logout()` solo llama a `auth.logout()`. |
| `src/app/pages/staff/staff.ts` | `logout()` solo llama a `auth.logout()`. Se quitó la inyección de `Router`, que ya no se usaba. |

## Comportamiento de `Access`

### Landing (`/`)
- **Sin sesión:** el encabezado muestra "Iniciar sesión" y "Crear cuenta de estudiante".
- **Con sesión y rol:** el encabezado muestra "Ir a mi espacio".
- Se quitó la sección "Probar como…" (demo por rol). En su lugar está "Cómo acceder":
  - Estudiante: registro público.
  - Tutor y asesor: los da de alta un administrador y solo inician sesión.
  - Admin: cuenta creada previamente.

### `/login`
- Un botón **Iniciar sesión** para todos los roles, que llama a `auth.login(returnTo)`.
- Aviso: la contraseña se restablece desde la pantalla de Auth0.
- Enlace al registro de estudiante.

### `/registro`
- Un botón **Crear cuenta de estudiante**, que llama a `auth.registerStudent()` (`screen_hint: 'signup'`).
- No hay selector de rol.
- Aviso de que tutores y asesores reciben su acceso por medio de un administrador.

### Estados
- **Carga:** mientras `isLoading$` es `true`, se muestra "Verificando tu sesión…". Durante la sincronización, "Preparando tu espacio…".
- **Error:** si Auth0 devuelve un error (`error$`), se muestra un mensaje.
- **Sin rol:** se cubren dos casos, el token sin roles válidos y `?motivo=sin-rol` enviado por el guard. Se muestra un mensaje y el botón "Cerrar sesión". **No hay redirección automática, así que no se forma un bucle.**

### Flujo al volver de Auth0
1. `login()` y `signup()` guardan `appState.target` apuntando a `/login?returnTo=…` o a `/registro`. Tras el callback, el SDK navega ahí.
2. Si el usuario está autenticado y tiene rol, se llama a `syncCurrentUser()` (`POST /users/me/sync`).
3. Después se redirige con `replaceUrl`:
   - a `returnTo`, si es una ruta interna segura;
   - si no, a la ruta de inicio del rol, o a `/diagnostico` si es un estudiante nuevo.
4. **Si el backend no responde,** no se bloquea el acceso: se registra un `console.warn`. Si el usuario venía de `/registro` se trata como estudiante nuevo (va a `/diagnostico`); si no, va a su ruta de inicio.

**Seguridad de `returnTo`:** `sanitizeReturnTo()` solo acepta rutas internas. Rechaza `//host`, `/\host`, URLs absolutas y las propias vistas de acceso. Así se evitan open redirects y ciclos.

## Provisión de ADMIN

`AdminUserProvisioningService`:
- `createTutor(req)` llama a `POST {apiBaseUrl}/users/tutors`.
- `createAdvisor(req)` llama a `POST {apiBaseUrl}/users/advisors`.
- Ambos envían `CreateStaffUserRequest { name, email }` y reciben `StaffUserResponse`.
- El interceptor adjunta el Access Token porque estas URLs están dentro de `allowedList`. La autorización real la aplica el backend.
- **No hay vista que lo use todavía.** Las rutas `/admin/...` siguen pendientes (TODO en `app.routes.ts`).

## Cierre de sesión

`StudentLayout` y `Staff` llaman a `auth.logout()`. Este método cierra la sesión en Auth0 y regresa a `window.location.origin`. Se quitó el `navigateByUrl('/login')`, que era redundante.

## Resultado de `ng build`

✅ Compila sin errores.
⚠️ Queda el warning de budget que ya existía (913 kB contra el límite de 500 kB; está debajo del límite de error de 1 MB).

## Pendiente / por validar

- **Prueba en navegador (DoD de las Fases 4 y 5):** no se hizo, porque `clientId` y `audience` siguen siendo placeholders. Con los valores reales, en la *Application* de Auth0 hay que registrar `http://localhost:4200` en **Allowed Callback URLs**, **Allowed Logout URLs** y **Allowed Web Origins**.
- **Contratos del backend supuestos:**
  - respuesta de `/users/me/sync`: `{ isNewStudent }`;
  - cuerpo y respuesta de `/users/tutors` y `/users/advisors`.
- **Vista de administración** (`/admin/inicio`) para usar `AdminUserProvisioningService` y quitar `ADMIN` de `asesor/:section`.
- **CSS sin uso:** en `access.scss` quedan reglas de los formularios que se quitaron (`.password`, `.role-picker`, `.consent`, inputs). No afectan, pero pueden limpiarse.
- **Textos de "datos ficticios":** `Staff` y otras vistas todavía muestran textos como "Entorno de demostración". Corresponden a los datos de ejemplo, no a la autenticación.
