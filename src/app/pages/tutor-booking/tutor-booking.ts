import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { VideoCall } from '../../shared/components/video-call/video-call';
import { AcademicService, SubjectResponse, describeAcademicError } from '../../core/services/academic.service';
import {
  BusySlot,
  MAX_TUTORING_MINUTES,
  MIN_TUTORING_MINUTES,
  TutorItem,
  TutoringService,
  TutoringSession,
  billingModeLabel,
  describeBookingError,
  describeTutoringLoadError,
  formatSessionDateTime,
  formatTime,
  safeSessionLink,
  sessionStatusLabel,
  toLocalDateTime,
} from '../../core/services/tutoring.service';
import { formatMoney } from '../../core/services/student-finance.service';

type LoadState = 'idle' | 'loading' | 'ready' | 'error';

/** Estado de una consulta independiente: si una falla, las demás secciones siguen funcionando. */
interface Resource<T> {
  state: LoadState;
  data: T | null;
  error: string;
}

const loading = <T>(): Resource<T> => ({ state: 'loading', data: null, error: '' });
const idle = <T>(): Resource<T> => ({ state: 'idle', data: null, error: '' });

const ALL = 'Todas';

function localDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function nextDay(date: string): string {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + 1);
  return localDate(d);
}

@Component({
  selector: 'app-tutor-booking',
  imports: [VideoCall, RouterLink],
  templateUrl: './tutor-booking.html',
  styleUrl: './tutor-booking.scss'
})
export class TutorBooking {
  private readonly tutoring = inject(TutoringService);
  private readonly academic = inject(AcademicService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly minMinutes = MIN_TUTORING_MINUTES;
  protected readonly durations = [15, 30, 45, 60, 90, 120, 180, 240].filter((m) => m <= MAX_TUTORING_MINUTES);
  protected readonly today = localDate();

  // --- Datos reales del backend ---
  protected readonly tutors = signal<Resource<TutorItem[]>>(loading());
  protected readonly subjects = signal<Resource<SubjectResponse[]>>(loading());
  protected readonly sessions = signal<Resource<TutoringSession[]>>(loading());
  /** Horarios ocupados del tutor seleccionado en la fecha elegida. */
  protected readonly agenda = signal<Resource<BusySlot[]>>(idle());
  private agendaSub: Subscription | null = null;

  // --- Formulario ---
  protected readonly selectedSpecialty = signal(ALL);
  protected readonly selectedTutorId = signal<number | null>(null);
  protected readonly selectedSubjectId = signal<number | null>(null);
  protected readonly selectedDate = signal(this.today);
  protected readonly selectedTime = signal('');
  protected readonly duration = signal(60);
  protected readonly submitting = signal(false);
  /** Se muestran los errores de validación solo tras intentar enviar. */
  protected readonly attempted = signal(false);

  protected readonly feedback = signal('');
  protected readonly bookingSuccess = signal(false);
  protected readonly lastBooking = signal<TutoringSession | null>(null);

  protected readonly callBooking = signal<TutoringSession | null>(null);

  // --- Helpers de presentación ---
  protected readonly formatDateTime = formatSessionDateTime;
  protected readonly formatTime = formatTime;
  protected readonly statusLabel = sessionStatusLabel;
  protected readonly billingLabel = billingModeLabel;
  protected readonly formatMoney = formatMoney;
  protected readonly safeLink = safeSessionLink;

  protected readonly categories = computed(() => {
    const specialties = new Set(
      (this.tutors().data ?? []).map((t) => t.specialty?.trim()).filter((s): s is string => !!s),
    );
    return [ALL, ...[...specialties].sort((a, b) => a.localeCompare(b, 'es'))];
  });

  protected readonly filteredTutors = computed(() => {
    const list = this.tutors().data ?? [];
    const category = this.selectedSpecialty();
    return category === ALL ? list : list.filter((t) => t.specialty?.trim() === category);
  });

  protected readonly selectedTutor = computed(
    () => this.tutors().data?.find((t) => t.tutorId === this.selectedTutorId()) ?? null,
  );

  protected readonly selectedSubject = computed(
    () => this.subjects().data?.find((s) => s.id === this.selectedSubjectId()) ?? null,
  );

  /** Reservas ordenadas: próximas primero (ascendente), luego las pasadas (más reciente primero). */
  protected readonly sortedSessions = computed(() => {
    const now = Date.now();
    const list = [...(this.sessions().data ?? [])];
    const time = (s: TutoringSession) => new Date(s.startAt).getTime();
    const upcoming = list.filter((s) => s.status !== 'FINALIZADA' && time(s) >= now).sort((a, b) => time(a) - time(b));
    const rest = list.filter((s) => !upcoming.includes(s)).sort((a, b) => time(b) - time(a));
    return [...upcoming, ...rest];
  });

  protected readonly upcomingCount = computed(
    () => (this.sessions().data ?? []).filter((s) => s.status !== 'FINALIZADA' && new Date(s.endAt).getTime() >= Date.now()).length,
  );

  /** Choque del horario elegido con la agenda ocupada del tutor (pre-validación; el backend decide). */
  protected readonly overlapsBusySlot = computed(() => {
    const time = this.selectedTime();
    const slots = this.agenda().data;
    if (!time || !slots?.length) return false;
    const start = new Date(toLocalDateTime(this.selectedDate(), time)).getTime();
    const end = start + this.duration() * 60_000;
    return slots.some((s) => new Date(s.startAt).getTime() < end && new Date(s.endAt).getTime() > start);
  });

  /** Primer error de validación del formulario, o cadena vacía si es válido. Replica las reglas del backend. */
  protected readonly validationError = computed(() => {
    if (!this.selectedTutorId()) return 'Selecciona un tutor.';
    if (!this.selectedSubjectId()) return 'Selecciona la materia de la tutoría.';
    const date = this.selectedDate();
    const time = this.selectedTime();
    if (!date) return 'Selecciona la fecha de la tutoría.';
    if (!time) return 'Indica la hora de inicio.';
    const start = new Date(toLocalDateTime(date, time));
    if (Number.isNaN(start.getTime())) return 'La fecha u hora no son válidas.';
    if (start.getTime() <= Date.now()) return 'La tutoría debe programarse en una fecha y hora futuras.';
    const minutes = this.duration();
    if (!Number.isInteger(minutes) || minutes < MIN_TUTORING_MINUTES) {
      return `La duración mínima es de ${MIN_TUTORING_MINUTES} minutos.`;
    }
    if (minutes > MAX_TUTORING_MINUTES) return `La duración máxima es de ${MAX_TUTORING_MINUTES} minutos.`;
    if (this.overlapsBusySlot()) return 'El tutor ya tiene una sesión que se cruza con ese horario. Elige otra hora.';
    return '';
  });

  constructor() {
    this.loadTutors();
    this.loadSubjects();
    this.loadSessions();
  }

  // --- Cargas ---

  protected loadTutors(): void {
    this.tutors.set(loading());
    this.tutoring
      .getTutors()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) =>
          this.tutors.set({ state: 'ready', data: [...(list ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'es')), error: '' }),
        error: (err: unknown) =>
          this.tutors.set({ state: 'error', data: null, error: describeTutoringLoadError(err, 'los tutores') }),
      });
  }

  protected loadSubjects(): void {
    this.subjects.set(loading());
    this.academic
      .getSubjects()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) =>
          this.subjects.set({ state: 'ready', data: [...(list ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'es')), error: '' }),
        error: (err: unknown) =>
          this.subjects.set({ state: 'error', data: null, error: describeAcademicError(err, 'las materias') }),
      });
  }

  protected loadSessions(): void {
    this.sessions.set(loading());
    this.tutoring
      .getMyStudentSessions()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.sessions.set({ state: 'ready', data: list ?? [], error: '' }),
        error: (err: unknown) =>
          this.sessions.set({ state: 'error', data: null, error: describeTutoringLoadError(err, 'tus tutorías') }),
      });
  }

  /** Consulta los horarios ocupados del tutor para el día elegido. */
  protected loadAgenda(): void {
    this.agendaSub?.unsubscribe();
    const tutorId = this.selectedTutorId();
    const date = this.selectedDate();
    if (!tutorId || !date) {
      this.agenda.set(idle());
      return;
    }
    this.agenda.set(loading());
    this.agendaSub = this.tutoring
      .getTutorAgenda(tutorId, `${date}T00:00:00`, `${nextDay(date)}T00:00:00`)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (slots) =>
          this.agenda.set({
            state: 'ready',
            data: [...(slots ?? [])].sort((a, b) => a.startAt.localeCompare(b.startAt)),
            error: '',
          }),
        error: (err: unknown) =>
          this.agenda.set({ state: 'error', data: null, error: describeTutoringLoadError(err, 'la agenda del tutor') }),
      });
  }

  // --- Interacción ---

  private resetFeedback(): void {
    this.feedback.set('');
    this.bookingSuccess.set(false);
  }

  protected setCategory(category: string): void {
    this.selectedSpecialty.set(category);
    this.resetFeedback();
    const tutor = this.selectedTutor();
    if (tutor && category !== ALL && tutor.specialty?.trim() !== category) {
      this.selectedTutorId.set(null);
      this.loadAgenda();
    }
  }

  protected selectTutor(id: number): void {
    this.selectedTutorId.set(id);
    this.resetFeedback();
    this.loadAgenda();
  }

  protected updateSubject(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    this.selectedSubjectId.set(Number.isInteger(value) && value > 0 ? value : null);
    this.resetFeedback();
  }

  protected updateDate(event: Event): void {
    this.selectedDate.set((event.target as HTMLInputElement).value);
    this.resetFeedback();
    this.loadAgenda();
  }

  protected updateTime(event: Event): void {
    this.selectedTime.set((event.target as HTMLInputElement).value);
    this.resetFeedback();
  }

  protected updateDuration(event: Event): void {
    this.duration.set(Number((event.target as HTMLSelectElement).value));
    this.resetFeedback();
  }

  protected initials(name: string | null | undefined): string {
    const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
  }

  protected tutorName(tutorId: number): string {
    return this.tutors().data?.find((t) => t.tutorId === tutorId)?.name ?? `Tutor #${tutorId}`;
  }

  protected subjectName(subjectId: number): string {
    return this.subjects().data?.find((s) => s.id === subjectId)?.name ?? `Materia #${subjectId}`;
  }

  protected formatDate(date: string): string {
    if (!date) return '';
    return new Date(`${date}T12:00:00`).toLocaleDateString('es-MX', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  /** Envía la reserva real al backend tras validar las reglas en el cliente. */
  protected confirmBooking(): void {
    if (this.submitting()) return;
    this.attempted.set(true);
    this.resetFeedback();

    const error = this.validationError();
    if (error) {
      this.feedback.set(error);
      return;
    }

    const tutorId = this.selectedTutorId()!;
    const subjectId = this.selectedSubjectId()!;
    this.submitting.set(true);
    this.tutoring
      .createBooking({
        tutorId,
        subjectId,
        startAt: toLocalDateTime(this.selectedDate(), this.selectedTime()),
        durationMinutes: this.duration(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (session) => {
          this.submitting.set(false);
          this.attempted.set(false);
          this.lastBooking.set(session);
          this.bookingSuccess.set(true);
          const billing =
            session?.billingMode === 'MONEDERO'
              ? ` Se cobraron ${formatMoney(session.amount)} de tu monedero.`
              : session?.billingMode === 'MEMBRESIA'
                ? ' La sesión quedó cubierta por tu membresía.'
                : '';
          this.feedback.set(
            `Tutoría reservada con ${this.tutorName(tutorId)} para el ${formatSessionDateTime(session?.startAt)}.${billing}`,
          );
          this.selectedTime.set('');
          this.loadSessions();
          this.loadAgenda();
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          this.feedback.set(describeBookingError(err));
          // El horario pudo ocuparse mientras tanto.
          this.loadAgenda();
        },
      });
  }
}
