import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { LocalUserId } from './auth.service';

// ---------------------------------------------------------------------------
// Contratos del backend (Spring Boot · /api/v1/academic).
// Verificados contra SubjectController, AcademicPlanController,
// StudentAcademicController y AcademicResponses en iatutoreduadmin.
// ---------------------------------------------------------------------------

/** Estados de una materia dentro del plan (`PlanSubjectStatus`). */
export type PlanSubjectStatus = 'PENDIENTE' | 'EN_CURSO' | 'COMPLETADA';

/** Estados de una actividad o tarea (`ActivityStatus`). */
export type ActivityStatus = 'PENDIENTE' | 'COMPLETADA';

/** `AcademicResponses.SubjectResponse` — catálogo de materias (`/academic/subjects`). */
export interface SubjectResponse {
  id: number;
  name: string;
  educationLevel: string;
}

/** `AcademicResponses.PlanSubjectResponse` — materia dentro del plan o del progreso. */
export interface PlanSubjectResponse {
  subjectId: number;
  name: string;
  status: PlanSubjectStatus;
  /** Avance por materia reportado por el agente IA (`0` a `100`). */
  progressPercent: number;
}

/** `AcademicResponses.PlanResponse` — plan académico de un estudiante (`/academic/plans/{studentId}`). */
export interface PlanResponse {
  planId: number;
  studentId: number;
  objective: string;
  subjects: PlanSubjectResponse[];
}

/** `AcademicResponses.ProgressResponse` — progreso académico de un estudiante (`/academic/progress/{studentId}`). */
export interface ProgressResponse {
  studentId: number;
  globalPercentage: number;
  completedActivities: number;
  totalActivities: number;
  subjects: PlanSubjectResponse[];
}

/** `AcademicResponses.ActivityResponse` — actividad o tarea (`/academic/activities/{studentId}`). */
export interface ActivityResponse {
  id: number;
  studentId: number;
  type: string;
  status: ActivityStatus;
}

/** `AcademicResponses.EvaluationResponse` — evaluación registrada (`/academic/evaluations/{studentId}`). */
export interface EvaluationResponse {
  id: number;
  studentId: number;
  score: number;
  feedback: string | null;
}

/** El perfil local (`studentId`) aún no está disponible o sincronizado. */
export class MissingStudentIdError extends Error {
  constructor() {
    super('Aún no se ha sincronizado tu perfil de estudiante.');
    this.name = 'MissingStudentIdError';
  }
}

export function isValidStudentId(studentId: LocalUserId | null | undefined): studentId is LocalUserId {
  if (typeof studentId === 'number') {
    return Number.isSafeInteger(studentId) && studentId > 0;
  }
  if (typeof studentId === 'string') {
    return studentId.trim().length > 0;
  }
  return false;
}

function encodeStudentId(studentId: LocalUserId): string {
  return encodeURIComponent(String(studentId).trim());
}

/**
 * Servicio académico conectado a `/api/v1/academic/*`.
 * El interceptor de Auth0 adjunta automáticamente el Bearer token.
 *
 * Permisos del rol `ESTUDIANTE` en el backend (`AcademicAccessPolicy`):
 * - `GET /academic/subjects` y `GET /academic/subjects/{id}`
 * - `GET /academic/plans/{studentId}`
 * - `GET /academic/progress/{studentId}`
 * - `GET /academic/activities/{studentId}`
 * - `PATCH /academic/activities/{studentId}/{activityId}/complete`
 * - `GET /academic/evaluations/{studentId}`
 * (Las operaciones `POST`/`PUT`/`PATCH` de creación o reestructuración de planes,
 * asignación de actividades y registro de evaluaciones requieren `ASESOR_ACADEMICO` o `ADMIN`).
 */
