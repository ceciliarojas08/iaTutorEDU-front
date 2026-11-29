import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import {
  AcademicService,
  PlanSubjectResponse,
  ProgressResponse,
  clampPercentage,
  describeAcademicError,
  isValidStudentId,
  planSubjectStatusLabel,
} from '../../core/services/academic.service';
import { AuthService, LocalUserId } from '../../core/services/auth.service';

type LoadState = 'missing-student' | 'loading' | 'ready' | 'error';

@Component({
  imports: [RouterLink],
  selector: 'app-dashboard',
  styleUrl: './dashboard.scss',
  templateUrl: './dashboard.html',
})
export class Dashboard {
  protected readonly auth = inject(AuthService);
  private readonly academic = inject(AcademicService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly firstName = computed(
    () => this.auth.user()?.name?.split(' ')[0] || 'estudiante',
  );

  protected readonly reservations = (() => {
    try {
      return (
        JSON.parse(localStorage.getItem(this.auth.scoped('bookings-demo')) || '[]') as unknown[]
      ).length;
    } catch {
      return 0;
    }
  })();

  protected readonly progressState = signal<LoadState>('loading');
  protected readonly progressData = signal<ProgressResponse | null>(null);
  protected readonly progressError = signal('');

  private lastLoadedStudentId: LocalUserId | null = null;

  constructor() {
    effect(() => {
      const id = this.auth.studentId();
      if (!isValidStudentId(id)) {
        this.lastLoadedStudentId = null;
        this.progressData.set(null);
        this.progressState.set('missing-student');
        return;
      }
      if (this.lastLoadedStudentId !== id) {
        this.lastLoadedStudentId = id;
        this.loadProgress(id);
      }
    });
  }

  protected reloadProgress(): void {
    const id = this.auth.studentId();
    if (!isValidStudentId(id)) {
      this.progressState.set('missing-student');
      return;
    }
    this.loadProgress(id);
  }

  private loadProgress(studentId: LocalUserId): void {
    this.progressState.set('loading');
    this.progressError.set('');
    this.academic
      .getStudentProgress(studentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.progressData.set({ ...res, subjects: res.subjects ?? [] });
          this.progressState.set('ready');
        },
        error: (err: unknown) => {
          this.progressError.set(describeAcademicError(err, 'tu progreso académico'));
          this.progressState.set('error');
        },
      });
  }

  protected readonly overallProgress = computed(() =>
    clampPercentage(this.progressData()?.globalPercentage),
  );

  protected readonly completedActivities = computed(
    () => this.progressData()?.completedActivities ?? 0,
  );

  protected readonly totalActivities = computed(
    () => this.progressData()?.totalActivities ?? 0,
  );

  protected readonly subjects = computed<PlanSubjectResponse[]>(
    () => this.progressData()?.subjects ?? [],
  );

  protected readonly activeSubjectsCount = computed(() => this.subjects().length);

  protected readonly planSubjectStatusLabel = planSubjectStatusLabel;
  protected readonly clampPercentage = clampPercentage;
}
