
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  MAX_TICKET_DESCRIPTION,
  SupportService,
  SupportTicket,
  describeSupportError,
  formatTicketDate,
  ticketPriorityLabel,
  ticketStatusLabel,
} from '../../core/services/support.service';

type LoadState = 'loading' | 'ready' | 'error';

interface FAQ {
  id: string;
  category: string;
  question: string;
  answer: string;
}

@Component({
  selector: 'app-support',
  imports: [],
  templateUrl: './support.html',
  styleUrl: './support.scss'
})
export class Support {
  private readonly support = inject(SupportService);
  private readonly destroyRef = inject(DestroyRef);

  protected searchTerm = signal('');
  protected selectedCategory = signal('Todas');
  protected expandedFaqId = signal<string | null>(null);
  protected confirmationMessage = signal('');

  // --- Tickets reales (`/api/v1/support/tickets`) ---
  protected readonly maxDescription = MAX_TICKET_DESCRIPTION;
  protected readonly ticketsState = signal<LoadState>('loading');
  protected readonly tickets = signal<SupportTicket[]>([]);
  protected readonly ticketsError = signal('');
  protected readonly submitting = signal(false);
  protected readonly submitError = signal('');
  protected readonly ticketCategory = signal('');
  protected readonly ticketDescription = signal('');
  protected readonly expandedTicketId = signal<number | null>(null);

  /** Texto final que se envía: la categoría se antepone porque el backend solo recibe `description`. */
  protected readonly composedDescription = computed(() => {
    const description = this.ticketDescription().trim();
    const category = this.ticketCategory();
    return category && description ? `[${category}] ${description}` : description;
  });
  protected readonly remaining = computed(() => this.maxDescription - this.composedDescription().length);

