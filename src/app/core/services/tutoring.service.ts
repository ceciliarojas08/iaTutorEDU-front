import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { extractProblemDetail, isValidStudentId } from './academic.service';
import { AuthService } from './auth.service';

// ---------------------------------------------------------------------------
// Contratos del backend (Spring Boot · /api/v1/tutoring). Verificados contra
// TutoringController, OperationsRequests, OperationsResponses, TutoringService
// y ClosureReportService en iatutoreduadmin. Las fechas son `LocalDateTime`
// ISO-8601 sin zona horaria.
// ---------------------------------------------------------------------------

/** Duración mínima de una tutoría (`TutoringRules.MIN_DURATION_MINUTES`). */
export const MIN_TUTORING_MINUTES = 15;
/** Máximo por omisión del backend (`TUTORING_MAX_DURATION_MINUTES`, 240); el backend valida el real. */
export const MAX_TUTORING_MINUTES = 240;

export type SessionStatus = 'PROGRAMADA' | 'EN_CURSO' | 'FINALIZADA' | (string & {});
export type BookingStatus = 'PENDIENTE' | 'CONFIRMADA' | 'COMPLETA' | 'CANCELADA' | (string & {});
export type BillingMode = 'MEMBRESIA' | 'MONEDERO' | (string & {});

/** `TutorItemResponse` — `GET /tutoring/tutors`. */
export interface TutorItem {
  tutorId: number;
  name: string;
  specialty: string | null;
}

/** `BusySlotResponse` — `GET /tutoring/tutors/{tutorId}/agenda`. */
export interface BusySlot {
  startAt: string;
  endAt: string;
}

/** `BookingRequest` — `POST /tutoring/bookings`. `startAt` en minutos exactos (`YYYY-MM-DDTHH:mm:00`). */
export interface BookingRequest {
  tutorId: number;
  subjectId: number;
  startAt: string;
  durationMinutes: number;
}

/** `SessionResponse` — reservas/sesiones del estudiante o del tutor. */
export interface TutoringSession {
  sessionId: number;
  bookingId: number;
  studentId: number;
  tutorId: number;
  subjectId: number;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  status: SessionStatus;
  bookingStatus: BookingStatus;
  link: string | null;
  billingMode: BillingMode;
  amount: number;
  bookedAt: string;
}

/** `ClosureReportRequest` — todos los campos son obligatorios (RF-24). */
export interface ClosureReportRequest {
  /** Máx. 2000 caracteres. */
  topics: string;
  /** Máx. 2000 caracteres. */
  obstacles: string;
  /** Máx. 2000 caracteres. */
  suggestedActivities: string;
  /** Máx. 500 caracteres. */
  comprehension: string;
  continuityRequired: boolean;
}

/** `ClosureReportResponse`. */
export interface ClosureReport extends ClosureReportRequest {
  id: number;
  sessionId: number;
  authorUserId: number;
  recordedAt: string;
}

/** El perfil local (id de ESTUDIANTE) aún no se ha sincronizado con el backend. */
export class MissingTutoringStudentError extends Error {
  constructor() {
    super('No se encontró el perfil de estudiante sincronizado.');
    this.name = 'MissingTutoringStudentError';
  }
}

/**
 * Agenda de tutorías y cierre de sesiones (`/api/v1/tutoring/*`). El Bearer token lo adjunta el
 * interceptor de Auth0. Permisos (`OperationsAccessPolicy`):
 * - `GET /tutors`, `GET /tutors/{id}/agenda`: cualquier usuario autenticado.
 * - `POST /bookings`: ESTUDIANTE (el estudiante se resuelve por el token).
 * - `GET /students/{studentId}/sessions`: el propio ESTUDIANTE, ASESOR o ADMIN.
 * - `GET /tutor/sessions`: TUTOR (sus sesiones).
 * - `POST /sessions/{id}/closure-report`: tutor de la sesión o ADMIN, una vez iniciada.
 */
