import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import {
  MAX_WALLET_TOPUP_MXN,
  MIN_WALLET_TOPUP_MXN,
  PaymentCheckoutService,
  describeCheckoutError,
  safeCheckoutUrl,
} from '../../core/services/payment-checkout.service';

@Component({ selector: 'app-wallet', imports: [FormsModule, RouterLink], templateUrl: './wallet.html', styleUrl: './wallet.scss' })
export class Wallet {
  private readonly payments = inject(PaymentCheckoutService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly minAmount = MIN_WALLET_TOPUP_MXN;
  protected readonly maxAmount = MAX_WALLET_TOPUP_MXN;
  protected amount: number | null = 100;
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  /**
   * Si el usuario vuelve desde Stripe con el botón "Atrás", el navegador puede restaurar
   * la página desde bfcache con el botón aún bloqueado; se reinicia el estado.
   */
  @HostListener('window:pageshow', ['$event'])
  protected onPageShow(event: PageTransitionEvent): void {
    if (event.persisted) this.busy.set(false);
  }

  private validate(amount: number | null): string | null {
    if (amount === null || typeof amount !== 'number' || !Number.isFinite(amount)) {
      return 'Ingresa un monto numérico válido.';
    }
    if (amount < MIN_WALLET_TOPUP_MXN) {
      return `La recarga mínima es de $${MIN_WALLET_TOPUP_MXN.toFixed(2)} MXN.`;
    }
    if (amount > MAX_WALLET_TOPUP_MXN) {
      return `La recarga máxima es de $${MAX_WALLET_TOPUP_MXN.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN.`;
    }
    if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) {
      return 'El monto admite como máximo dos decimales.';
    }
    return null;
  }

  protected topUp(): void {
    if (this.busy()) return;
    this.error.set('');
    const invalid = this.validate(this.amount);
    if (invalid) {
      this.error.set(invalid);
      return;
    }
    const amount = Math.round((this.amount as number) * 100) / 100;

    this.busy.set(true);
    this.payments
      .createWalletCheckout(amount)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const url = safeCheckoutUrl(res);
          if (!url) {
            this.busy.set(false);
            this.error.set('El servidor devolvió una respuesta de pago no válida. No se realizó ningún cargo.');
            return;
          }
          // Se mantiene `busy` en true: el navegador abandona la app hacia Stripe.
          window.location.assign(url);
        },
        error: (err: unknown) => {
          this.busy.set(false);
          this.error.set(describeCheckoutError(err, 'wallet'));
        },
      });
  }
}
