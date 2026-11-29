import { Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import {
  PaymentCheckoutService,
  describeCheckoutError,
  safeCheckoutUrl,
} from '../../core/services/payment-checkout.service';
import {
  MembershipPlan,
  MyPayment,
  MySubscription,
  StudentFinanceService,
  describeFinanceError,
  durationLabel,
  formatDate,
  formatDateTime,
  formatMoney,
  paymentMethodLabel,
  paymentStatusLabel,
} from '../../core/services/student-finance.service';

type LoadState = 'loading' | 'ready' | 'error';

/** Estado de una consulta independiente: si una falla, las demás secciones siguen funcionando. */
interface Resource<T> {
  state: LoadState;
  data: T | null;
  error: string;
}

const loading = <T>(): Resource<T> => ({ state: 'loading', data: null, error: '' });

@Component({
  selector: 'app-membership',
  imports: [RouterLink],
  templateUrl: './membership.html',
  styleUrl: './membership.scss'
})
export class Membership {
  private readonly payments = inject(PaymentCheckoutService);
  private readonly finance = inject(StudentFinanceService);
  private readonly destroyRef = inject(DestroyRef);

  // --- Datos reales del backend ---
  protected readonly catalog = signal<Resource<MembershipPlan[]>>(loading());
  protected readonly subscription = signal<Resource<MySubscription>>(loading());
  protected readonly history = signal<Resource<MyPayment[]>>(loading());

  /** ID de la membresía vigente, o `null` si no hay suscripción activa. */
  protected readonly activeMembershipId = computed(() => {
    const sub = this.subscription().data;
    return sub?.active ? sub.membershipId : null;
  });

  /** Plan vigente dentro del catálogo (para mostrar precio/duración en "membresía actual"). */
  protected readonly activePlan = computed(() =>
    this.catalog().data?.find((p) => p.id === this.activeMembershipId()) ?? null,
  );

  // --- Checkout ---
  /** Plan cuyo checkout se está creando (bloquea todos los botones para evitar doble clic). */
  protected readonly processingPlan = signal<number | null>(null);
  protected readonly notice = signal('');
  protected readonly error = signal('');

  // --- Helpers de presentación ---
  protected readonly formatMoney = formatMoney;
  protected readonly formatDate = formatDate;
  protected readonly formatDateTime = formatDateTime;
  protected readonly durationLabel = durationLabel;
  protected readonly methodLabel = paymentMethodLabel;
  protected readonly statusLabel = paymentStatusLabel;

  constructor() {
    this.loadAll();
  }

  /** Al volver desde Stripe con "Atrás" (bfcache), desbloquear los botones y refrescar los datos. */
  @HostListener('window:pageshow', ['$event'])
  protected onPageShow(event: PageTransitionEvent): void {
    if (event.persisted) {
      this.processingPlan.set(null);
      this.loadAll();
    }
  }

  /** Las tres consultas se lanzan en paralelo y cada una gestiona su propio estado. */
  protected loadAll(): void {
    this.loadCatalog();
    this.loadSubscription();
    this.loadHistory();
  }

  protected loadCatalog(): void {
    this.catalog.set(loading());
    this.finance
      .getMemberships()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (plans) =>
          this.catalog.set({ state: 'ready', data: [...(plans ?? [])].sort((a, b) => a.price - b.price), error: '' }),
        error: (err: unknown) =>
          this.catalog.set({ state: 'error', data: null, error: describeFinanceError(err, 'los planes disponibles') }),
      });
  }

  protected loadSubscription(): void {
    this.subscription.set(loading());
    this.finance
      .getMySubscription()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (sub) => this.subscription.set({ state: 'ready', data: sub, error: '' }),
        error: (err: unknown) =>
          this.subscription.set({ state: 'error', data: null, error: describeFinanceError(err, 'tu membresía') }),
      });
  }

  protected loadHistory(): void {
    this.history.set(loading());
    this.finance
      .getMyPayments()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.history.set({ state: 'ready', data: list ?? [], error: '' }),
        error: (err: unknown) =>
          this.history.set({ state: 'error', data: null, error: describeFinanceError(err, 'tu historial de pagos') }),
      });
  }

  protected isCurrentPlan(plan: MembershipPlan): boolean {
    return this.activeMembershipId() === plan.id;
  }

  protected isProcessing(plan: MembershipPlan): boolean {
    return this.processingPlan() === plan.id;
  }

  /** Concepto legible de un pago: nombre de la membresía del catálogo o recarga de monedero. */
  protected paymentConcept(payment: MyPayment): string {
    if (payment.membershipId === null) return 'Recarga de monedero';
    const plan = this.catalog().data?.find((p) => p.id === payment.membershipId);
    return plan ? `Membresía ${plan.name}` : `Membresía #${payment.membershipId}`;
  }

  /** Crea la sesión de Stripe Checkout para la membresía y redirige a Stripe. */
  protected purchase(plan: MembershipPlan): void {
    if (this.processingPlan() !== null) return;
    this.clearNotice();

    if (this.isCurrentPlan(plan)) {
      this.notice.set('Este es tu plan actual.');
      return;
    }

    this.processingPlan.set(plan.id);
    this.payments
      .createMembershipCheckout(plan.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const url = safeCheckoutUrl(res);
          if (!url) {
            this.processingPlan.set(null);
            this.error.set('El servidor devolvió una respuesta de pago no válida. No se realizó ningún cargo.');
            return;
          }
          // Se mantiene el bloqueo: el navegador abandona la app hacia Stripe.
          window.location.assign(url);
        },
        error: (err: unknown) => {
          this.processingPlan.set(null);
          this.error.set(describeCheckoutError(err, 'membership'));
        },
      });
  }

  protected getPlanButtonLabel(plan: MembershipPlan): string {
    if (this.isCurrentPlan(plan)) {
      return 'Plan actual';
    }

    if (this.isProcessing(plan)) {
      return 'Redirigiendo a Stripe…';
    }

    return 'Contratar con tarjeta';
  }

  protected clearNotice(): void {
    this.notice.set('');
    this.error.set('');
  }
}
