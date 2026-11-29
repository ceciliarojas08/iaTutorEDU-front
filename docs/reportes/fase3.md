# Reporte — Fase 3: Cierre del frontend (vista ADMIN, limpieza de CSS y textos)

> Fase de cierre del frontend antes del backend. Parte del estado del commit
> `bf5c514` (Fase 2). **No se modificaron** `app.config.ts`, `environment.ts`
> ni el flujo de login/registro. Los cambios locales que tiene `environment.ts`
> ya existían antes de esta fase y no son de este trabajo.

## Archivos

### Creados

| Archivo | Descripción |
|---|---|
| `src/app/pages/admin/admin.ts` | Componente standalone `Admin` con formularios reactivos, validaciones, estados y manejo de errores HTTP. |
| `src/app/pages/admin/admin.html` | Layout de administración (sidebar, encabezado y pestañas) con el formulario de alta. |
| `src/app/pages/admin/admin.scss` | Solo estilos propios: pestañas, aviso de error, formulario y errores de campo. |

### Modificados

| Archivo | Cambio |
|---|---|
| `src/app/app.routes.ts` | Nuevas rutas `admin` y `admin/inicio`. Se quitó `ADMIN` de `asesor/:section`, que ahora solo acepta `ASESOR_ACADEMICO`. También se borró el TODO temporal. |
| `src/app/core/services/auth.service.ts` | `HOME.ADMIN = '/admin/inicio'`. Se borró el comentario de la solución temporal. |
| `src/app/pages/access/access.scss` | Se eliminaron 9 reglas huérfanas (ver más abajo). |
| `src/app/pages/staff/staff.html` | Textos ajustados (ver más abajo). |
| `src/app/pages/staff/staff.ts` | Aviso: "Sesión actualizada en la demostración." cambia a "Sesión actualizada." |
| `src/app/layout/student-layout/student-layout.html` | Texto del banner ajustado. |
| `src/app/shared/components/video-call/video-call.html` | "Demostración local" cambia a "Vista previa". |

## Ruta `/admin/inicio`

### Rutas

```ts
{path:'admin',pathMatch:'full',redirectTo:'admin/inicio'},
{path:'admin/inicio',component:Admin,canActivate:[roleGuard('ADMIN')],title:'Administración | iaTutorEDU'},
```

### Mapeo de roles actualizado

| Rol | Ruta de inicio | Rutas que permite |
|---|---|---|
| `ESTUDIANTE` | `/dashboard` (o `/diagnostico` si es estudiante nuevo) | Layout de estudiante |
| `TUTOR` | `/tutor/inicio` | `tutor/:section` |
| `ASESOR_ACADEMICO` | `/asesor/inicio` | `asesor/:section` |
| `ADMIN` | `/admin/inicio` | `admin/inicio` |
| *(sin rol válido)* | `/login?motivo=sin-rol` | Ninguna ruta protegida |

Cada ruta de inicio acepta su propio rol, así que el guard no puede formar un bucle.

### Vista `Admin`

**Estilo.** Usa `styleUrls: ['../staff/staff.scss', './admin.scss']`: reutiliza los estilos de `Staff` (barra lateral, encabezado, paneles, avisos, botones) sin duplicarlos.

**Estructura:**
- Barra lateral con:
  - el nombre del usuario (o su correo si no hay nombre);
  - la etiqueta "Administrador";
  - el enlace "Alta de personal";
  - el botón **Cerrar sesión**, que llama a `auth.logout()`.
- Encabezado con el cambio de tema.
- Bloque de bienvenida que explica que tutores y asesores no se registran por su cuenta.

**Pestañas** (con `role="tablist"`, `tab` y `tabpanel` para accesibilidad):

| Pestaña | Método | Endpoint |
|---|---|---|
| Registrar tutor | `createTutor` | `POST /api/v1/users/tutors` |
| Registrar asesor académico | `createAdvisor` | `POST /api/v1/users/advisors` |

- **Formulario:** usa formularios reactivos y envía `{ name, email }`. El nombre se envía sin espacios sobrantes y el correo en minúsculas.
- **Validaciones:**
  - Nombre: obligatorio, no puede ser solo espacios (validador `notBlank`) y tiene un máximo de 120 caracteres.
  - Correo: obligatorio, con formato válido y un máximo de 254 caracteres.
  - Los errores aparecen debajo de cada campo y se marcan con `aria-invalid`.
