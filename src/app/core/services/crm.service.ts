import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { extractProblemDetail } from './academic.service';
import { SupportTicket, TicketPriority, TicketStatus } from './support.service';

// ---------------------------------------------------------------------------
// Contratos del backend (Spring Boot · /api/v1/crm y /api/v1/support).
// Verificados contra CrmController, CrmRequests, CrmResponses,
// ExpedienteEstado, EstadoDocumento, SupportController, OperationsRequests
// y OperationsResponses en iatutoreduadmin.
// ---------------------------------------------------------------------------

/** Estados oficiales del expediente CRM (`ExpedienteEstado`). */
export type ExpedienteEstado =
  | 'NUEVO'
  | 'EN_REVISION'
  | 'DOCUMENTACION_PENDIENTE'
  | 'ENTREVISTA'
  | 'APROBADO'
  | 'ACTIVO'
  | 'INACTIVO'
  | 'EGRESADO';

export const EXPEDIENTE_ESTADOS: readonly ExpedienteEstado[] = [
  'NUEVO',
  'EN_REVISION',
  'DOCUMENTACION_PENDIENTE',
  'ENTREVISTA',
  'APROBADO',
  'ACTIVO',
  'INACTIVO',
  'EGRESADO',
];

/** Transiciones permitidas por el dominio (`ExpedienteEstado.TRANSITIONS`). */
export const ALLOWED_EXPEDIENTE_TRANSITIONS: Record<ExpedienteEstado, readonly ExpedienteEstado[]> = {
  NUEVO: ['EN_REVISION'],
  EN_REVISION: ['DOCUMENTACION_PENDIENTE', 'ENTREVISTA', 'APROBADO'],
  DOCUMENTACION_PENDIENTE: ['EN_REVISION'],
  ENTREVISTA: ['EN_REVISION', 'APROBADO'],
  APROBADO: ['ACTIVO'],
  ACTIVO: ['INACTIVO', 'EGRESADO'],
  INACTIVO: ['ACTIVO', 'EGRESADO'],
  EGRESADO: [],
};

/** Estados de documento CRM (`EstadoDocumento`). */
export type EstadoDocumento = 'PENDIENTE' | 'VERIFICADO' | 'RECHAZADO';

/** `CrmResponses.ExpedienteResponse` — `/api/v1/crm/students/{studentId}`. */
export interface ExpedienteResponse {
  id: number;
  studentId: number;
  status: ExpedienteEstado;
  advisorId: number | null;
  createdAt: string;
  updatedAt: string;
}

/** `CrmResponses.DocumentResponse` — `/api/v1/crm/students/{studentId}/documents`. */
export interface DocumentResponse {
  id: number;
  studentId: number;
  name: string;
  type: string;
  status: EstadoDocumento;
  reviewerUserId: number | null;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

/** `CrmResponses.TransitionResponse` — `/api/v1/crm/students/{studentId}/transitions`. */
export interface TransitionResponse {
  id: number;
  previousStatus: ExpedienteEstado;
  newStatus: ExpedienteEstado;
  actorUserId: number;
  note: string | null;
  createdAt: string;
}

/** `CrmRequests.StatusRequest`. */
export interface StatusRequest {
  status: ExpedienteEstado;
  note?: string | null;
}

/** `CrmRequests.AdvisorRequest`. */
export interface AdvisorRequest {
  advisorId: number;
}

/** `CrmRequests.DocumentRequest`. */
export interface DocumentRequest {
  name: string;
  type: string;
}

/** `CrmRequests.DocumentReviewRequest`. */
export interface DocumentReviewRequest {
  status: 'VERIFICADO' | 'RECHAZADO';
  note?: string | null;
}

/** `OperationsRequests.AssignmentRequest`. */
export interface TicketAssignmentRequest {
  advisorId: number;
  priority?: TicketPriority | null;
}

/** `OperationsRequests.TicketAnswerRequest`. */
export interface TicketAnswerRequest {
  response: string;
}

/** `OperationsResponses.SlaResponse` — `/api/v1/support/sla`. */
export interface SlaResponse {
  targetHours: number;
  from: string;
  to: string;
  total: number;
  closed: number;
  closedWithinSla: number;
  closedOutsideSla: number;
  open: number;
  openOverdue: number;
  /** `null` cuando no hay tickets cerrados en el rango. */
  averageResolutionHours: number | null;
  /** `null` cuando no hay tickets cerrados en el rango. */
  compliancePercent: number | null;
}

function encodeId(id: number | string): string {
  return encodeURIComponent(String(id).trim());
}

/**
 * Servicio CRM y gestión de Soporte/SLA para Asesor Académico y Administrador.
 * El interceptor de Auth0 adjunta automáticamente el Bearer token.
 */
@Injectable({ providedIn: 'root' })
export class CrmService {
  private readonly http = inject(HttpClient);
  private readonly crmUrl = `${environment.apiBaseUrl}/crm`;
  private readonly supportUrl = `${environment.apiBaseUrl}/support`;

