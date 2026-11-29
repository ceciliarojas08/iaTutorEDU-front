# Reporte — Fase 5: Consultas financieras reales en Monedero y Membresía

> Parte del commit `f92ca32` (Fase 4). **No se modificaron** `app.config.ts`,
> `environment.ts`, `auth.service.ts`, `payment-checkout.service.ts`, el flujo de
> redirección a Stripe Checkout ni las vistas `/pagos/exito` y `/pagos/cancelado`.

## Archivos

### Creados

| Archivo | Descripción |
|---|---|
| `src/app/core/services/student-finance.service.ts` | `StudentFinanceService` con las 4 consultas `GET`, los tipos de los contratos y helpers compartidos de formato y mensajes. |

### Modificados

| Archivo | Cambio |
|---|---|
| `src/app/pages/wallet/wallet.ts` / `.html` / `.scss` | Saldo y movimientos reales desde `getMyWallet()`, con estados de carga, lista vacía y error con reintento. |
| `src/app/pages/membership/membership.ts` / `.html` / `.scss` | Se quitaron `BACKEND_MEMBERSHIP_IDS` y todos los datos fijos. Catálogo, membresía actual e historial se obtienen del backend en paralelo. Se limpió el CSS que quedó sin uso. |

## Contratos implementados

| Método | Endpoint | Respuesta |
|---|---|---|
| `getMyWallet()` | `GET {apiBaseUrl}/finance/me/wallet` | `{ balance, currency, movements: [{ id, type: 'ABONO' \| 'CARGO', amount, date, paymentId }] }` |
| `getMyPayments()` | `GET {apiBaseUrl}/finance/me/payments` | `[{ id, membershipId, amount, method, paidAt, status, currency }]` |
| `getMySubscription()` | `GET {apiBaseUrl}/finance/me/subscription` | `{ active, membershipId, membershipName, expiresAt }` |
| `getMemberships()` | `GET {apiBaseUrl}/finance/memberships` | `[{ id, name, price, durationDays }]` |

**Verificación contra el backend** (`iatutoreduadmin`): los contratos coinciden con `StudentFinanceController` (`/api/v1/finance/me/*`, `@PreAuthorize("hasRole('ESTUDIANTE')")`), `MembershipController` y los `record` de `FinanceResponses`. Algunos detalles del backend que se tomaron en cuenta:
- Las fechas son `LocalDateTime` (ISO-8601 sin zona horaria).
- `status` también puede valer `REEMBOLSADO`, y `method` puede valer `TARJETA_SIMULADA` (valor histórico marcado como `@Deprecated`).
- `paidAt` puede venir nulo en pagos pendientes.

El Bearer token lo adjunta `authHttpInterceptorFn`, porque las URLs están dentro de `allowedList`.

### Helpers compartidos (`student-finance.service.ts`)

| Helper | Uso |
|---|---|
| `formatMoney(amount, currency)` | `Intl.NumberFormat('es-MX')`, por ejemplo `$1,234.50 MXN`. Si la divisa no es válida, usa un formato de respaldo. |
| `formatDateTime` / `formatDate` | `Intl.DateTimeFormat('es-MX')`. Si la fecha es nula o no válida, muestra `—`. |
| `durationLabel(days)` | 30 o 31 → Mensual, 90 → Trimestral, 180 → Semestral, 365 → Anual; cualquier otro valor → "N días". |
| `paymentMethodLabel` | `STRIPE` → "Tarjeta (Stripe)", `MONEDERO` → "Monedero", `TARJETA_SIMULADA` → "Tarjeta (histórico)". |
| `paymentStatusLabel` | Completado / Pendiente / Fallido / Reembolsado. Un valor desconocido se muestra tal cual. |
| `describeFinanceError(err, qué)` | Mensajes para `0`, `401`, `403`, `404` y `5xx`, más un mensaje genérico. |

Se usa `Intl` directamente porque `DatePipe` y `CurrencyPipe` en `es-MX` requieren `registerLocaleData` en `app.config.ts`, que estaba fuera del alcance de esta fase.

## Monedero (`/monedero`)