@Injectable({ providedIn: 'root' })
export class TutoringService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly baseUrl = `${environment.apiBaseUrl}/tutoring`;

  getTutors(): Observable<TutorItem[]> {
    return this.http.get<TutorItem[]>(`${this.baseUrl}/tutors`);
  }

  /** Horarios ocupados del tutor en [from, to) (rango ≤ 31 días). Cualquier otro horario futuro está libre. */
  getTutorAgenda(tutorId: number, from?: string, to?: string): Observable<BusySlot[]> {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.http.get<BusySlot[]>(`${this.baseUrl}/tutors/${encodeURIComponent(String(tutorId))}/agenda`, { params });
  }

  /** Reserva una tutoría. Con membresía vigente queda cubierta; si no, se cobra del monedero. 201. */
  createBooking(request: BookingRequest): Observable<TutoringSession> {
    return this.http.post<TutoringSession>(`${this.baseUrl}/bookings`, request);
  }

  /** Reservas/sesiones del estudiante autenticado (`studentId` tomado de `AuthService`). */
  getMyStudentSessions(): Observable<TutoringSession[]> {
    const studentId = this.auth.studentId();
    if (!isValidStudentId(studentId)) {
      return throwError(() => new MissingTutoringStudentError());
    }
    return this.http.get<TutoringSession[]>(
      `${this.baseUrl}/students/${encodeURIComponent(String(studentId).trim())}/sessions`,
    );
  }

  /** Sesiones del tutor autenticado. */
  getMyTutorSessions(): Observable<TutoringSession[]> {
    return this.http.get<TutoringSession[]>(`${this.baseUrl}/tutor/sessions`);
  }

  getSession(sessionId: number): Observable<TutoringSession> {
    return this.http.get<TutoringSession>(`${this.baseUrl}/sessions/${encodeURIComponent(String(sessionId))}`);
  }

  /** Registra el informe obligatorio y cierra la sesión (FINALIZADA / reserva COMPLETA). 201. */
  submitClosureReport(sessionId: number, report: ClosureReportRequest): Observable<ClosureReport> {
    return this.http.post<ClosureReport>(
      `${this.baseUrl}/sessions/${encodeURIComponent(String(sessionId))}/closure-report`,
      report,
    );
  }

  getClosureReport(sessionId: number): Observable<ClosureReport> {
    return this.http.get<ClosureReport>(
      `${this.baseUrl}/sessions/${encodeURIComponent(String(sessionId))}/closure-report`,
    );
  }
}

// ---------------------------------------------------------------------------
// Utilidades de presentación compartidas por /reservar-tutoria y /tutor.
// ---------------------------------------------------------------------------

const LOCALE = 'es-MX';

function parseLocalDateTime(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatSessionDateTime(value: string | null | undefined): string {
  const date = parseLocalDateTime(value);
  return date
    ? new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date)
    : '—';
}

export function formatTime(value: string | null | undefined): string {
  const date = parseLocalDateTime(value);
  return date ? new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' }).format(date) : '—';
}

/** Arma un `LocalDateTime` ISO sin zona a partir de `YYYY-MM-DD` y `HH:mm`. */
export function toLocalDateTime(date: string, time: string): string {
  return `${date}T${time.slice(0, 5)}:00`;
}

const SESSION_STATUS_LABELS: Record<string, string> = {
  PROGRAMADA: 'Programada',
  EN_CURSO: 'En curso',
  FINALIZADA: 'Finalizada',
};

export function sessionStatusLabel(status: string): string {
  return SESSION_STATUS_LABELS[status] ?? status;
}

const BILLING_LABELS: Record<string, string> = {
  MEMBRESIA: 'Cubierta por membresía',
  MONEDERO: 'Cobrada del monedero',
};

export function billingModeLabel(mode: string): string {
  return BILLING_LABELS[mode] ?? mode;
}

