import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import {
  AcademicService,
  ActivityResponse,
  ActivityStatus,
  activityStatusLabel,
  describeAcademicError,
  isValidStudentId,
} from '../../core/services/academic.service';
import { AuthService, LocalUserId } from '../../core/services/auth.service';

type LoadState = 'missing-student' | 'loading' | 'ready' | 'error';
type FilterOption = 'Todas' | ActivityStatus;

@Component({
  selector: 'app-exercises',
  imports: [RouterLink],
  templateUrl: './exercises.html',
  styleUrl: './exercises.scss',
})
export class Exercises {
  private readonly auth = inject(AuthService);
  private readonly academic = inject(AcademicService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly studentId = this.auth.studentId;

  protected readonly state = signal<LoadState>('loading');
  protected readonly activities = signal<ActivityResponse[]>([]);
  protected readonly error = signal('');
  protected readonly actionFeedback = signal('');
  protected readonly actionError = signal('');

  protected readonly completingIds = signal<Set<number>>(new Set());
  protected readonly selectedFilter = signal<FilterOption>('Todas');
  protected readonly filterOptions: readonly { value: FilterOption; label: string }[] = [
    { value: 'Todas', label: 'Todas' },
    { value: 'PENDIENTE', label: 'Pendientes' },
    { value: 'COMPLETADA', label: 'Completadas' },
  ];

  private lastLoadedStudentId: LocalUserId | null = null;

  constructor() {
    effect(() => {
      const id = this.studentId();
      if (!isValidStudentId(id)) {
        this.lastLoadedStudentId = null;
        this.activities.set([]);
        this.state.set('missing-student');
        return;
      }
      if (this.lastLoadedStudentId !== id) {
        this.lastLoadedStudentId = id;
        this.loadActivities(id);
      }
    });
  }

  protected reload(): void {
    const id = this.studentId();
    if (!isValidStudentId(id)) {
      this.state.set('missing-student');
      return;
    }
    this.loadActivities(id);
  }

  private loadActivities(studentId: LocalUserId): void {
    this.state.set('loading');
    this.error.set('');
    this.actionError.set('');

    this.academic
      .getStudentActivities(studentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.activities.set(list ?? []);
          this.state.set('ready');
        },
        error: (err: unknown) => {
          this.error.set(describeAcademicError(err, 'tus actividades y ejercicios'));
          this.state.set('error');
        },
      });
  }

  protected completeActivity(activity: ActivityResponse): void {
    if (activity.status === 'COMPLETADA' || this.isCompleting(activity.id)) return;
    const id = this.studentId();
    if (!isValidStudentId(id)) {
      this.actionError.set('No se encontró tu perfil de estudiante sincronizado.');
      return;
    }

    this.actionFeedback.set('');
    this.actionError.set('');
    this.completingIds.update((set) => new Set(set).add(activity.id));

    this.academic
      .completeActivity(id, activity.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.completingIds.update((set) => {
            const next = new Set(set);
            next.delete(activity.id);
            return next;
          });
          this.activities.update((current) =>
            current.map((item) => (item.id === updated.id ? updated : item)),
          );
          this.actionFeedback.set(
            `¡Listo! La actividad "${updated.type}" (#${updated.id}) quedó marcada como completada y tu progreso global fue actualizado.`,
          );
        },
        error: (err: unknown) => {
          this.completingIds.update((set) => {
            const next = new Set(set);
            next.delete(activity.id);
            return next;
          });
          this.actionError.set(describeAcademicError(err, 'la actividad seleccionada'));
        },
      });
  }

  protected isCompleting(activityId: number): boolean {
    return this.completingIds().has(activityId);
  }

  protected setFilter(filter: FilterOption): void {
    this.selectedFilter.set(filter);
  }

  protected readonly filteredActivities = computed(() => {
    const filter = this.selectedFilter();
    const list = this.activities();
    if (filter === 'Todas') return list;
    return list.filter((item) => item.status === filter);
  });

  protected readonly totalCount = computed(() => this.activities().length);

  protected readonly completedCount = computed(
    () => this.activities().filter((item) => item.status === 'COMPLETADA').length,
  );

  protected readonly pendingCount = computed(
    () => this.activities().filter((item) => item.status === 'PENDIENTE').length,
  );

  protected readonly completionPercentage = computed(() => {
    const total = this.totalCount();
    if (total === 0) return 0;
    return Math.round((this.completedCount() / total) * 100);
  });

  protected readonly activityStatusLabel = activityStatusLabel;
}
