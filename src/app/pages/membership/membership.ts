import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  PaymentCheckoutService,
  describeCheckoutError,
  safeCheckoutUrl,
} from '../../core/services/payment-checkout.service';

/**
 * IDs de membresía del backend (tabla de membresías en MySQL).
 * TODO(backend): confirmar estos IDs con los registros reales o sustituir por un endpoint de catálogo.
 * El precio NUNCA se envía desde el frontend: el backend lo calcula a partir del ID.
 */
const BACKEND_MEMBERSHIP_IDS: Readonly<Record<'plus' | 'premium', number>> = {
  plus: 1,
  premium: 2,
};

interface MembershipPlan {
  id: string;
  name: string;
  description: string;
  price: string;
  period: string;
  features: string[];
  label?: string;
  /** ID de la membresía en el backend; ausente para planes sin cobro (bajo demanda). */
  membershipId?: number;
}

interface PaymentRecord {
  id: string;
  concept: string;
  date: string;
  amount: string;
  status: string;
}

@Component({
  selector: 'app-membership',
  imports: [],
  templateUrl: './membership.html',
  styleUrl: './membership.scss'
})
export class Membership {
  private readonly payments = inject(PaymentCheckoutService);
  private readonly destroyRef = inject(DestroyRef);

  protected currentPlan = signal('basico');
  /** Plan cuyo checkout se está creando (bloquea todos los botones para evitar doble clic). */
  protected readonly processingPlan = signal<string | null>(null);
  protected notice = signal('');
  protected readonly error = signal('');

  /** Al volver desde Stripe con "Atrás" (bfcache), desbloquear los botones. */
  @HostListener('window:pageshow', ['$event'])
  protected onPageShow(event: PageTransitionEvent): void {
    if (event.persisted) this.processingPlan.set(null);
  }

  protected readonly plans: MembershipPlan[] = [
    {
      id: 'basico',
      name: 'Sin suscripción',
      description: 'Modalidad bajo demanda con monedero digital.',
      price: 'Por consumo',
      period: 'Bajo demanda',
      features: [
        'Acceso al panel de estudiante',
        'Acceso a ejercicios de práctica',
        'Seguimiento básico del progreso',
        'Tutorías por consumo según tarifa pendiente de definir'
      ]
    },
    {
      id: 'plus',
      name: 'Estudiante Plus',
      description: 'Más herramientas para reforzar tu aprendizaje.',
      price: 'Por definir',
      period: 'Semestral',
      label: 'Recomendado',
      membershipId: BACKEND_MEMBERSHIP_IDS.plus,
      features: [
        'Todas las funciones del plan Básico',
        'Mayor disponibilidad del Tutor IA',
        'Planes de estudio personalizados',
        'Evaluaciones de práctica',
        'Seguimiento detallado del progreso'
      ]
    },
    {
      id: 'premium',
      name: 'Estudiante Premium',
      description: 'Una experiencia de aprendizaje más completa.',
      price: 'Por definir',
      period: 'Semestral',
      membershipId: BACKEND_MEMBERSHIP_IDS.premium,
      features: [
        'Todas las funciones del plan Plus',
        'Acceso ampliado al Tutor IA',
        'Material de estudio complementario',
        'Historial completo de actividades',
        'Herramientas adicionales de seguimiento'
      ]
    }
  ];

  protected readonly paymentHistory: PaymentRecord[] = [];

  protected isCurrentPlan(planId: string): boolean {
    return this.currentPlan() === planId;
  }

  protected isProcessing(planId: string): boolean {
    return this.processingPlan() === planId;
  }

  /** Crea la sesión de Stripe Checkout para la membresía y redirige a Stripe. */
  protected purchase(plan: MembershipPlan): void {
    if (this.processingPlan() !== null) return;
    this.clearNotice();

    if (this.isCurrentPlan(plan.id)) {
      this.notice.set('Este es tu plan actual.');
      return;
    }
    if (plan.membershipId === undefined) {
      this.notice.set('Este plan no requiere suscripción: funciona con tu monedero digital bajo demanda.');
      return;
    }

    this.processingPlan.set(plan.id);
    this.payments
      .createMembershipCheckout(plan.membershipId)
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
    if (this.isCurrentPlan(plan.id)) {
      return 'Plan actual';
    }

    if (this.isProcessing(plan.id)) {
      return 'Redirigiendo a Stripe…';
    }

    return plan.membershipId === undefined ? 'Usar monedero' : 'Contratar con tarjeta';
  }

  protected clearNotice(): void {
    this.notice.set('');
    this.error.set('');
  }
}