@Injectable({ providedIn: 'root' })
export class AcademicService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/academic`;

  /** Lista el catálogo general de materias (`GET /academic/subjects`). */
  getSubjects(): Observable<SubjectResponse[]> {
    return this.http.get<SubjectResponse[]>(`${this.baseUrl}/subjects`);
  }

  /** Consulta el detalle de una materia por ID (`GET /academic/subjects/{id}`). */
  getSubject(id: number): Observable<SubjectResponse> {
    return this.http.get<SubjectResponse>(`${this.baseUrl}/subjects/${encodeURIComponent(String(id))}`);
  }

  /** Consulta el plan académico asignado al estudiante (`GET /academic/plans/{studentId}`). */
  getStudentPlan(studentId: LocalUserId | null | undefined): Observable<PlanResponse> {
    if (!isValidStudentId(studentId)) {
      return throwError(() => new MissingStudentIdError());
    }
    return this.http.get<PlanResponse>(`${this.baseUrl}/plans/${encodeStudentId(studentId)}`);
  }

  /** Consulta el progreso global y por materia del estudiante (`GET /academic/progress/{studentId}`). */
  getStudentProgress(studentId: LocalUserId | null | undefined): Observable<ProgressResponse> {
    if (!isValidStudentId(studentId)) {
      return throwError(() => new MissingStudentIdError());
    }
    return this.http.get<ProgressResponse>(`${this.baseUrl}/progress/${encodeStudentId(studentId)}`);
  }

  /** Lista las actividades/tareas del estudiante (`GET /academic/activities/{studentId}`). */
  getStudentActivities(studentId: LocalUserId | null | undefined): Observable<ActivityResponse[]> {
    if (!isValidStudentId(studentId)) {
      return throwError(() => new MissingStudentIdError());
    }
    return this.http.get<ActivityResponse[]>(`${this.baseUrl}/activities/${encodeStudentId(studentId)}`);
  }

  /**
   * Marca una actividad del estudiante como completada
   * (`PATCH /academic/activities/{studentId}/{activityId}/complete`).
   * El backend recalcula automáticamente el porcentaje de avance global.
   */
  completeActivity(studentId: LocalUserId | null | undefined, activityId: number): Observable<ActivityResponse> {
    if (!isValidStudentId(studentId)) {
      return throwError(() => new MissingStudentIdError());
    }
    return this.http.patch<ActivityResponse>(
      `${this.baseUrl}/activities/${encodeStudentId(studentId)}/${encodeURIComponent(String(activityId))}/complete`,
      {},
    );
  }

  /** Lista las evaluaciones registradas del estudiante (`GET /academic/evaluations/{studentId}`). */
  getStudentEvaluations(studentId: LocalUserId | null | undefined): Observable<EvaluationResponse[]> {
    if (!isValidStudentId(studentId)) {
      return throwError(() => new MissingStudentIdError());
    }
    return this.http.get<EvaluationResponse[]>(`${this.baseUrl}/evaluations/${encodeStudentId(studentId)}`);
  }
}

// ---------------------------------------------------------------------------
// Helpers compartidos de presentación y manejo de errores académicos
// ---------------------------------------------------------------------------

export type SubjectColor = 'purple' | 'blue' | 'orange' | 'green';

const SUBJECT_COLORS: readonly SubjectColor[] = ['purple', 'blue', 'orange', 'green'];

export function subjectColorByIndex(index: number): SubjectColor {
  return SUBJECT_COLORS[Math.abs(index) % SUBJECT_COLORS.length];
}

export function subjectSymbolByName(name: string): string {
  const normalized = (name || '').toLowerCase();
  if (normalized.includes('cálculo') || normalized.includes('calculo') || normalized.includes('matem')) return '∑';
  if (normalized.includes('program') || normalized.includes('código') || normalized.includes('software')) return '⌘';
  if (normalized.includes('álgebra') || normalized.includes('algebra')) return '▦';
  if (normalized.includes('física') || normalized.includes('fisica') || normalized.includes('ciencia')) return '◉';
  return '✦';
}

export function planSubjectStatusLabel(status: PlanSubjectStatus | string): string {
  switch (status) {
    case 'COMPLETADA':
      return 'Completada';
    case 'EN_CURSO':
      return 'En curso';
    case 'PENDIENTE':
      return 'Pendiente';
    default:
      return status;
  }
}

export function activityStatusLabel(status: ActivityStatus | string): string {
  switch (status) {
    case 'COMPLETADA':
      return 'Completada';
    case 'PENDIENTE':
      return 'Pendiente';
    default:
      return status;
  }
}

export function clampPercentage(value: number | null | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** Extrae el campo `detail` de un ProblemDetail (RFC 7807) si está disponible. */
export function extractProblemDetail(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    const detail = (err.error as { detail?: unknown } | null)?.detail;
    return typeof detail === 'string' ? detail.trim() : '';
  }
  return '';
}

/** Mensaje amigable para errores en consultas académicas. */
export function describeAcademicError(err: unknown, what: string): string {
  if (err instanceof MissingStudentIdError) {
    return 'Aún no se ha sincronizado tu perfil de estudiante. Recarga la página o vuelve a iniciar sesión.';
  }
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return `No se pudo conectar con el servidor para cargar ${what}. Verifica tu conexión e inténtalo de nuevo.`;
    }
    if (err.status === 401) {
      return 'Tu sesión expiró. Cierra sesión y vuelve a iniciarla.';
    }
    if (err.status === 403) {
      return `Tu cuenta no tiene permiso para consultar ${what}.`;
    }
    if (err.status === 404) {
      return extractProblemDetail(err) || `No se encontró información de ${what}.`;
    }
    if (err.status === 409) {
      return extractProblemDetail(err) || `La operación sobre ${what} ya fue aplicada.`;
    }
    if (err.status >= 500) {
      return `El servidor no pudo procesar ${what} en este momento. Inténtalo más tarde.`;
    }
  }
  return `No se pudo cargar ${what}. Inténtalo de nuevo.`;
}
