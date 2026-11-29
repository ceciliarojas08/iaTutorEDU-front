# Reporte — Fase 4: Pagos con Stripe Checkout (monedero y membresía)

> Parte del commit `7f594e3` (Fase 3). **No se modificaron** `app.config.ts`,
> `environment.ts`, `auth.service.ts` ni la vista `/admin/inicio`.

## Archivos

### Creados

| Archivo | Descripción |
|---|---|
| `src/app/core/services/payment-checkout.service.ts` | `PaymentCheckoutService` con `createWalletCheckout(amount)` y `createMembershipCheckout(membershipId)`, ambos `Observable<CheckoutSessionResponse>`. Incluye los helpers `safeCheckoutUrl()` y `describeCheckoutError()` y las constantes `MIN_WALLET_TOPUP_MXN` (10) y `MAX_WALLET_TOPUP_MXN` (999,999.99). |
| `src/app/pages/payments/payment-success.ts` | Vista `/pagos/exito`. |
| `src/app/pages/payments/payment-cancelled.ts` | Vista `/pagos/cancelado`. |
| `src/app/pages/payments/payment-result.scss` | Estilos compartidos por las dos vistas de retorno, con el mismo lenguaje visual que Monedero. |

### Modificados

| Archivo | Cambio |
|---|---|
| `src/app/pages/wallet/wallet.ts` / `.html` / `.scss` | Se reemplazó la recarga simulada (saldo y movimientos en `localStorage`) por Stripe Checkout. Se agregaron validación, estado de carga y errores. |
| `src/app/pages/membership/membership.ts` / `.html` / `.scss` | El botón de cada plan pagado llama a `createMembershipCheckout(membershipId)`. Se agregaron estado de carga, errores y textos actualizados. |
| `src/app/app.routes.ts` | Rutas `pagos/exito` y `pagos/cancelado` dentro de `StudentLayout`. |
| `src/app/layout/student-layout/student-layout.ts` | Títulos de página para las nuevas rutas. La descripción de Monedero en el buscador ahora dice "Recarga tu saldo con tarjeta". |

## Contratos implementados

| Método | Petición | Cuerpo | Respuesta |
|---|---|---|---|
| `createWalletCheckout(amount)` | `POST {apiBaseUrl}/payments/checkout/wallet` | `{ amount }` | `{ checkoutUrl, sessionId }` |
| `createMembershipCheckout(membershipId)` | `POST {apiBaseUrl}/payments/checkout/membership` | `{ membershipId }` | `{ checkoutUrl, sessionId }` |

El Bearer token lo adjunta `authHttpInterceptorFn`, porque estas URLs están dentro de `allowedList`. **El frontend nunca envía precios.**

## Monedero (`/monedero`)

**Validación:**
- El monto debe ser numérico y finito.
- Debe ser de al menos **$10.00 MXN** y como máximo $999,999.99 (límite de Stripe).
- Admite como máximo 2 decimales.
- Se envía redondeado a centavos.

**Flujo:**
1. Al enviar, el botón cambia a "Redirigiendo a Stripe…" y el campo y el botón se deshabilitan, para evitar el doble clic.
2. Con la respuesta se llama a `window.location.assign(checkoutUrl)`. El bloqueo se mantiene mientras el navegador sale de la app.
3. Si el usuario vuelve desde Stripe con el botón "Atrás", el navegador puede restaurar la página con el botón aún bloqueado. Un listener de `pageshow` (`persisted`) lo desbloquea.

**Saldo:** se quitaron el saldo ficticio y los movimientos simulados, que estaban en `localStorage` con la llave `wallet-demo`. El panel de saldo ahora explica que el saldo se acredita al confirmarse el pago. **No hay endpoint de consulta de saldo,** así que todavía no se muestra el saldo real.

## Membresía (`/membresia-pagos`)

- **Botones:**
  - Los planes Plus y Premium muestran **"Contratar con tarjeta"** y llaman a `createMembershipCheckout(plan.membershipId)`.
  - El plan "Sin suscripción" (bajo demanda) no tiene cobro y queda como "Plan actual".
- **Durante el proceso:** todos los botones se bloquean y el botón del plan elegido muestra "Redirigiendo a Stripe…".
- **Errores:** se muestran en un aviso con `role="alert"`.
- **Textos actualizados:** el aviso de "pagos demostrativos" y el de métodos de pago ahora dicen que el pago lo procesa Stripe y que iaTutorEDU no almacena tarjetas.

