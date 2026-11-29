import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

// ---------------------------------------------------------------------------
// Contratos del backend (Spring Boot · /api/v1/finance). Las fechas son
// `LocalDateTime` serializadas en ISO-8601 sin zona horaria.
// ---------------------------------------------------------------------------

export type MovementType = 'ABONO' | 'CARGO';

export interface WalletMovement {
  id: number;
  type: MovementType;
  amount: number;
  date: string;
  /** Solo en abonos originados por un PAGO. */
  paymentId: number | null;
}

export interface MyWallet {
  balance: number;
  currency: string;
  /** Del más reciente al más antiguo. */
  movements: WalletMovement[];
}

/** El backend también puede devolver valores históricos (p. ej. `TARJETA_SIMULADA`, `REEMBOLSADO`). */
export type PaymentMethod = 'STRIPE' | 'MONEDERO' | (string & {});
export type PaymentStatus = 'COMPLETADO' | 'PENDIENTE' | 'FALLIDO' | (string & {});

export interface MyPayment {
  id: number;
  /** `null` en recargas de monedero. */
  membershipId: number | null;
  amount: number;
  method: PaymentMethod;
  /** Puede ser `null` mientras el pago está pendiente. */
  paidAt: string | null;
  status: PaymentStatus;
  currency: string;
}

export interface MySubscription {
  active: boolean;
  membershipId: number | null;
  membershipName: string | null;
  expiresAt: string | null;
}

export interface MembershipPlan {
  id: number;
  name: string;
  price: number;
  durationDays: number;
}

/** Consultas financieras del estudiante autenticado (el Bearer token lo adjunta el interceptor de Auth0). */
@Injectable({ providedIn: 'root' })
export class StudentFinanceService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/finance`;

  getMyWallet(): Observable<MyWallet> {
    return this.http.get<MyWallet>(`${this.baseUrl}/me/wallet`);
  }

  getMyPayments(): Observable<MyPayment[]> {
    return this.http.get<MyPayment[]>(`${this.baseUrl}/me/payments`);
  }

  getMySubscription(): Observable<MySubscription> {
    return this.http.get<MySubscription>(`${this.baseUrl}/me/subscription`);
  }

  getMemberships(): Observable<MembershipPlan[]> {
    return this.http.get<MembershipPlan[]>(`${this.baseUrl}/memberships`);
  }
}

// ---------------------------------------------------------------------------
// Formateo y etiquetas compartidas por /monedero y /membresia-pagos.
// Se usa Intl directamente para no requerir registerLocaleData en app.config.
// ---------------------------------------------------------------------------

const LOCALE = 'es-MX';
const DEFAULT_CURRENCY = 'MXN';

/** Formatea un monto con su divisa ISO (p. ej. `$1,234.50 MXN`). Tolera divisas inválidas o nulas. */
export function formatMoney(amount: number | null | undefined, currency: string | null | undefined = DEFAULT_CURRENCY): string {
  const value = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  const code = (currency || DEFAULT_CURRENCY).toUpperCase();
  try {
    return `${new Intl.NumberFormat(LOCALE, { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' }).format(value)} ${code}`;
  } catch {
    return `$${value.toFixed(2)} ${code}`;
  }
}

/**
 * Convierte un `LocalDateTime` ISO del backend en `Date`. JavaScript interpreta las
 * fechas-hora ISO sin zona como hora local, que es como las emite el backend.
 */
function parseBackendDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateTime(value: string | null | undefined): string {
  const date = parseBackendDate(value);
  return date
    ? new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
    : '—';
}

export function formatDate(value: string | null | undefined): string {
  const date = parseBackendDate(value);
  return date ? new Intl.DateTimeFormat(LOCALE, { dateStyle: 'long' }).format(date) : '—';
}

export function durationLabel(days: number): string {
  switch (days) {
    case 30:
    case 31:
      return 'Mensual';
    case 90:
      return 'Trimestral';
    case 180:
      return 'Semestral';
    case 365:
      return 'Anual';
    default:
      return days === 1 ? '1 día' : `${days} días`;
  }
}

const METHOD_LABELS: Record<string, string> = {
  STRIPE: 'Tarjeta (Stripe)',
  MONEDERO: 'Monedero',
  TARJETA_SIMULADA: 'Tarjeta (histórico)',
};

export function paymentMethodLabel(method: string): string {
  return METHOD_LABELS[method] ?? method;
}

const STATUS_LABELS: Record<string, string> = {
  COMPLETADO: 'Completado',
  PENDIENTE: 'Pendiente',
  FALLIDO: 'Fallido',
  REEMBOLSADO: 'Reembolsado',
};

export function paymentStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

/** Mensaje amigable para errores de las consultas financieras. */
export function describeFinanceError(err: unknown, what: string): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return `No se pudo conectar con el servidor para cargar ${what}. Revisa tu conexión e inténtalo de nuevo.`;
    if (err.status === 401) return 'Tu sesión expiró. Cierra sesión y vuelve a iniciarla.';
    if (err.status === 403) return `Tu cuenta no tiene permiso para consultar ${what}.`;
    if (err.status === 404) return `No se encontró información de ${what}.`;
    if (err.status >= 500) return `El servidor no pudo cargar ${what} en este momento. Inténtalo más tarde.`;
  }
  return `No se pudo cargar ${what}. Inténtalo de nuevo.`;
}
