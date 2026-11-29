import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AppRole } from './auth.service';

/** Roles de personal que solo un ADMIN puede dar de alta. */
export type StaffRole = Extract<AppRole, 'TUTOR' | 'ASESOR_ACADEMICO'>;

/**
 * Datos para dar de alta a un tutor o asesor académico.
 * Ajustar al contrato real de Spring Boot cuando esté definido.
 */
export interface CreateStaffUserRequest {
  name: string;
  email: string;
}

/** Respuesta esperada del backend tras crear al usuario (ajustar al contrato real). */
export interface StaffUserResponse {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
}

/**
 * Provisión de personal por parte de un ADMIN.
 * - El Access Token (con rol ADMIN) lo adjunta automáticamente `authHttpInterceptorFn`
 *   porque las URLs están dentro de `allowedList` (`${apiBaseUrl}/*`).
 * - La autorización real la aplica el backend; este servicio no concede privilegios por sí mismo.
 */
@Injectable({ providedIn: 'root' })
export class AdminUserProvisioningService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/users`;

  createTutor(request: CreateStaffUserRequest): Observable<StaffUserResponse> {
    return this.http.post<StaffUserResponse>(`${this.baseUrl}/tutors`, request);
  }

  createAdvisor(request: CreateStaffUserRequest): Observable<StaffUserResponse> {
    return this.http.post<StaffUserResponse>(`${this.baseUrl}/advisors`, request);
  }
}
