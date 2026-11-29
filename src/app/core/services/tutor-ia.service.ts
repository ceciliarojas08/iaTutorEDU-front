import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { environment } from '../../../environments/environment';

export interface TutorReply {
  id_historial: string;
  respuesta: string;
  fuentes: { titulo: string; fragmento_id: string }[];
  confianza: number;
  escalar_a_humano: boolean;
  bloqueado: boolean;
}

/** Cliente del Agente de IA (FastAPI). El interceptor de Auth0 adjunta el Bearer token. */
@Injectable({ providedIn: 'root' })
export class TutorIaService {
  private readonly http = inject(HttpClient);

  sendMessage(pregunta: string, idHistorial: string | null) {
    return this.http.post<TutorReply>(`${environment.agenteBaseUrl}/chat/mensaje`, {
      pregunta,
      id_historial: idHistorial,
    });
  }
}