  protected readonly sortedTickets = computed(() =>
    [...this.tickets()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
  protected readonly openTicketsCount = computed(() => this.tickets().filter((t) => t.status !== 'CERRADO').length);

  protected readonly statusLabel = ticketStatusLabel;
  protected readonly priorityLabel = ticketPriorityLabel;
  protected readonly formatDate = formatTicketDate;

  constructor() {
    this.loadTickets();
  }

  protected loadTickets(): void {
    this.ticketsState.set('loading');
    this.support
      .getMyTickets()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.tickets.set(list ?? []);
          this.ticketsError.set('');
          this.ticketsState.set('ready');
        },
        error: (err: unknown) => {
          this.ticketsError.set(describeSupportError(err, 'load'));
          this.ticketsState.set('error');
        },
      });
  }

  protected toggleTicket(id: number): void {
    this.expandedTicketId.update((current) => (current === id ? null : id));
  }

  /** Tiempo transcurrido legible a partir de `elapsedMinutes`. */
  protected elapsedLabel(minutes: number): string {
    if (!Number.isFinite(minutes) || minutes < 60) return `${Math.max(0, Math.round(minutes || 0))} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 48) return `${hours} h`;
    return `${Math.floor(hours / 24)} días`;
  }

  protected readonly categories = [
    'Todas',
    'Cuenta',
    'Tutor IA',
    'Estudio',
    'Tutorías',
    'Pagos'
  ];

  protected readonly faqs: FAQ[] = [
    {
      id: 'account',
      category: 'Cuenta',
      question: '¿Cómo puedo administrar mi cuenta?',
      answer: 'Desde tu espacio de estudiante puedes consultar las diferentes secciones de la plataforma. Las opciones de edición del perfil y administración de cuenta se habilitarán conforme se integre el servicio correspondiente.'
    },
    {
      id: 'chat',
      category: 'Tutor IA',
      question: '¿Cómo puedo iniciar una conversación con el Tutor IA?',
      answer: 'Entra a la sección Tutor IA, escribe tu pregunta en el cuadro de conversación y utiliza el botón de envío. En el prototipo actual puedes probar la interfaz y consultar el historial local. Las respuestas automáticas del tutor se habilitarán al integrar el servicio de inteligencia artificial.'
    },
    {
      id: 'history',
      category: 'Tutor IA',
      question: '¿Dónde puedo consultar mis conversaciones anteriores?',
      answer: 'Entra a la sección Historial de chats desde el menú lateral. Desde ahí puedes buscar, abrir y eliminar las conversaciones guardadas en este navegador.'
    },
    {
      id: 'study',
      category: 'Estudio',
      question: '¿Cómo puedo modificar mi plan de estudio?',
      answer: 'Accede a Mi plan de estudio para consultar tus temas, ajustar la organización y marcar actividades como completadas. En el prototipo, estos cambios son demostrativos y se administran localmente.'
    },
    {
      id: 'exercises',
      category: 'Estudio',
      question: '¿Cómo puedo practicar con ejercicios?',
      answer: 'Entra a la sección Ejercicios, selecciona una asignatura, un tema y el nivel de dificultad. Después podrás trabajar con los ejercicios que presenta el prototipo.'
    },
    {
      id: 'booking',
      category: 'Tutorías',
      question: '¿Cómo puedo reservar una tutoría?',
      answer: 'Accede a Reservar tutoría, selecciona un tutor y una materia, y elige fecha, hora de inicio y duración (mínimo 15 minutos). Si tienes una membresía vigente la sesión queda cubierta; si no, el costo se descuenta de tu monedero. Al confirmar recibirás el enlace de la sesión.'
    },
    {
      id: 'cancel',
      category: 'Tutorías',
      question: '¿Puedo cancelar una tutoría?',
      answer: 'Por ahora las reservas no pueden cancelarse desde la plataforma. Si necesitas cambiar una tutoría, envía una solicitud a soporte desde esta página indicando la fecha y el tutor.'
    },
    {
      id: 'membership',
      category: 'Pagos',
      question: '¿Cómo puedo cambiar mi membresía?',
      answer: 'Entra a Membresía y pagos y selecciona el plan que deseas consultar. Por ahora, la selección es únicamente demostrativa: no activa una suscripción ni genera cobros.'
    },
    {
      id: 'payment',
      category: 'Pagos',
      question: '¿Cómo puedo registrar un método de pago?',
      answer: 'La administración de métodos de pago todavía no está habilitada. Se incorporará cuando se integre un servicio de pagos seguro.'
    }
  ];

  protected filteredFaqs = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const category = this.selectedCategory();

    return this.faqs.filter(faq => {
      const matchesCategory =
        category === 'Todas' || faq.category === category;

      const matchesSearch =
        !term ||
        faq.question.toLowerCase().includes(term) ||
        faq.answer.toLowerCase().includes(term) ||
        faq.category.toLowerCase().includes(term);

      return matchesCategory && matchesSearch;
    });
  });

  protected updateSearch(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchTerm.set(input.value);
  }

  protected selectCategory(category: string): void {
    this.selectedCategory.set(category);
  }

  protected toggleFaq(id: string): void {
    this.expandedFaqId.update(current => current === id ? null : id);
  }

  protected updateCategory(event: Event): void {
    this.ticketCategory.set((event.target as HTMLSelectElement).value);
    this.submitError.set('');
  }

  protected updateDescription(event: Event): void {
    this.ticketDescription.set((event.target as HTMLTextAreaElement).value);
    this.submitError.set('');
  }

  /** Crea el ticket real en el backend (`POST /support/tickets`). */
  protected sendMessage(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;

    const form = event.target as HTMLFormElement;
    this.confirmationMessage.set('');
    this.submitError.set('');

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const description = this.composedDescription();
    if (!this.ticketDescription().trim()) {
      this.submitError.set('Describe tu duda o problema.');
      return;
    }
    if (description.length > this.maxDescription) {
      this.submitError.set(`La descripción admite como máximo ${this.maxDescription} caracteres.`);
      return;
    }

    this.submitting.set(true);
    this.support
      .createTicket(description)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (ticket) => {
          this.submitting.set(false);
          this.confirmationMessage.set(
            `Tu solicitud se registró con el folio #${ticket?.id ?? '—'}. Un asesor la atenderá; puedes darle seguimiento en "Mis tickets".`,
          );
          this.ticketCategory.set('');
          this.ticketDescription.set('');
          form.reset();
          this.loadTickets();
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          this.submitError.set(describeSupportError(err, 'create'));
        },
      });
  }

  protected clearConfirmation(): void {
    this.confirmationMessage.set('');
  }

  protected clearSearch(): void {
    this.searchTerm.set('');
    this.selectedCategory.set('Todas');
  }
}
