import { VideoCall } from '../../shared/components/video-call/video-call';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AuthService, ROLE_LABEL } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';
import { AcademicService, SubjectResponse } from '../../core/services/academic.service';
import {
  ALLOWED_EXPEDIENTE_TRANSITIONS,
  CrmService,
  DocumentResponse,
  EXPEDIENTE_ESTADOS,
  ExpedienteEstado,
  ExpedienteResponse,
  SlaResponse,
  TransitionResponse,
  describeCrmError,
  documentStatusLabel,
  expedienteStatusLabel,
  formatCrmDateTime,
  formatElapsedHours,
} from '../../core/services/crm.service';
import {
  SupportTicket,
  TicketPriority,
  TicketStatus,
  ticketPriorityLabel,
  ticketStatusLabel,
} from '../../core/services/support.service';
import {
  ClosureReport,
  TutoringService,
  TutoringSession,
  describeClosureError,
  describeTutoringLoadError,
  formatSessionDateTime,
  safeSessionLink,
  sessionHasStarted,
  sessionStatusLabel,
} from '../../core/services/tutoring.service';

type LoadState = 'idle' | 'loading' | 'ready' | 'error';
interface Resource<T> {
  state: LoadState;
  data: T | null;
  error: string;
}
interface Session {
  id: number;
  student: string;
  subject: string;
  date: string;
  time: string;
  status: string;
  report?: string;
}
interface Student {
  id: number;
  name: string;
  subject: string;
  progress: number;
  inactive: number;
  status: string;
  plan: string;
}
interface Slot {
  id: number;
  day: string;
  start: string;
  end: string;
}
interface NavItem {
  id: string;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-staff',
  imports: [FormsModule, RouterLink, RouterLinkActive, VideoCall],
  templateUrl: './staff.html',
  styleUrl: './staff.scss',
})
export class Staff {
  protected auth = inject(AuthService);
  protected theme = inject(ThemeService);
  private route = inject(ActivatedRoute);
  private tutoring = inject(TutoringService);
  private academic = inject(AcademicService);
  private crm = inject(CrmService);
  private destroyRef = inject(DestroyRef);

  protected user = this.auth.user()!;
  protected role = this.user.role;
  protected label = this.role ? ROLE_LABEL[this.role] : '';
  protected isTutor = this.role === 'TUTOR';
  protected base = this.isTutor ? '/tutor' : '/asesor';

  protected nav: NavItem[] = this.isTutor
    ? [
        { id: 'inicio', label: 'Panel principal', icon: '⌂' },
        { id: 'agenda', label: 'Mi agenda', icon: '▦' },
        { id: 'disponibilidad', label: 'Disponibilidad', icon: '◷' },
        { id: 'alumnos', label: 'Mis alumnos', icon: '◎' },
        { id: 'sesiones', label: 'Sesiones e informes', icon: '▤' },
      ]
    : [
        { id: 'inicio', label: 'Panel principal', icon: '⌂' },
        { id: 'expedientes', label: 'Expedientes CRM', icon: '▤' },
        { id: 'alertas', label: 'Alertas de inactividad', icon: '!' },
        { id: 'planes', label: 'Planes académicos', icon: '▧' },
        { id: 'informes', label: 'Informes de sesión', icon: '☑' },
        { id: 'soporte', label: 'Foro de soporte', icon: '◇' },
        { id: 'indicadores', label: 'Indicadores SLA', icon: '◒' },
      ];

  private params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  protected section = computed(
    () => this.nav.find((n) => n.id === this.params().get('section'))?.id || 'inicio',
  );
  protected title = computed(
    () => this.nav.find((n) => n.id === this.section())?.label || 'Panel principal',
  );

  private read<T>(key: string, fallback: T): T {
    try {
      return (JSON.parse(localStorage.getItem(this.auth.scoped(key)) || 'null') as T) || fallback;
    } catch {
      return fallback;
    }
  }
  private persist<T>(key: string, value: T): void {
    try {
      localStorage.setItem(this.auth.scoped(key), JSON.stringify(value));
    } catch {}
  }