⚠️ **IDs de membresía por confirmar.** Los planes del frontend usan IDs de texto (`plus`, `premium`) y no existe un endpoint de catálogo. El mapeo está concentrado en un solo lugar de `membership.ts`:

```ts
const BACKEND_MEMBERSHIP_IDS = { plus: 1, premium: 2 }; // TODO(backend): confirmar
```

Hay que **confirmarlo con los registros reales de MySQL** antes de probar. Si el ID no coincide, se contrataría otra membresía o el backend respondería 400/404. A futuro conviene un `GET /memberships` para obtener el catálogo (IDs, precios y beneficios) desde el backend.

Otras limitaciones: la "membresía actual" y el historial de pagos siguen fijos en el frontend, porque no hay endpoints para consultarlos.

## Manejo de errores (`describeCheckoutError`)

| Estado | Monedero | Membresía |
|---|---|---|
| `0` | No se pudo conectar con el servidor de pagos | (igual) |
| `400` | Monto no válido (mínimo $10.00 MXN) | La membresía no es válida o no está disponible |
| `401` / `403` | Sesión expirada / sin permiso | (igual) |
| `404` | Monedero no encontrado | La membresía no existe |
| `409` | Conflicto con la cuenta (p. ej. pago pendiente) | Ya hay una membresía activa o un pago pendiente |
| `502` | Stripe no respondió; no hubo cargo | (igual) |
| `503` | Servicio de pagos no disponible; no hubo cargo | (igual) |
| otro | Mensaje genérico con el código | (igual) |

**Defensa adicional:** `safeCheckoutUrl()` solo redirige si `checkoutUrl` es una URL absoluta `https:`. Así se evita navegar a `javascript:`, `data:` o a rutas malformadas si la respuesta viene corrupta.

## Rutas nuevas

| Ruta | Componente | Protección |
|---|---|---|
| `/pagos/exito` | `PaymentSuccess` | `roleGuard('ESTUDIANTE')`, heredado de `StudentLayout` (`canActivate` y `canActivateChild`) |
| `/pagos/cancelado` | `PaymentCancelled` | `roleGuard('ESTUDIANTE')`, heredado de `StudentLayout` |

Se registraron como hijas del layout de estudiante, así que usan su barra lateral y su encabezado, y el guard se aplica sin duplicarlo.

**`/pagos/exito`:**
- Lee el parámetro `session_id`. Solo lo muestra como "Referencia de pago" si tiene el formato de Stripe (`cs_…`), para no reflejar texto arbitrario.
- Indica que el saldo o la membresía se reflejan automáticamente al confirmarse el webhook.
- Botones: **Ir al monedero** y **Volver al inicio** (`/dashboard`).
- La vista solo informa; **no** confirma ni acredita nada. Eso le corresponde al webhook firmado en el backend.

**`/pagos/cancelado`:**
- Informa que no se realizó ningún cargo.
- Botones: **Volver al monedero**, **Intentar de nuevo con una membresía** (`/membresia-pagos`) y **Volver al inicio**.

**Configuración del backend:** al crear la sesión de Stripe, debe usar:
- `success_url = http://localhost:4200/pagos/exito?session_id={CHECKOUT_SESSION_ID}`
- `cancel_url = http://localhost:4200/pagos/cancelado`

## Resultado de `ng build`

✅ Compila sin errores.
⚠️ Queda el warning de budget que ya existía. El bundle inicial pasó de 938 kB a 948 kB (unos 202 kB comprimido). Sigue debajo del límite de error de 1 MB, pero el margen se reduce; conviene aplicar carga diferida (`loadComponent`) en las rutas.

## Riesgos y pendientes

- **Sesión al volver de Stripe:** el regreso es una carga completa de la página. El SDK recupera la sesión con `checkSession()`, que usa una cookie de terceros de Auth0. En navegadores que bloquean esas cookies (Safari, Brave o Chrome con bloqueo activo), la sesión puede perderse. En ese caso el guard envía a `/login?returnTo=/pagos/exito?session_id=…` y, tras iniciar sesión, el usuario vuelve a la página correcta.
  - **Recomendación (requiere tocar `app.config.ts`, fuera de esta fase):** activar `useRefreshTokens: true` y `cacheLocation: 'localstorage'`, o usar un dominio personalizado de Auth0.
- **IDs de membresía:** confirmar `BACKEND_MEMBERSHIP_IDS` (ver arriba).
- **Endpoints que faltan:** consulta de saldo, membresía actual e historial de pagos.
- **Prueba en navegador:** no se hizo. Hay que probar con el backend levantado y las claves de prueba de Stripe (tarjeta `4242 4242 4242 4242`).
