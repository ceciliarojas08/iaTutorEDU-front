# Reporte del estado actual del frontend

**Proyecto:** iaTutorEDU  
**Fecha de revisión:** 28 de noviembre de 2026  
**Alcance:** inspección estática del código y documentación existente del repositorio. No se ejecutó build ni pruebas; este reporte describe lo declarado e implementado en el código, no una validación contra un backend en ejecución.

## Resumen

El frontend es una SPA en Angular 22 y TypeScript 6, con pantallas para estudiantes, tutores, asesores académicos y administración. La navegación por rol y la autenticación con Auth0 están configuradas. Hay integración HTTP concreta para sincronización del perfil, alta de tutores/asesores, consultas financieras y creación de sesiones de Stripe Checkout.

La mayor parte de las funciones académicas y operativas aún usa datos fijos, estado en memoria o `localStorage`. Por tanto, que exista una pantalla o una acción en ella no significa que esa función ya esté conectada al backend. En este momento, las integraciones visibles se concentran en acceso/usuarios y finanzas.

## Estado de módulos

| Módulo | Estado en frontend | Rutas / observaciones |
| --- | --- | --- |
| Acceso y registro | **Integración implementada** con Auth0 Universal Login. Al regresar intenta sincronizar al usuario con `POST /users/me/sync`. Si esa llamada falla, permite continuar con una ruta alternativa. | `/`, `/login`, `/registro`, `/recuperar` |
| Autorización por rol | **Implementada en cliente** con guards para `ESTUDIANTE`, `TUTOR`, `ASESOR_ACADEMICO` y `ADMIN`. La autorización efectiva debe validarse también en el backend. | Configurada en `app.routes.ts`; el interceptor de Auth0 adjunta token a URLs del API bajo `apiBaseUrl`. |
| Alta de personal | **Integración implementada** para crear tutores y asesores desde la vista de administración. Los contratos del request/response están tipados en frontend, pero deben cotejarse con el backend actual. | `POST /users/tutors`, `POST /users/advisors`; `/admin/inicio` |
| Catálogo y membresía actual | **Integración implementada** con consultas de catálogo, suscripción propia e historial. | `GET /finance/memberships`, `GET /finance/me/subscription`, `GET /finance/me/payments`; `/membresia-pagos` |
| Monedero | **Integración implementada** para consultar saldo y movimientos; también crea la sesión externa de recarga. | `GET /finance/me/wallet`, `POST /payments/checkout/wallet`; `/monedero` |
| Checkout de membresía | **Integración implementada**: el frontend envía el ID de membresía y redirige a la URL segura devuelta por backend. Tiene vistas de retorno de éxito/cancelación. | `POST /payments/checkout/membership`, `/pagos/exito`, `/pagos/cancelado`. La confirmación del pago debe hacerla el backend/webhook. |
| Diagnóstico inicial | **Pendiente de backend**. Preguntas, calificación y resultado están en el cliente; persiste resultado localmente por usuario. | `/diagnostico` |
| Tutor IA y chat | **Pendiente de backend/IA**. Interfaz y conversaciones/historial locales; no se encontró llamada HTTP al servicio de IA. | `/tutor-ia`, `/historial-chats` |
| Plan de estudio | **Pendiente de backend**. Edición y progreso son de demostración/locales. | `/plan-estudio` |
| Ejercicios y evaluaciones | **Pendiente de backend**. Catálogos, preguntas y generación son datos locales/de demostración. | `/ejercicios`, `/evaluaciones` |
| Progreso académico y dashboard | **Pendiente de backend**. Indicadores y métricas mostrados son fijos o derivados de datos locales. | `/progreso`, `/dashboard` |
| Reserva de tutorías | **Pendiente de backend**. Tutores, horarios y reservas están predefinidos y se guardan localmente. | `/reservar-tutoria` |
| Videollamadas | **Prototipo local**. Captura previa de dispositivos e interfaz de sala, sin participante remoto, señalización ni transporte real de audio/video. | Componente reutilizado por estudiante y tutor. |
| Panel Tutor / Asesor (CRM) | **Pendiente de backend**. Agenda, disponibilidad, expedientes, planes, informes, tickets y SLA se manejan con datos de muestra en `localStorage`. | `/tutor/:section`, `/asesor/:section` |
| Ayuda y soporte | **Contenido local**. FAQ y filtros en frontend; no se encontró envío de tickets a backend. | `/ayuda-soporte` |
| Tema visual | **Implementado localmente**. Preferencia claro/oscuro guardada en `localStorage`. | Servicio compartido; no requiere backend. |

