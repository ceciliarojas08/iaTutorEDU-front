import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { extractProblemDetail } from './academic.service';

// ---------------------------------------------------------------------------
// Contratos del backend (Spring Boot · /api/v1/support). Verificados contra
// SupportController, OperationsRequests.TicketRequest,
// OperationsResponses.TicketResponse y SupportTicketService en iatutoreduadmin.
// ---------------------------------------------------------------------------

/** Máximo de caracteres de la descripción (`TicketRequest.description`, `@Size(max = 2000)`). */
export const MAX_TICKET_DESCRIPTION = 2000;

export type TicketStatus = 'ABIERTO' | 'EN_REVISION' | 'CERRADO' | (string & {});
export type TicketPriority = 'BAJA' | 'MEDIA' | 'ALTA' | (string & {});

/** `TicketResponse`. */
export interface SupportTicket {
  id: number;
  studentId: number;
  advisorId: number | null;
  status: TicketStatus;
  priority: TicketPriority;
  description: string;
  response: string | null;
  createdAt: string;
  assignedAt: string | null;
  firstResponseAt: string | null;
  closedAt: string | null;
  elapsedMinutes: number;
  withinSla: boolean;
}

/**
 * Mesa de ayuda del estudiante (`/api/v1/support/tickets`). El estudiante se resuelve por el token:
 * `POST` requiere rol ESTUDIANTE y `GET` le devuelve solo sus tickets.
 */
@Injectable({ providedIn: 'root' })
export class SupportService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/support`;

  /** Abre un ticket (201). */
  createTicket(description: string): Observable<SupportTicket> {
    return this.http.post<SupportTicket>(`${this.baseUrl}/tickets`, { description });
  }

  /** Tickets del estudiante autenticado, con filtro opcional por estado. */
  getMyTickets(status?: TicketStatus): Observable<SupportTicket[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<SupportTicket[]>(`${this.baseUrl}/tickets`, { params });
  }

  getTicket(ticketId: number): Observable<SupportTicket> {
    return this.http.get<SupportTicket>(`${this.baseUrl}/tickets/${encodeURIComponent(String(ticketId))}`);
  }
}

const STATUS_LABELS: Record<string, string> = {
  ABIERTO: 'Abierto',
  EN_REVISION: 'En revisión',
  CERRADO: 'Cerrado',
};

export function ticketStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

const PRIORITY_LABELS: Record<string, string> = {
  BAJA: 'Prioridad baja',
  MEDIA: 'Prioridad media',
  ALTA: 'Prioridad alta',
};

export function ticketPriorityLabel(priority: string): string {
  return PRIORITY_LABELS[priority] ?? priority;
}

export function formatTicketDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function describeSupportError(err: unknown, action: 'load' | 'create'): string {
  const what = action === 'load' ? 'cargar tus tickets' : 'enviar tu solicitud';
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return `No se pudo conectar con el servidor para ${what}. Revisa tu conexión e inténtalo de nuevo.`;
    if (err.status === 401) return 'Tu sesión expiró. Cierra sesión y vuelve a iniciarla.';
    if (err.status === 403) return `Tu cuenta no tiene permiso para ${what}. Esta función es para estudiantes.`;
    if (err.status === 400) return `Revisa tu solicitud: ${extractProblemDetail(err) || 'la descripción es obligatoria (máx. 2000 caracteres).'}`;
    if (err.status === 422 || err.status === 409) return extractProblemDetail(err) || `No se pudo ${what}.`;
    if (err.status >= 500) return `El servidor no pudo ${what} en este momento. Inténtalo más tarde.`;
  }
  return `No se pudo ${what}. Inténtalo de nuevo.`;
}
