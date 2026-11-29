import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { HOME } from '../../core/services/auth.service';

/** Formato de los IDs de sesión de Stripe Checkout (`cs_test_…` / `cs_live_…`). */
const STRIPE_SESSION_ID = /^cs_[A-Za-z0-9_]{8,250}$/;

/**
 * Retorno de Stripe tras un pago completado (`/pagos/exito?session_id=…`).
 * Solo informa: la acreditación real (saldo o membresía) la hace el backend al recibir
 * el webhook firmado de Stripe; esta vista no confirma ni modifica nada.
 */
@Component({
  selector: 'app-payment-success',
  imports: [RouterLink],
  template: `
    <section class="page">
      <span class="eyebrow">PAGOS</span>
      <h1>¡Pago recibido!</h1>

      <article class="panel result" role="status">
        <div class="result-icon" aria-hidden="true">✓</div>
        <h2>Gracias, Stripe registró tu pago</h2>
        <p>
          Tu saldo o tu membresía se reflejarán automáticamente en cuanto se confirme el pago.
          Esto suele tardar solo unos segundos; si aún no lo ves, actualiza la página en un momento.
        </p>
        @if (sessionId) {
          <small class="reference">Referencia de pago: <code>{{ sessionId }}</code></small>
        }
      </article>

      <div class="actions">
        <a class="primary" routerLink="/monedero">Ir al monedero</a>
        <a class="secondary" [routerLink]="studentHome">Volver al inicio</a>
      </div>
    </section>
  `,
  styleUrl: './payment-result.scss',
})
export class PaymentSuccess {
  protected readonly studentHome = HOME.ESTUDIANTE;

  /** Se muestra solo si tiene el formato esperado (evita reflejar texto arbitrario). */
  protected readonly sessionId = ((): string | null => {
    const raw = inject(ActivatedRoute).snapshot.queryParamMap.get('session_id');
    return raw && STRIPE_SESSION_ID.test(raw) ? raw : null;
  })();
}
