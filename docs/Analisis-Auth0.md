# Estado del proyecto y guía de integración con Auth0

Este documento responde las preguntas de análisis para integrar Auth0 en el frontend actual. Describe el estado observado en el código; no implica que la integración ya esté implementada.

## 1. Archivos clave y estado observado

| Área | Hallazgo |
| --- | --- |
| Angular y dependencias | El proyecto usa Angular `^22.2.0` y TypeScript `~6.0.2`. No aparece `@auth0/auth0-angular` en las dependencias de [package.json](../package.json). |
| Tipo de aplicación | Es una aplicación Angular standalone: arranca con `bootstrapApplication` en [main.ts](../src/main.ts) y registra el router desde [app.config.ts](../src/app/app.config.ts). No hay `AppModule`. |
| Rutas | Se declaran en [app.routes.ts](../src/app/app.routes.ts). Hay páginas de acceso públicas, rutas de estudiante bajo `StudentLayout` y rutas separadas para tutor y asesor, protegidas por `roleGuard`. |
| Entornos | No existe `src/environments/environment.ts` ni configuración equivalente detectada para URLs de API. |
| HTTP y backend | No se encontró configuración de `HttpClient`, interceptor HTTP ni una URL `http://localhost:8080/api/v1/...` en el código de la aplicación. |
| Auth0 | [Prompt-Auth0.md](./Prompt-Auth0.md) contiene un dominio, un client ID y el origen de desarrollo `http://localhost:4200/` como configuración proporcionada. La configuración todavía no está conectada al código de Angular. |

## 2. Respuestas a las definiciones rápidas

### Autenticación actual

**Sí hay autenticación hecha a mano para demostración local; no es una integración de Auth0 ni una autenticación de producción.**

- [AuthService](../src/app/core/services/auth.service.ts) registra e inicia sesiones localmente. Guarda la sesión en `sessionStorage` y las cuentas de demostración en `localStorage`.
- [Access](../src/app/pages/access/access.ts) proporciona pantallas de inicio de sesión, registro y recuperación. La recuperación indica que requiere un servicio de autenticación; actualmente no envía un correo.
- El servicio tiene cuentas ficticias y hashes calculados en el navegador. Esto no sustituye un proveedor de identidad ni protege credenciales como lo haría un backend.
- No hay `AuthHttpInterceptor` ni integración con el SDK de Auth0 en la configuración actual.

**Implicación:** para usar Auth0 en producción se debe decidir cómo migrar o retirar el flujo local, incluida la persistencia, el registro y las pantallas de acceso. No conviene mantener dos fuentes de identidad activas sin una estrategia explícita.

### Rutas por rol

**Cada rol implementado tiene una ruta de inicio distinta; no todos llegan a un dashboard compartido.**

| Rol actual en el frontend | Ruta posterior al acceso |
| --- | --- |
| `student` | `/dashboard` (el registro de estudiante lleva primero a `/diagnostico`) |
| `tutor` | `/tutor/inicio` |
| `advisor` | `/asesor/inicio` |

El mapeo actual está en `HOME` dentro de [auth.service.ts](../src/app/core/services/auth.service.ts). Las rutas de estudiante y personal pasan por `roleGuard` en [app.routes.ts](../src/app/app.routes.ts).

**Diferencia importante con los roles solicitados:** el código define `student`, `tutor` y `advisor`, equivalentes funcionales aproximados a `ESTUDIANTE`, `TUTOR` y `ASESOR_ACADEMICO`. No define `ADMIN`. El rol y las rutas de administrador deben acordarse antes de configurar claims o guards para él; no se debe asumir que un usuario con metadata de Auth0 ya tiene autorización de backend.

### Sincronización con el backend

**El repositorio no permite confirmar ninguna de las dos alternativas.** No hay configuración encontrada para Spring Boot en `http://localhost:8080/api/v1/...`, ni una URL o cliente de API para el microservicio del Agente de IA.

Por lo tanto, aún hay que definir:

