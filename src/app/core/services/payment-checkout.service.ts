import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/** Respuesta del backend al crear una sesión de Stripe Checkout. */
export interface CheckoutSessionResponse {
  checkoutUrl: string;
  sessionId: string;
}

/** Monto mínimo de recarga exigido por el backend y Stripe (MXN). */
export const MIN_WALLET_TOPUP_MXN = 10;
/** Límite superior de Stripe para un cargo en MXN. */
export const MAX_WALLET_TOPUP_MXN = 999_999.99;

/**
 * Creación de sesiones de Stripe Checkout en el backend Spring Boot.
 * - El Bearer token lo adjunta `authHttpInterceptorFn` (URLs dentro de `allowedList`).
 * - El frontend nunca envía precios de membresías: el backend los calcula.
 */
@Injectable({ providedIn: 'root' })
export class PaymentCheckoutService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/payments/checkout`;

  createWalletCheckout(amount: number): Observable<CheckoutSessionResponse> {
    return this.http.post<CheckoutSessionResponse>(`${this.baseUrl}/wallet`, { amount });
  }

  createMembershipCheckout(membershipId: number): Observable<CheckoutSessionResponse> {
    return this.http.post<CheckoutSessionResponse>(`${this.baseUrl}/membership`, { membershipId });
  }
}

/**
 * Devuelve la URL de Checkout solo si es HTTPS y absoluta; evita redirigir a esquemas
 * peligrosos (`javascript:`, `data:`) o rutas relativas si la respuesta viene malformada.
 */
export function safeCheckoutUrl(response: CheckoutSessionResponse | null | undefined): string | null {
  const raw = response?.checkoutUrl;
  if (typeof raw !== 'string' || !raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

/** Mensaje amigable para errores al crear la sesión de pago. */
export function describeCheckoutError(err: unknown, context: 'wallet' | 'membership'): string {
  if (!(err instanceof HttpErrorResponse)) {
    return 'Ocurrió un error inesperado al iniciar el pago. Inténtalo de nuevo.';
  }
  switch (err.status) {
    case 0:
      return 'No se pudo conectar con el servidor de pagos. Revisa tu conexión o inténtalo más tarde.';
    case 400:
      return context === 'wallet'
        ? `El monto no es válido. La recarga mínima es de $${MIN_WALLET_TOPUP_MXN.toFixed(2)} MXN.`
        : 'La membresía seleccionada no es válida o no está disponible.';
    case 401:
      return 'Tu sesión expiró. Cierra sesión y vuelve a iniciarla para continuar con el pago.';
    case 403:
      return 'Tu cuenta no tiene permiso para realizar este pago.';
    case 404:
      return context === 'wallet'
        ? 'No se encontró tu monedero. Contacta a soporte.'
        : 'La membresía seleccionada no existe.';
    case 409:
      return context === 'wallet'
        ? 'No se pudo iniciar la recarga por un conflicto con tu cuenta (por ejemplo, un pago pendiente). Inténtalo en unos minutos.'
        : 'No se puede contratar esta membresía ahora (por ejemplo, ya tienes una activa o un pago pendiente).';
    case 502:
      return 'La pasarela de pagos (Stripe) no respondió correctamente. No se realizó ningún cargo; inténtalo de nuevo.';
    case 503:
      return 'El servicio de pagos no está disponible temporalmente. No se realizó ningún cargo; inténtalo más tarde.';
    default:
      return `No se pudo iniciar el pago (error ${err.status}). No se realizó ningún cargo.`;
  }
}