  // Datos locales conservados para las secciones que aún no tienen endpoint dedicado (disponibilidad, alumnos de tutor, planes/informes locales)
  protected sessions = signal<Session[]>(
    this.read('staff-sessions', [
      { id: 1, student: 'Alex Rivera', subject: 'Matemáticas · Ecuaciones', date: '2026-12-01', time: '16:00', status: 'Programada' },
      { id: 2, student: 'Sam López', subject: 'Física · Movimiento', date: '2026-12-02', time: '17:00', status: 'Solicitada' },
      { id: 3, student: 'Dani Cruz', subject: 'Álgebra · Funciones', date: '2026-12-03', time: '15:30', status: 'Programada' },
    ]),
  );
  protected students = signal<Student[]>(
    this.read('staff-students', [
      { id: 1, name: 'Alex Rivera', subject: 'Matemáticas', progress: 68, inactive: 1, status: 'Activo', plan: 'Reforzar ecuaciones de primer grado.' },
      { id: 2, name: 'Sam López', subject: 'Física', progress: 34, inactive: 8, status: 'Activo', plan: 'Repasar cinemática y unidades.' },
      { id: 3, name: 'Dani Cruz', subject: 'Álgebra', progress: 52, inactive: 7, status: 'En revisión', plan: 'Practicar funciones y gráficas.' },
      { id: 4, name: 'Noa Silva', subject: 'Química', progress: 0, inactive: 0, status: 'Nuevo', plan: 'Pendiente diagnóstico inicial.' },
    ]),
  );
  protected slots = signal<Slot[]>(
    this.read('staff-slots', [
      { id: 1, day: 'Lunes', start: '15:00', end: '18:00' },
      { id: 2, day: 'Miércoles', start: '16:00', end: '19:00' },
    ]),
  );

  protected closed = computed(() => this.sessions().filter((s) => s.status === 'Finalizada'));
  protected search = signal('');
  protected filtered = computed(() =>
    this.students().filter((s) =>
      (s.name + ' ' + s.subject + ' ' + s.status).toLowerCase().includes(this.search().toLowerCase()),
    ),
  );
  protected notice = signal('');
  protected day = 'Lunes';
  protected start = '15:00';
  protected end = '16:00';
  protected days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  protected selectedStudent = signal<Student | null>(null);
  protected plan = '';
  protected selectedSession = signal<Session | null>(null);
  protected reportTopic = '';
  protected difficulties = '';
  protected activities = '';
  protected understanding = 'En desarrollo';
  protected followup = false;