- **Mientras se envía:** el botón muestra "Registrando…" y el formulario y las pestañas se bloquean.
- **Al terminar bien:** aparece "{Rol} registrado: {nombre} ({correo}). Ya puede iniciar sesión con ese correo." y el formulario se limpia.
- **Al cambiar de pestaña:** se limpian el formulario y los mensajes.
- **Mensajes de error:**

| Respuesta del servidor | Mensaje |
|---|---|
| `0` (sin conexión) | "No se pudo conectar con el servidor. Es posible que el backend aún no esté disponible…" |
| `404`, `501`–`504` | "El servicio de registro aún no está disponible en el backend…" |
| `400` | Datos rechazados por el servidor |
| `401` | La sesión expiró o no es válida |
| `403` | Sin permisos (se requiere rol de administrador) |
| `409` | Ya existe un usuario con ese correo |
| otro | Mensaje genérico con el código |

El interceptor adjunta el Access Token porque las URLs están dentro de `allowedList`. La autorización real la aplica el backend.

## Limpieza de CSS (`access.scss`)

Se eliminaron estas reglas, ninguna con uso en `access.html`:

- `.auth-card form`
- `.auth-card label`
- `.auth-card input:not([type=checkbox])`
- `.password`
- `.password button, .role-picker button`
- `.role-picker`
- `.role-picker button`
- `.role-picker .selected`
- `.auth-card label.consent`

## Limpieza de textos de demostración

**Ajustados.** Decían que el entorno o las cuentas eran una demo local, lo cual ya no es cierto porque la autenticación es real:

| Ubicación | Antes | Ahora |
|---|---|---|
| `Staff`, barra lateral | Entorno de demostración | Sesión segura con Auth0 |
| `Staff`, aviso superior | PROTOTIPO LOCAL · Datos ficticios. Las acciones no se comparten con otros usuarios. | Datos de ejemplo · Los cambios se guardan solo en este navegador hasta integrar el backend. |
| `Staff`, subtítulo | Consulta y gestiona la información de demostración de tu espacio. | Consulta y gestiona la información de tu espacio. |
| `Staff`, aviso de sesión | Sesión actualizada en la demostración. | Sesión actualizada. |
| `StudentLayout`, banner | PROTOTIPO LOCAL · Datos ficticios · Sin conexión al backend | Datos de ejemplo · Algunas secciones aún no están conectadas al backend |
| `VideoCall` | Demostración local | Vista previa |

**Conservados a propósito.** Avisan con honestidad que los **datos** de esas secciones siguen siendo de ejemplo. Quitarlos haría pasar datos falsos por reales; por ejemplo, un saldo en MXN sin aclarar que no es dinero real.

- `Wallet`: saldo ficticio, abonos simulados.
- `TutorBooking`: tutores, perfiles y horarios de ejemplo.
- `Evaluations`, `Exercises`, `Progress`, `Diagnostic`: contenido de ejemplo.
- `Support`: el envío no está integrado.

Conviene retirarlos conforme cada sección se conecte al backend. No quedan referencias a cuentas demo locales.

## Resultado de `ng build`

✅ Compila sin errores.
⚠️ Queda el warning de budget que ya existía. El bundle inicial pasó de 913 kB a 938 kB (unos 201 kB comprimido) por la vista `Admin` y `ReactiveFormsModule`. Sigue debajo del límite de error de 1 MB.

## Pendiente / por validar

- **Prueba en navegador:** no se hizo. Falta probar `/admin/inicio` con una cuenta `ADMIN` real y el backend levantado.
- **Contratos del backend supuestos** (confirmar al implementar Spring Boot):
  - `POST /users/tutors` y `POST /users/advisors`: cuerpo `{ name, email }`, respuesta `{ id, name, email, role }`.
  - `POST /users/me/sync`: respuesta `{ isNewStudent }`.
- **Tamaño del bundle:** valorar carga diferida (`loadComponent`) en las rutas, o subir el límite en `angular.json`.