1. La URL base de Spring Boot para cada entorno.
2. Qué endpoints requieren autenticación y si aceptan access tokens emitidos por Auth0.
3. Si el microservicio del Agente de IA recibe llamadas directas del navegador o si se accede a él a través del backend.
4. Si el agente valida el mismo access token de Auth0, requiere otro `audience`/scope, o no debe recibir tokens directamente.

No enviar un ID token como credencial de API. Si un servicio debe autorizar llamadas del frontend, normalmente se solicita un **access token** con el `audience` y scopes definidos por ese servicio, y se configura el backend para validar ese token. La integración debe confirmarse con los responsables del backend antes de programar el interceptor.

## 3. Pasos recomendados para integrar Auth0

1. **Acordar identidad y roles.** Definir el identificador de rol confiable, su origen (por ejemplo, un claim namespaced acordado o una consulta al backend), el rol `ADMIN` y la política para usuarios sin rol. No confiar en un rol elegido libremente desde el formulario del navegador.
2. **Confirmar la compatibilidad del SDK.** El prompt existente sugiere `@auth0/auth0-angular@2.x`, pero el proyecto usa Angular 22. Verificar la compatibilidad de versiones del SDK con Angular antes de instalarlo; no cambiar de versión de Angular para copiar el ejemplo sin validar.
3. **Registrar los orígenes en Auth0.** Para el servidor de desarrollo documentado en el proyecto, mantener coherentes Allowed Callback URLs, Allowed Logout URLs y Allowed Web Origins con `http://localhost:4200/`. Si cambia esquema, host o puerto, actualizar también la aplicación Auth0. El client ID de una SPA es público; nunca incluir un client secret en el frontend.
4. **Configurar el proveedor standalone.** Añadir `provideAuth0(...)` en [app.config.ts](../src/app/app.config.ts), usando el dominio y client ID confirmados y el `redirect_uri` del origen actual. No copiar literalmente el ejemplo del prompt: contiene un cast `as any` y compatibilidad condicional de otra versión de Angular que el proyecto no necesita asumir. Esta aplicación arranca en el navegador; si posteriormente se agrega SSR, revisar el acceso a `window` para que no se evalúe en el servidor.
5. **Integrar el acceso con Auth0.** Adaptar [Access](../src/app/pages/access/access.ts) y su plantilla para iniciar el Universal Login y manejar carga, error y cierre de sesión mediante el SDK. Definir qué hacer con registro y recuperación: Auth0 Universal Login puede cubrir esos flujos según la configuración del tenant.
6. **Reemplazar la sesión demo en guards y componentes.** Usar el estado de autenticación del SDK, obtener el rol de una fuente confiable y conservar los destinos por rol solo después de validar ese rol. Un guard del frontend mejora navegación, pero no sustituye la autorización del backend.
7. **Conectar APIs solo tras confirmar contratos.** Cuando se conozcan las URLs y audiencias, configurar `HttpClient` y el interceptor oficial del SDK con una lista explícita de APIs permitidas y scopes mínimos. Mantener separado el token que corresponde a cada API.
8. **Probar el flujo completo.** Validar login, callback, recarga de ruta protegida, logout, usuario sin rol, cada rol autorizado/no autorizado, y llamadas a API en el origen `http://localhost:4200/`.

## 4. Decisiones pendientes para completar la implementación

- ¿Se retirarán las cuentas locales demo y el registro local al habilitar Auth0, o se conservarán solo en un modo de demostración separado?
- ¿Cuáles son las rutas de inicio definitivas para los roles del backend, incluyendo `ADMIN`?
- ¿Cuál es la URL base de Spring Boot por entorno, y cuál es el `audience`/scope que espera?
- ¿El Agente de IA debe recibir un access token de Auth0 directamente? Si sí, ¿qué `audience` y scopes valida?
- ¿Qué versión de `@auth0/auth0-angular` se aprueba para Angular 22?

Hasta resolver estos puntos, el proyecto puede describirse como una SPA con autenticación local de demostración y guards, pero no como un frontend ya sincronizado con Spring Boot, Auth0 o el microservicio del Agente de IA.