/** Solo se muestran enlaces http(s) devueltos por el backend. */
export function safeSessionLink(link: string | null | undefined): string | null {
  if (!link) return null;
  try {
    const url = new URL(link);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

/** La sesión ya inició (el backend solo acepta el informe de cierre a partir del inicio). */
export function sessionHasStarted(session: TutoringSession, now = new Date()): boolean {
  const start = parseLocalDateTime(session.startAt);
  return start !== null && start.getTime() <= now.getTime();
}

function commonError(err: HttpErrorResponse, what: string): string | null {
  if (err.status === 0) return `No se pudo conectar con el servidor para ${what}. Revisa tu conexión e inténtalo de nuevo.`;
  if (err.status === 401) return 'Tu sesión expiró. Cierra sesión y vuelve a iniciarla.';
  if (err.status === 403) return `Tu cuenta no tiene permiso para ${what}.`;
  if (err.status >= 500) return `El servidor no pudo ${what} en este momento. Inténtalo más tarde.`;
  return null;
}

/** Mensaje amigable para errores de consulta de tutorías. */
export function describeTutoringLoadError(err: unknown, what: string): string {
  if (err instanceof MissingTutoringStudentError) {
    return 'No pudimos identificar tu perfil de estudiante. Cierra sesión y vuelve a iniciarla.';
  }
  if (err instanceof HttpErrorResponse) {
    const common = commonError(err, `cargar ${what}`);
    if (common) return common;
    if (err.status === 404) return extractProblemDetail(err) || `No se encontró información de ${what}.`;
    if (err.status === 400) return extractProblemDetail(err) || `La consulta de ${what} no es válida.`;
  }
  return `No se pudo cargar ${what}. Inténtalo de nuevo.`;
}

/** Mensaje amigable para errores al reservar (choque de horario, saldo, validaciones). */
export function describeBookingError(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    const common = commonError(err, 'reservar la tutoría');
    if (common) return common;
    const detail = extractProblemDetail(err);
    const lower = detail.toLowerCase();
    if (err.status === 409) {
      if (lower.includes('saldo')) {
        return 'Saldo insuficiente en tu monedero y no tienes una membresía vigente. Recarga tu monedero o contrata una membresía para reservar. No se realizó ningún cargo.';
      }
      if (lower.includes('tutor ya tiene')) {
        return 'El tutor ya tiene una sesión en ese horario. Elige otra hora. No se realizó ningún cargo.';
      }
      if (lower.includes('ya tiene una sesion') || lower.includes('ya tiene una sesión')) {
        return 'Ya tienes otra tutoría programada que se cruza con ese horario. Elige otra hora. No se realizó ningún cargo.';
      }
      return `${detail || 'El horario entra en conflicto con otra reserva.'} No se realizó ningún cargo.`;
    }
    if (err.status === 400) {
      return `${detail || 'Los datos de la reserva no son válidos.'} Revisa la fecha, la hora y la duración.`;
    }
    if (err.status === 404) {
      return `${detail || 'El tutor o la materia ya no existen.'} Recarga la página e inténtalo de nuevo.`;
    }
    if (err.status === 422) {
      return detail || 'No se pudo procesar la reserva con los datos actuales.';
    }
  }
  return 'No se pudo completar la reserva. Inténtalo de nuevo.';
}

/** Mensaje amigable para errores al registrar el informe de cierre. */
export function describeClosureError(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    const common = commonError(err, 'registrar el informe de cierre');
    if (common) return common;
    const detail = extractProblemDetail(err);
    if (err.status === 409) {
      if (detail.toLowerCase().includes('no ha iniciado')) {
        return 'La sesión aún no ha iniciado. Podrás registrar el informe a partir de la hora de inicio.';
      }
      return 'Esta sesión ya tiene informe de cierre registrado.';
    }
    if (err.status === 400) return `Revisa el informe: ${detail || 'todos los campos son obligatorios.'}`;
    if (err.status === 404) return detail || 'No se encontró la sesión.';
    if (err.status === 422) return detail || 'No se pudo procesar el informe con los datos actuales.';
  }
  return 'No se pudo registrar el informe de cierre. Inténtalo de nuevo.';
}