  constructor() {
    effect(() => this.persist('staff-sessions', this.sessions()));
    effect(() => this.persist('staff-students', this.students()));
    effect(() => this.persist('staff-slots', this.slots()));

    if (this.isTutor) {
      this.loadTutorSessions();
      this.academic
        .getSubjects()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (l) => this.subjectCatalog.set(l ?? []),
          error: () => this.subjectCatalog.set([]),
        });
    } else {
      this.loadAdvisorSupportData();
    }
  }

  protected logout() {
    this.auth.logout();
  }
  protected updateSession(id: number, status: string) {
    this.sessions.update((a) => a.map((s) => (s.id === id ? { ...s, status } : s)));
    this.notice.set('Sesión actualizada.');
  }
  protected openReport(s: Session) {
    this.selectedSession.set(s);
    const lines = s.report?.split('\n') || [];
    this.reportTopic = lines[0]?.replace('Temas: ', '') || s.subject;
    this.difficulties = lines[1]?.replace('Dificultades: ', '') || '';
    this.activities = lines[2]?.replace('Actividades: ', '') || '';
    this.understanding = lines[3]?.replace('Comprensión: ', '') || 'En desarrollo';
    this.followup = lines[4] === 'Continuidad: Sí';
    this.notice.set('');
  }
  protected saveReport() {
    const s = this.selectedSession();
    if (!s || !this.reportTopic.trim() || !this.difficulties.trim() || !this.activities.trim()) return;
    const report = `Temas: ${this.reportTopic}\nDificultades: ${this.difficulties}\nActividades: ${this.activities}\nComprensión: ${this.understanding}\nContinuidad: ${this.followup ? 'Sí' : 'No'}`;
    this.sessions.update((a) => a.map((x) => (x.id === s.id ? { ...x, report, status: 'Finalizada' } : x)));
    this.selectedSession.set(null);
    this.notice.set('Informe guardado localmente.');
  }
  protected addSlot() {
    if (!this.start || !this.end || this.start >= this.end) {
      this.notice.set('La hora final debe ser posterior al inicio.');
      return;
    }
    if (this.slots().some((s) => s.day === this.day && s.start < this.end && s.end > this.start)) {
      this.notice.set('El horario coincide con uno existente.');
      return;
    }
    this.slots.update((a) => [...a, { id: Date.now(), day: this.day, start: this.start, end: this.end }]);
    this.notice.set('Horario añadido.');
  }
  protected removeSlot(id: number) {
    this.slots.update((a) => a.filter((s) => s.id !== id));
    this.notice.set('Horario eliminado.');
  }
  protected editPlan(s: Student) {
    this.selectedStudent.set(s);
    this.plan = s.plan;
    this.notice.set('');
  }
  protected savePlan() {
    const s = this.selectedStudent();
    if (!s || !this.plan.trim()) return;
    this.students.update((a) => a.map((x) => (x.id === s.id ? { ...x, plan: this.plan.trim() } : x)));
    this.selectedStudent.set(null);
    this.notice.set('Plan académico actualizado.');
  }

  // ---------------------------------------------------------------------------
  // Sesiones reales del TUTOR (`/api/v1/tutoring/*`)
  // ---------------------------------------------------------------------------
  protected tutorSessions = signal<Resource<TutoringSession[]>>({ state: 'idle', data: null, error: '' });
  private subjectCatalog = signal<SubjectResponse[]>([]);
  protected readonly formatDateTime = formatSessionDateTime;
  protected readonly sessionStatus = sessionStatusLabel;
  protected readonly safeLink = safeSessionLink;
  protected tutorPending = computed(() =>
    [...(this.tutorSessions().data ?? [])]
      .filter((s) => s.status !== 'FINALIZADA')
      .sort((a, b) => a.startAt.localeCompare(b.startAt)),
  );
  protected tutorClosed = computed(() =>
    [...(this.tutorSessions().data ?? [])]
      .filter((s) => s.status === 'FINALIZADA')
      .sort((a, b) => b.startAt.localeCompare(a.startAt)),
  );
  protected tutorStudentCount = computed(() => new Set((this.tutorSessions().data ?? []).map((s) => s.studentId)).size);
  protected closureSession = signal<TutoringSession | null>(null);
  protected closureTopics = '';
  protected closureObstacles = '';
  protected closureActivities = '';
  protected closureComprehension = 'En desarrollo';
  protected closureContinuity = false;
  protected closureSubmitting = signal(false);
  protected closureError = signal('');
  protected closureAttempted = signal(false);
  protected viewedReport = signal<{
    session: TutoringSession;
    state: LoadState;
    report: ClosureReport | null;
    error: string;
  } | null>(null);
  protected realCallSession = signal<TutoringSession | null>(null);

  protected loadTutorSessions(): void {
    this.tutorSessions.set({ state: 'loading', data: null, error: '' });
    this.tutoring
      .getMyTutorSessions()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (l) => this.tutorSessions.set({ state: 'ready', data: l ?? [], error: '' }),
        error: (e: unknown) =>
          this.tutorSessions.set({ state: 'error', data: null, error: describeTutoringLoadError(e, 'tus sesiones') }),
      });
  }
  protected subjectName(id: number): string {
    return this.subjectCatalog().find((s) => s.id === id)?.name ?? `Materia #${id}`;
  }
  protected studentLabel(s: TutoringSession): string {
    return `Estudiante #${s.studentId}`;
  }
  protected hasStarted(s: TutoringSession): boolean {
    return sessionHasStarted(s);
  }
  protected openClosure(s: TutoringSession): void {
    if (!this.hasStarted(s)) {
      this.notice.set('Podrás registrar el informe de cierre a partir de la hora de inicio de la sesión.');
      return;
    }
    this.closureSession.set(s);
    this.closureTopics = '';
    this.closureObstacles = '';
    this.closureActivities = '';
    this.closureComprehension = 'En desarrollo';
    this.closureContinuity = false;
    this.closureError.set('');
    this.closureAttempted.set(false);
    this.notice.set('');
  }
  protected closeClosure(): void {
    if (this.closureSubmitting()) return;
    this.closureSession.set(null);
  }
  protected submitClosure(): void {
    const s = this.closureSession();
    if (!s || this.closureSubmitting()) return;
    this.closureAttempted.set(true);
    const topics = this.closureTopics.trim(),
      obstacles = this.closureObstacles.trim(),
      activities = this.closureActivities.trim(),
      comprehension = this.closureComprehension.trim();
    if (!topics || !obstacles || !activities || !comprehension) {
      this.closureError.set('Todos los campos del informe son obligatorios.');
      return;
    }
    if (topics.length > 2000 || obstacles.length > 2000 || activities.length > 2000 || comprehension.length > 500) {
      this.closureError.set('Los textos admiten hasta 2000 caracteres (500 para el grado de comprensión).');
      return;
    }
    this.closureError.set('');
    this.closureSubmitting.set(true);
    this.tutoring
      .submitClosureReport(s.sessionId, {
        topics,
        obstacles,
        suggestedActivities: activities,
        comprehension,
        continuityRequired: this.closureContinuity,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.closureSubmitting.set(false);
          this.closureSession.set(null);
          this.notice.set(`Informe registrado. La sesión de ${this.studentLabel(s)} quedó finalizada.`);
          this.loadTutorSessions();
        },
        error: (e: unknown) => {
          this.closureSubmitting.set(false);
          this.closureError.set(describeClosureError(e));
          if (e && (e as { status?: number }).status === 409) this.loadTutorSessions();
        },
      });
  }
  protected viewReport(s: TutoringSession): void {
    this.viewedReport.set({ session: s, state: 'loading', report: null, error: '' });
    this.tutoring
      .getClosureReport(s.sessionId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => this.viewedReport.set({ session: s, state: 'ready', report: r, error: '' }),
        error: (e: unknown) =>
          this.viewedReport.set({
            session: s,
            state: 'error',
            report: null,
            error: describeTutoringLoadError(e, 'el informe de cierre'),
          }),
      });
  }
  protected startRealCall(s: TutoringSession): void {
    this.realCallSession.set(s);
  }
  protected finishRealCall(duration: number): void {
    const s = this.realCallSession();
    this.realCallSession.set(null);
    if (s) {
      this.openClosure(s);
      if (this.closureSession())
        this.notice.set(
          'Duración local: ' + Math.floor(duration / 60) + ' min ' + (duration % 60) + ' s. Completa el informe de cierre.',
        );
    }
  }

  // ===========================================================================
  // Panel del ASESOR ACADÉMICO: CRM (`/api/v1/crm/*`) y Soporte/SLA (`/api/v1/support/*`)
  // ===========================================================================

  protected readonly advisorId = this.auth.advisorId;
  protected readonly currentUserId = this.auth.userId;

  protected readonly allExpedienteStatuses = EXPEDIENTE_ESTADOS;
  protected readonly expedienteStatusLabel = expedienteStatusLabel;
  protected readonly documentStatusLabel = documentStatusLabel;
  protected readonly formatCrmDate = formatCrmDateTime;
  protected readonly formatElapsed = formatElapsedHours;
  protected readonly ticketStatusLabel = ticketStatusLabel;
  protected readonly ticketPriorityLabel = ticketPriorityLabel;

  // --- Búsqueda y expediente CRM por studentId ---
  protected crmStudentIdInput = '';
  protected readonly crmExpediente = signal<Resource<ExpedienteResponse>>({ state: 'idle', data: null, error: '' });
  protected readonly crmTransitions = signal<Resource<TransitionResponse[]>>({ state: 'idle', data: null, error: '' });
  protected readonly crmDocuments = signal<Resource<DocumentResponse[]>>({ state: 'idle', data: null, error: '' });

  // Cambio de estado del expediente
  protected nextCrmStatus: ExpedienteEstado = 'EN_REVISION';
  protected crmStatusNote = '';
  protected readonly crmStatusBusy = signal(false);
  protected readonly crmStatusError = signal('');

  // Asignación de asesor al expediente (`PATCH /crm/students/{studentId}/advisor`)
  protected crmAdvisorIdInput: number | null = null;
  protected readonly crmAdvisorBusy = signal(false);
  protected readonly crmAdvisorError = signal('');

  // Registro de metadatos de documento (`POST /crm/students/{studentId}/documents`)
  protected newDocName = '';
  protected newDocType = 'IDENTIFICACION';
  protected readonly crmDocAddBusy = signal(false);
  protected readonly crmDocAddError = signal('');

  // Verificación / rechazo de documento (`PATCH /crm/students/{studentId}/documents/{documentId}/verification`)
  protected readonly verifyingDoc = signal<DocumentResponse | null>(null);
  protected docReviewStatus: 'VERIFICADO' | 'RECHAZADO' = 'VERIFICADO';
  protected docReviewNote = '';
  protected readonly docReviewBusy = signal(false);
  protected readonly docReviewError = signal('');

  /** Estados de transición válidos a partir del estado actual del expediente. */
  protected readonly allowedNextStatuses = computed< readonly ExpedienteEstado[]>(() => {
    const current = this.crmExpediente().data?.status;
    if (!current) return EXPEDIENTE_ESTADOS;
    return ALLOWED_EXPEDIENTE_TRANSITIONS[current] ?? [];
  });

  /** Indica si todos los documentos del expediente están verificados (requisito para pasar a APROBADO). */
  protected readonly allDocumentsVerified = computed(() => {
    const docs = this.crmDocuments().data ?? [];
    return docs.length > 0 && docs.every((d) => d.status === 'VERIFICADO');
  });

  protected searchExpediente(studentIdOverride?: number): void {
    const raw = studentIdOverride !== undefined ? String(studentIdOverride) : String(this.crmStudentIdInput ?? '').trim();
    const id = Number(raw);
    if (!raw || !Number.isInteger(id) || id <= 0) {
      this.crmExpediente.set({
        state: 'error',
        data: null,
        error: 'Ingresa un ID numérico de estudiante válido (mayor a 0).',
      });
      return;
    }
    this.crmStudentIdInput = String(id);
    this.crmStatusError.set('');
    this.crmAdvisorError.set('');
    this.crmDocAddError.set('');
    this.docReviewError.set('');
    this.loadCrmStudent(id);
  }

  protected loadCrmStudent(studentId: number): void {
    this.crmExpediente.set({ state: 'loading', data: null, error: '' });
    this.crmTransitions.set({ state: 'loading', data: null, error: '' });
    this.crmDocuments.set({ state: 'loading', data: null, error: '' });

    this.crm
      .getExpediente(studentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (exp) => {
          this.crmExpediente.set({ state: 'ready', data: exp, error: '' });
          const nextAllowed = ALLOWED_EXPEDIENTE_TRANSITIONS[exp.status] ?? [];
          this.nextCrmStatus = nextAllowed[0] ?? exp.status;
          const ownAdvId = Number(this.advisorId());
          this.crmAdvisorIdInput = exp.advisorId ?? (Number.isInteger(ownAdvId) && ownAdvId > 0 ? ownAdvId : null);
        },
        error: (err: unknown) => {
          this.crmExpediente.set({
            state: 'error',
            data: null,
            error: describeCrmError(err, `consultar el expediente del estudiante #${studentId}`),
          });
        },
      });

    this.loadCrmTransitions(studentId);
    this.loadCrmDocuments(studentId);
  }

  protected loadCrmTransitions(studentId: number): void {
    this.crmTransitions.set({ state: 'loading', data: null, error: '' });
    this.crm
      .getTransitions(studentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.crmTransitions.set({ state: 'ready', data: list ?? [], error: '' }),
        error: (err: unknown) =>
          this.crmTransitions.set({
            state: 'error',
            data: null,
            error: describeCrmError(err, 'consultar el historial de transiciones'),
          }),
      });
  }

  protected loadCrmDocuments(studentId: number): void {
    this.crmDocuments.set({ state: 'loading', data: null, error: '' });
    this.crm
      .getDocuments(studentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.crmDocuments.set({ state: 'ready', data: list ?? [], error: '' }),
        error: (err: unknown) =>
          this.crmDocuments.set({
            state: 'error',
            data: null,
            error: describeCrmError(err, 'consultar los documentos del expediente'),
          }),
      });
  }

  protected submitCrmStatusChange(): void {
    const exp = this.crmExpediente().data;
    if (!exp || this.crmStatusBusy()) return;
    this.crmStatusError.set('');
    this.notice.set('');

    if (!this.nextCrmStatus) {
      this.crmStatusError.set('Selecciona el nuevo estado del expediente.');
      return;
    }
    const note = this.crmStatusNote.trim();
    if (note.length > 500) {
      this.crmStatusError.set('La observación admite como máximo 500 caracteres.');
      return;
    }

    this.crmStatusBusy.set(true);
    this.crm
      .changeStatus(exp.studentId, this.nextCrmStatus, note || null)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.crmStatusBusy.set(false);
          this.crmExpediente.set({ state: 'ready', data: updated, error: '' });
          const nextAllowed = ALLOWED_EXPEDIENTE_TRANSITIONS[updated.status] ?? [];
          this.nextCrmStatus = nextAllowed[0] ?? updated.status;
          this.crmStatusNote = '';
          this.notice.set(
            `Estado del expediente #${updated.id} actualizado a ${expedienteStatusLabel(updated.status)}.`,
          );
          this.loadCrmTransitions(updated.studentId);
        },
        error: (err: unknown) => {
          this.crmStatusBusy.set(false);
          this.crmStatusError.set(describeCrmError(err, 'cambiar el estado del expediente'));
        },
      });
  }

  protected submitAssignAdvisor(): void {
    const exp = this.crmExpediente().data;
    if (!exp || this.crmAdvisorBusy()) return;
    this.crmAdvisorError.set('');
    this.notice.set('');

    const advId = Number(this.crmAdvisorIdInput);
    if (!Number.isInteger(advId) || advId <= 0) {
      this.crmAdvisorError.set('Ingresa un ID numérico de asesor válido.');
      return;
    }

    this.crmAdvisorBusy.set(true);
    this.crm
      .assignAdvisor(exp.studentId, advId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.crmAdvisorBusy.set(false);
          this.crmExpediente.set({ state: 'ready', data: updated, error: '' });
          this.notice.set(`Asesor #${advId} asignado al expediente del estudiante #${updated.studentId}.`);
        },
        error: (err: unknown) => {
          this.crmAdvisorBusy.set(false);
          this.crmAdvisorError.set(describeCrmError(err, 'asignar el asesor al expediente'));
        },
      });
  }

  protected submitAddDocument(): void {
    const exp = this.crmExpediente().data;
    if (!exp || this.crmDocAddBusy()) return;
    this.crmDocAddError.set('');
    this.notice.set('');

    const name = this.newDocName.trim();
    const type = this.newDocType.trim();
    if (!name || !type) {
      this.crmDocAddError.set('El nombre y el tipo de documento son obligatorios.');
      return;
    }
    if (name.length > 255 || type.length > 50) {
      this.crmDocAddError.set('El nombre admite hasta 255 caracteres y el tipo hasta 50.');
      return;
    }

    this.crmDocAddBusy.set(true);
    this.crm
      .addDocument(exp.studentId, { name, type })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (doc) => {
          this.crmDocAddBusy.set(false);
          this.newDocName = '';
          this.notice.set(`Documento "${doc.name}" registrado en el expediente.`);
          this.loadCrmDocuments(exp.studentId);
        },
        error: (err: unknown) => {
          this.crmDocAddBusy.set(false);
          this.crmDocAddError.set(describeCrmError(err, 'registrar el documento'));
        },
      });
  }

  protected openDocumentVerification(doc: DocumentResponse, defaultStatus: 'VERIFICADO' | 'RECHAZADO' = 'VERIFICADO'): void {
    this.verifyingDoc.set(doc);
    this.docReviewStatus = defaultStatus;
    this.docReviewNote = doc.reviewNote ?? '';
    this.docReviewError.set('');
    this.notice.set('');
  }

  protected closeDocumentVerification(): void {
    if (this.docReviewBusy()) return;
    this.verifyingDoc.set(null);
  }

  protected submitDocumentVerification(): void {
    const doc = this.verifyingDoc();
    if (!doc || this.docReviewBusy()) return;
    this.docReviewError.set('');

    const note = this.docReviewNote.trim();
    if (note.length > 500) {
      this.docReviewError.set('La observación de verificación admite hasta 500 caracteres.');
      return;
    }

    this.docReviewBusy.set(true);
    this.crm
      .verifyDocument(doc.studentId, doc.id, this.docReviewStatus, note || null)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.docReviewBusy.set(false);
          this.verifyingDoc.set(null);
          this.crmDocuments.update((res) => ({
            ...res,
            data: (res.data ?? []).map((d) => (d.id === updated.id ? updated : d)),
          }));
          this.notice.set(
            `Documento "${updated.name}" marcado como ${documentStatusLabel(updated.status)}.`,
          );
        },
        error: (err: unknown) => {
          this.docReviewBusy.set(false);
          this.docReviewError.set(describeCrmError(err, 'verificar el documento'));
        },
      });
  }

  // --- Tickets de Soporte y Reporte SLA (`/api/v1/support/*`) ---
  protected readonly supportTickets = signal<Resource<SupportTicket[]>>({ state: 'idle', data: null, error: '' });
  protected readonly ticketStatusFilter = signal<TicketStatus | ''>('');
  protected readonly slaReport = signal<Resource<SlaResponse>>({ state: 'idle', data: null, error: '' });

  // Tickets abiertos / en revisión / fuera de plazo / alertas de abandono o inactividad
  protected readonly realOpenTickets = computed(() =>
    (this.supportTickets().data ?? []).filter((t) => t.status !== 'CERRADO'),
  );
  protected readonly realOverdueTickets = computed(() =>
    this.realOpenTickets().filter((t) => !t.withinSla),
  );
  protected readonly highPriorityAlertTickets = computed(() =>
    (this.supportTickets().data ?? []).filter((t) => t.priority === 'ALTA' && t.status !== 'CERRADO'),
  );

  // Asignación de ticket
  protected readonly assigningTicketId = signal<number | null>(null);
  protected readonly ticketActionError = signal('');

  // Modal de respuesta a ticket
  protected readonly activeSupportTicket = signal<SupportTicket | null>(null);
  protected supportAnswerText = '';
  protected readonly supportReplyBusy = signal(false);
  protected readonly supportReplyError = signal('');

  // Cierre de ticket
  protected readonly closingTicketId = signal<number | null>(null);

  protected loadAdvisorSupportData(): void {
    this.loadSupportTickets();
    this.loadSlaReport();
  }

  protected loadSupportTickets(): void {
    this.supportTickets.set({ state: 'loading', data: null, error: '' });
    this.ticketActionError.set('');
    const filter = this.ticketStatusFilter();
    this.crm
      .getTickets(filter || undefined)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.supportTickets.set({ state: 'ready', data: list ?? [], error: '' }),
        error: (err: unknown) =>
          this.supportTickets.set({
            state: 'error',
            data: null,
            error: describeCrmError(err, 'cargar las solicitudes de soporte'),
          }),
      });
  }

  protected onTicketFilterChange(status: string): void {
    this.ticketStatusFilter.set((status as TicketStatus) || '');
    this.loadSupportTickets();
  }

  protected loadSlaReport(): void {
    this.slaReport.set({ state: 'loading', data: null, error: '' });
    this.crm
      .getSlaReport()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rep) => this.slaReport.set({ state: 'ready', data: rep, error: '' }),
        error: (err: unknown) =>
          this.slaReport.set({
            state: 'error',
            data: null,
            error: describeCrmError(err, 'consultar los indicadores de SLA'),
          }),
      });
  }

  protected assignTicketToMe(ticket: SupportTicket, priority?: TicketPriority): void {
    if (this.assigningTicketId() !== null) return;
    this.ticketActionError.set('');
    this.notice.set('');

    const ownAdvisorId = Number(this.advisorId());
    if (!Number.isInteger(ownAdvisorId) || ownAdvisorId <= 0) {
      this.ticketActionError.set(
        'No se encontró tu ID de asesor académico sincronizado. Cierra sesión y vuelve a iniciarla.',
      );
      return;
    }

    this.assigningTicketId.set(ticket.id);
    this.crm
      .assignTicket(ticket.id, ownAdvisorId, priority ?? ticket.priority)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.assigningTicketId.set(null);
          this.replaceSupportTicket(updated);
          this.notice.set(`Ticket #${updated.id} asignado a tu perfil de asesor (#${ownAdvisorId}).`);
        },
        error: (err: unknown) => {
          this.assigningTicketId.set(null);
          this.ticketActionError.set(describeCrmError(err, `asignar el ticket #${ticket.id}`));
        },
      });
  }

  protected openSupportReplyModal(ticket: SupportTicket): void {
    this.activeSupportTicket.set(ticket);
    this.supportAnswerText = ticket.response ?? '';
    this.supportReplyError.set('');
    this.ticketActionError.set('');
    this.notice.set('');
  }

  protected closeSupportReplyModal(): void {
    if (this.supportReplyBusy()) return;
    this.activeSupportTicket.set(null);
  }

  protected submitSupportReply(): void {
    const ticket = this.activeSupportTicket();
    if (!ticket || this.supportReplyBusy()) return;
    this.supportReplyError.set('');

    const text = this.supportAnswerText.trim();
    if (!text) {
      this.supportReplyError.set('Escribe una respuesta para el estudiante.');
      return;
    }
    if (text.length > 2000) {
      this.supportReplyError.set('La respuesta admite como máximo 2000 caracteres.');
      return;
    }

    this.supportReplyBusy.set(true);
    this.crm
      .respondTicket(ticket.id, text)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.supportReplyBusy.set(false);
          this.activeSupportTicket.set(null);
          this.replaceSupportTicket(updated);
          this.notice.set(`Respuesta enviada al ticket #${updated.id}. Estado actual: ${ticketStatusLabel(updated.status)}.`);
        },
        error: (err: unknown) => {
          this.supportReplyBusy.set(false);
          this.supportReplyError.set(describeCrmError(err, `responder el ticket #${ticket.id}`));
        },
      });
  }

  protected closeSupportTicket(ticket: SupportTicket): void {
    if (this.closingTicketId() !== null) return;
    this.ticketActionError.set('');
    this.notice.set('');

    this.closingTicketId.set(ticket.id);
    this.crm
      .closeTicket(ticket.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.closingTicketId.set(null);
          this.replaceSupportTicket(updated);
          this.notice.set(`Ticket #${updated.id} cerrado correctamente.`);
          this.loadSlaReport();
        },
        error: (err: unknown) => {
          this.closingTicketId.set(null);
          this.ticketActionError.set(describeCrmError(err, `cerrar el ticket #${ticket.id}`));
        },
      });
  }

  protected isMyTicket(ticket: SupportTicket): boolean {
    const ownAdvisorId = Number(this.advisorId());
    return Number.isInteger(ownAdvisorId) && ownAdvisorId > 0 && ticket.advisorId === ownAdvisorId;
  }

  private replaceSupportTicket(updated: SupportTicket): void {
    this.supportTickets.update((res) => ({
      ...res,
      data: (res.data ?? []).map((t) => (t.id === updated.id ? updated : t)),
    }));
  }
}