  // ---------------------------------------------------------------------------
  // CRM: Expedientes, estados, transiciones, asesor y documentos
  // ---------------------------------------------------------------------------

  /** Consulta (o inicializa si no existe) el expediente CRM de un estudiante (`GET /crm/students/{studentId}`). */
  getExpediente(studentId: number): Observable<ExpedienteResponse> {
    return this.http.get<ExpedienteResponse>(`${this.crmUrl}/students/${encodeId(studentId)}`);
  }

  /** Cambia el estado del expediente con nota/observación opcional (`PATCH /crm/students/{studentId}/status`). */
  changeStatus(studentId: number, status: ExpedienteEstado, note?: string | null): Observable<ExpedienteResponse> {
    const body: StatusRequest = {
      status,
      note: note && note.trim().length > 0 ? note.trim() : null,
    };
    return this.http.patch<ExpedienteResponse>(`${this.crmUrl}/students/${encodeId(studentId)}/status`, body);
  }

  /** Consulta el historial de transiciones de estado del expediente (`GET /crm/students/{studentId}/transitions`). */
  getTransitions(studentId: number): Observable<TransitionResponse[]> {
    return this.http.get<TransitionResponse[]>(`${this.crmUrl}/students/${encodeId(studentId)}/transitions`);
  }

  /** Asigna un asesor académico al expediente (`PATCH /crm/students/{studentId}/advisor`, exclusivo ADMIN en backend). */
  assignAdvisor(studentId: number, advisorId: number): Observable<ExpedienteResponse> {
    const body: AdvisorRequest = { advisorId };
    return this.http.patch<ExpedienteResponse>(`${this.crmUrl}/students/${encodeId(studentId)}/advisor`, body);
  }

  /** Lista los metadatos de documentos registrados en el expediente (`GET /crm/students/{studentId}/documents`). */
  getDocuments(studentId: number): Observable<DocumentResponse[]> {
    return this.http.get<DocumentResponse[]>(`${this.crmUrl}/students/${encodeId(studentId)}/documents`);
  }

  /** Registra metadatos de un documento (`POST /crm/students/{studentId}/documents`). */
  addDocument(studentId: number, request: DocumentRequest): Observable<DocumentResponse> {
    const body: DocumentRequest = {
      name: request.name.trim(),
      type: request.type.trim(),
    };
    return this.http.post<DocumentResponse>(`${this.crmUrl}/students/${encodeId(studentId)}/documents`, body);
  }

  /**
   * Verifica o rechaza los metadatos de un documento registrado
   * (`PATCH /crm/students/{studentId}/documents/{documentId}/verification`).
   */
  verifyDocument(
    studentId: number,
    documentId: number,
    status: 'VERIFICADO' | 'RECHAZADO',
    note?: string | null,
  ): Observable<DocumentResponse> {
    const body: DocumentReviewRequest = {
      status,
      note: note && note.trim().length > 0 ? note.trim() : null,
    };
    return this.http.patch<DocumentResponse>(
      `${this.crmUrl}/students/${encodeId(studentId)}/documents/${encodeId(documentId)}/verification`,
      body,
    );
  }

  // ---------------------------------------------------------------------------
  // Soporte y SLA (/api/v1/support/*)
  // ---------------------------------------------------------------------------

  /** Lista todos los tickets de soporte (`GET /support/tickets`, filtro opcional por `status`). */
  getTickets(status?: TicketStatus): Observable<SupportTicket[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<SupportTicket[]>(`${this.supportUrl}/tickets`, { params });
  }

  /** Consulta el detalle de un ticket (`GET /support/tickets/{ticketId}`). */
  getTicket(ticketId: number): Observable<SupportTicket> {
    return this.http.get<SupportTicket>(`${this.supportUrl}/tickets/${encodeId(ticketId)}`);
  }