## Endpoints que el frontend ya consume

La base configurada es `http://localhost:8080/api/v1` en desarrollo. Los endpoints identificados en los servicios son:

| Método | Endpoint | Uso |
| --- | --- | --- |
| `POST` | `/users/me/sync` | Sincronizar/crear perfil tras autenticación. Frontend espera `{ isNewStudent: boolean }`. |
| `POST` | `/users/tutors` | Alta administrativa de tutor; request tipado como `{ name, email }`. |
| `POST` | `/users/advisors` | Alta administrativa de asesor; request tipado como `{ name, email }`. |
| `GET` | `/finance/me/wallet` | Saldo y movimientos del estudiante. |
| `GET` | `/finance/me/payments` | Historial de pagos del estudiante. |
| `GET` | `/finance/me/subscription` | Suscripción/membresía actual. |
| `GET` | `/finance/memberships` | Catálogo de membresías. |
| `POST` | `/payments/checkout/wallet` | Crear sesión de Stripe Checkout para recarga. |
| `POST` | `/payments/checkout/membership` | Crear sesión de Stripe Checkout para membresía. |

La documentación de la Fase 5 afirma que los cuatro endpoints de finanzas se contrastaron con el backend `iatutoreduadmin`. Aun así, conviene revisar que esa referencia corresponda a la versión actual del backend antes de ampliar la integración.

## Prioridad sugerida para la integración pendiente

1. **Compartir el contrato del backend y comprobar los endpoints existentes.** Así evitamos implementar pantallas contra contratos supuestos o antiguos.
2. **Tutor IA y persistencia de chats**, porque habilitan una de las funciones centrales y proporcionan datos para historial.
3. **Diagnóstico, plan de estudio, ejercicios y evaluaciones**, incluyendo guardado de resultados e impacto en el progreso.
4. **Tutorías**, desde catálogo y disponibilidad hasta reserva/cancelación; después agenda de tutores e informes de sesión.
5. **CRM del asesor y soporte**, incluyendo expedientes, alertas, planes, tickets y métricas calculadas desde información real.
6. **Videollamada en tiempo real**, que además requiere decidir proveedor/protocolo de medios y señalización.

El orden puede cambiar según qué controladores ya existan y qué módulos estén listos en backend.

## Referencias que puedes pasarme

Para mapear cada módulo pendiente con precisión, cualquiera de estas referencias ayuda; lo más útil primero es:

1. **OpenAPI/Swagger** en JSON/YAML o la URL de Swagger accesible desde este entorno.
2. **Repositorio o carpeta del backend** (idealmente el código de controllers, services, DTOs/records, entidades relevantes y configuración de seguridad).
3. **Lista de endpoints disponibles**, indicando método, ruta, rol requerido y estado de implementación.
4. **Ejemplos anonimizados** de requests/responses y errores para cada endpoint, especialmente los módulos académicos, IA, tutorías y CRM.
5. **Reglas de negocio y estados**: flujos de diagnóstico, reserva/cancelación, evaluación, pagos, membresías y ciclo de tickets.
6. **Configuración de integración no secreta**: URL base por ambiente, CORS, issuer/audience de Auth0 y nombres de claims/roles. No compartas client secrets, tokens reales, claves privadas ni datos personales.
7. **Seeds o ejemplos ficticios** de catálogos (materias, tutores, planes, ejercicios, evaluaciones) y una cuenta de prueba por rol, sin credenciales reutilizadas.

Si me compartes el OpenAPI o el backend, puedo entregarte una matriz endpoint ↔ pantalla/servicio que marque qué está cubierto, qué contrato difiere y qué falta implementar.

## Archivos de referencia revisados

- `src/app/app.routes.ts`: rutas y protección por rol.
- `src/app/app.config.ts`: Auth0, cliente HTTP e interceptor.
- `src/environments/environment.ts`: base URL de desarrollo y parámetros públicos de Auth0.
- `src/app/core/services/`: servicios de autenticación, alta administrativa, pagos y finanzas.
- `src/app/pages/`: implementación de las vistas por módulo.
- `docs/reportes/fase1.md` a `docs/reportes/fase5.md`: decisiones y alcance de integraciones previas.

