import { Component, signal } from '@angular/core';

interface MembershipPlan {
  id: string;
  name: string;
  description: string;
  price: string;
  period: string;
  features: string[];
  label?: string;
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

  protected currentPlan = signal('basico');
  protected selectedPlan = signal('basico');
  protected notice = signal('');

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

  protected isSelectedPlan(planId: string): boolean {
    return this.selectedPlan() === planId;
  }

  protected selectPlan(plan: MembershipPlan): void {
    if (this.isCurrentPlan(plan.id)) {
      this.notice.set('Este es tu plan actual.');
      return;
    }

    this.selectedPlan.set(plan.id);

    this.notice.set(
      `Seleccionaste el plan ${plan.name}. La activación y los cobros estarán disponibles cuando se integre el servicio de pagos.`
    );
  }

  protected getPlanButtonLabel(plan: MembershipPlan): string {
    if (this.isCurrentPlan(plan.id)) {
      return 'Plan actual';
    }

    if (this.isSelectedPlan(plan.id)) {
      return 'Seleccionado';
    }

    return 'Seleccionar plan';
  }

  protected clearNotice(): void {
    this.notice.set('');
  }
}