- **Al abrir la vista** llama a `getMyWallet()` y maneja su propio estado (`loading`, `ready` o `error`).
- **Saldo:** muestra `balance` formateado con su `currency`. Si hay error, muestra "Saldo no disponible", el mensaje y el botón **Reintentar**.
- **Movimientos:**
  - Cada movimiento muestra una etiqueta **Abono** (verde) o **Cargo** (naranja), la fecha y el monto con signo (`+` o `−`).
  - El monto se muestra en valor absoluto, por si el backend enviara los cargos en negativo.
  - Si no hay movimientos: "Aún no tienes movimientos."
- **Recarga con Stripe:** la lógica no cambió y sigue disponible aunque la consulta del saldo falle.
- **Botón "Atrás" desde Stripe:** al restaurarse la página, además de desbloquear el botón, se vuelve a consultar el saldo.

## Membresía (`/membresia-pagos`)

**Datos fijos eliminados:**
- `BACKEND_MEMBERSHIP_IDS`;
- los 3 planes escritos a mano (descripciones, beneficios, etiqueta "Recomendado" y la pseudo-tarjeta "Sin suscripción");
- `currentPlan = 'basico'`;
- `paymentHistory = []`;
- la sección fija "Sin suscripción / Bajo demanda / Por consumo".

**Carga:** las tres consultas (`getMemberships()`, `getMySubscription()` y `getMyPayments()`) se lanzan en paralelo al iniciar. Cada sección tiene su propio estado (`Resource<T>`), así que si una falla las demás siguen funcionando, y cada error tiene su botón **Reintentar**.

| Sección | Comportamiento |
|---|---|
| **Membresía actual** | Con `active: true`: muestra `membershipName`, la etiqueta "Activa", la fecha de vencimiento (`expiresAt`) y el precio y la duración del plan (si está en el catálogo). Con `active: false`: muestra "Sin suscripción activa" con un enlace a `/monedero`. |
| **Planes** | Las tarjetas se generan desde `getMemberships()`, ordenadas por precio. Cada una muestra `name`, `price` (MXN), `durationLabel(durationDays)` y "Acceso durante N días". El plan cuyo `id === membershipId` activo se marca como "Actual" y su botón queda deshabilitado. Si el catálogo está vacío, se muestra "No hay planes disponibles por ahora". |
| **Checkout** | `purchase(plan)` llama a `createMembershipCheckout(plan.id)`. El flujo es el mismo que antes: `safeCheckoutUrl`, `window.location.assign`, bloqueo contra el doble clic y `describeCheckoutError`. No se envían precios. |
| **Historial de pagos** | Muestra el concepto (nombre de la membresía según el catálogo, "Membresía #id" si no está en él, o "Recarga de monedero" si `membershipId` es `null`), la fecha (`paidAt`), el método, el monto con su divisa y el estado con color (Completado en verde, Pendiente en naranja, Fallido en rojo). Si está vacío: "No hay pagos registrados". |

**CSS:**
- Se eliminaron reglas sin uso: `.plan-card.featured`, `.plan-card h4`, `.plan-badge`, `.plan-divider`, `.features-list`, `.check-icon` y `.featured .plan-button`.
- Se agregaron `.retry-button`, `.payment-status[data-status]` y `.membership-status.inactive`.
- `.plan-button` ahora usa `margin-top: auto` para quedar al fondo de la tarjeta; antes lo empujaba la lista de beneficios.

## Resultado de `ng build`

✅ Compila sin errores.
⚠️ Queda el warning de budget que ya existía. El bundle inicial pasó de 948 kB a 955 kB (unos 204 kB comprimido). Sigue debajo del límite de error de 1 MB.

## Notas y pendientes

- **Contenido de los planes:** las descripciones y los beneficios ya no se muestran porque el backend no los provee. Si se quieren, habría que agregar campos como `description` o `features` a `MEMBRESIA` y a `MembershipResponse`.
- **Zona horaria:** el backend envía `LocalDateTime` sin zona y el navegador lo interpreta como hora local. Si servidor y cliente están en zonas distintas, las horas no coincidirán. A futuro conviene que el backend envíe `OffsetDateTime` o `Instant`.
- **Prueba en navegador:** no se hizo. Hay que probar con el backend levantado, las membresías cargadas (`docs/database/seed_membresias.sql`) y una cuenta `ESTUDIANTE`.
- **`seed_membresias.sql`:** el frontend ya no depende de IDs fijos, así que los IDs 1 y 2 de ese script ya no son obligatorios. Sigue sirviendo como datos iniciales.
