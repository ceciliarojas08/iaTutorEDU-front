import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { HOME } from '../../core/services/auth.service';

/** Retorno de Stripe cuando el usuario cancela el Checkout (`/pagos/cancelado`). */
@Component({
  selector: 'app-payment-cancelled',
  imports: [RouterLink],
  template: `
    <section class="page">
      <span class="eyebrow">PAGOS</span>
      <h1>Pago cancelado</h1>

      <article class="panel result" role="status">
        <div class="result-icon cancelled" aria-hidden="true">✕</div>
        <h2>No se realizó ningún cargo</h2>
        <p>
          Cancelaste el proceso de pago antes de completarlo. Tu tarjeta no fue cobrada y tu saldo
          y membresía siguen igual. Puedes intentarlo de nuevo cuando quieras.
        </p>
      </article>

      <div class="actions">
        <a class="primary" routerLink="/monedero">Volver al monedero</a>
        <a class="secondary" routerLink="/membresia-pagos">Intentar de nuevo con una membresía</a>
        <a class="secondary" [routerLink]="studentHome">Volver al inicio</a>
      </div>
    </section>
  `,
  styleUrl: './payment-result.scss',
})
export class PaymentCancelled {
  protected readonly studentHome = HOME.ESTUDIANTE;
}