  /**
   * Asigna un ticket a un asesor (`PATCH /support/tickets/{ticketId}/assignment`).
   * Un `ASESOR_ACADEMICO` puede asignárselo a su propio `advisorId`; `ADMIN` a cualquiera.
   */
  assignTicket(
    ticketId: number,
    advisorId: number,
    priority?: TicketPriority | null,
  ): Observable<SupportTicket> {
    const body: TicketAssignmentRequest = {
      advisorId,
      priority: priority ?? null,
    };
    return this.http.patch<SupportTicket>(`${this.supportUrl}/tickets/${encodeId(ticketId)}/assignment`, body);
  }

  /**
   * Registra o actualiza la respuesta del asesor al ticket (`PATCH /support/tickets/{ticketId}/response`).
   * El backend exige que el ticket esté abierto y asignado al asesor actual (o ADMIN) y lo pasa a `EN_REVISION`.
   */
  respondTicket(ticketId: number, response: string): Observable<SupportTicket> {
    const body: TicketAnswerRequest = { response: response.trim() };
    return this.http.patch<SupportTicket>(`${this.supportUrl}/tickets/${encodeId(ticketId)}/response`, body);
  }

  /**
   * Cierra el ticket (`PATCH /support/tickets/{ticketId}/close`).
   * El backend exige que el ticket tenga respuesta previa y pasa su estado a `CERRADO`.
   */
  closeTicket(ticketId: number): Observable<SupportTicket> {
    return this.http.patch<SupportTicket>(`${this.supportUrl}/tickets/${encodeId(ticketId)}/close`, {});
  }

  /** Consulta las métricas e indicadores de SLA (`GET /support/sla`, con rango opcional `from` y `to`). */
  getSlaReport(from?: string, to?: string): Observable<SlaResponse> {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.http.get<SlaResponse>(`${this.supportUrl}/sla`, { params });
  }
}

// ---------------------------------------------------------------------------
// Helpers de etiquetas, formato y mensajes de error
// ---------------------------------------------------------------------------

const EXPEDIENTE_LABELS: Record<ExpedienteEstado, string> = {
  NUEVO: 'Nuevo',
  EN_REVISION: 'En revisión',
  DOCUMENTACION_PENDIENTE: 'Documentación pendiente',
  ENTREVISTA: 'Entrevista',
  APROBADO: 'Aprobado',
  ACTIVO: 'Activo',
  INACTIVO: 'Inactivo',
  EGRESADO: 'Egresado',
};

export function expedienteStatusLabel(status: ExpedienteEstado | string): string {
  return EXPEDIENTE_LABELS[status as ExpedienteEstado] ?? status;
}

const DOCUMENT_STATUS_LABELS: Record<EstadoDocumento, string> = {
  PENDIENTE: 'Pendiente',
  VERIFICADO: 'Verificado',
  RECHAZADO: 'Rechazado',
};

export function documentStatusLabel(status: EstadoDocumento | string): string {
  return DOCUMENT_STATUS_LABELS[status as EstadoDocumento] ?? status;
}

export function formatCrmDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function formatElapsedHours(elapsedMinutes: number | null | undefined): string {
  if (typeof elapsedMinutes !== 'number' || !Number.isFinite(elapsedMinutes) || elapsedMinutes < 0) {
    return '0 min';
  }
  if (elapsedMinutes < 60) {
    return `${Math.round(elapsedMinutes)} min`;
  }
  const hours = Math.floor(elapsedMinutes / 60);
  const mins = Math.round(elapsedMinutes % 60);
  return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`;
}

export function describeCrmError(err: unknown, what: string): string {
  if (err instanceof HttpErrorResponse) {
    const detail = extractProblemDetail(err);
    if (err.status === 0) {
      return `No se pudo conectar con el servidor para ${what}. Verifica tu conexión e inténtalo de nuevo.`;
    }
    if (err.status === 400) {
      return detail || `Solicitud no válida al intentar ${what}. Revisa los datos ingresados.`;
    }
    if (err.status === 401) {
      return 'Tu sesión expiró. Cierra sesión y vuelve a iniciarla.';
    }
    if (err.status === 403) {
      return (
        detail ||
        `No tienes permiso para ${what}. En CRM solo el asesor asignado al expediente (o un administrador) puede consultar o modificar sus datos.`
      );
    }
    if (err.status === 404) {
      return detail || `No se encontró el registro solicitado al intentar ${what}.`;
    }
    if (err.status === 409 || err.status === 422) {
      return detail || `Conflicto de reglas de negocio al intentar ${what}.`;
    }
    if (err.status >= 500) {
      return `El servidor no pudo ${what} en este momento. Inténtalo más tarde.`;
    }
  }
  return `No se pudo ${what}. Inténtalo de nuevo.`;
}
