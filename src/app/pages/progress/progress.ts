import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import {
  AcademicService,
  ActivityResponse,
  EvaluationResponse,
  PlanSubjectResponse,
  PlanSubjectStatus,
  ProgressResponse,
  SubjectColor,
  activityStatusLabel,
  clampPercentage,
  describeAcademicError,
  isValidStudentId,
  planSubjectStatusLabel,
  subjectColorByIndex,
  subjectSymbolByName,
} from '../../core/services/academic.service';
import { AuthService, LocalUserId } from '../../core/services/auth.service';

type LoadState = 'missing-student' | 'loading' | 'ready' | 'error';

export interface SubjectProgressView {
  subjectId: number;
  name: string;
  progress: number;
  status: PlanSubjectStatus;
  statusLabel: string;
  color: SubjectColor;
  symbol: string;
}

@Component({
  selector: 'app-progress',
  imports: [RouterLink],
  templateUrl: './progress.html',
  styleUrl: './progress.scss',
})
export class Progress {
  private readonly auth = inject(AuthService);
  private readonly academic = inject(AcademicService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly studentId = this.auth.studentId;

  // Progreso principal desde /api/v1/academic/progress/{studentId}
  protected readonly progressState = signal<LoadState>('loading');
  protected readonly progressData = signal<ProgressResponse | null>(null);
  protected readonly progressError = signal('');

  // Actividades y evaluaciones reales para enriquecer el resumen reciente
  protected readonly activities = signal<ActivityResponse[]>([]);
  protected readonly evaluations = signal<EvaluationResponse[]>([]);

  private lastLoadedStudentId: LocalUserId | null = null;

  constructor() {
    effect(() => {
      const id = this.studentId();
      if (!isValidStudentId(id)) {
        this.lastLoadedStudentId = null;
        this.progressData.set(null);
        this.activities.set([]);
        this.evaluations.set([]);
        this.progressState.set('missing-student');
        return;
      }
      if (this.lastLoadedStudentId !== id) {
        this.lastLoadedStudentId = id;
        this.loadStudentData(id);
      }
    });
  }

  protected reload(): void {
    const id = this.studentId();
    if (!isValidStudentId(id)) {
      this.progressState.set('missing-student');
      return;
    }
    this.loadStudentData(id);
  }

  private loadStudentData(studentId: LocalUserId): void {
    this.progressState.set('loading');
    this.progressError.set('');

    this.academic
      .getStudentProgress(studentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.progressData.set({
            ...data,
            subjects: data.subjects ?? [],
          });
          this.progressState.set('ready');
        },
        error: (err: unknown) => {
          this.progressError.set(describeAcademicError(err, 'tu progreso académico'));
          this.progressState.set('error');
        },
      });

    this.academic
      .getStudentActivities(studentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.activities.set(list ?? []),
        error: () => this.activities.set([]),
      });

    this.academic
      .getStudentEvaluations(studentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.evaluations.set(list ?? []),
        error: () => this.evaluations.set([]),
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

  protected readonly pendingActivities = computed(() =>
    Math.max(0, this.totalActivities() - this.completedActivities()),
  );

  protected readonly subjects = computed<SubjectProgressView[]>(() => {
    const raw = this.progressData()?.subjects ?? [];
    return raw.map((item: PlanSubjectResponse, index: number) => ({
      subjectId: item.subjectId,
      name: item.name,
      progress: clampPercentage(item.progressPercent),
      status: item.status,
      statusLabel: planSubjectStatusLabel(item.status),
      color: subjectColorByIndex(index),
      symbol: subjectSymbolByName(item.name),
    }));
  });

  protected readonly averageSubjectProgress = computed(() => {
    const list = this.subjects();
    if (list.length === 0) return 0;
    const sum = list.reduce((acc, s) => acc + s.progress, 0);
    return Math.round(sum / list.length);
  });

  protected readonly strengths = computed(() =>
    this.subjects().filter((s) => s.progress >= 70 || s.status === 'COMPLETADA'),
  );

  protected readonly improvementAreas = computed(() =>
    this.subjects().filter((s) => s.progress < 70 && s.status !== 'COMPLETADA'),
  );

  protected readonly averageEvaluationScore = computed(() => {
    const evals = this.evaluations();
    if (evals.length === 0) return null;
    const sum = evals.reduce((acc, e) => acc + (Number(e.score) || 0), 0);
    return Math.round(sum / evals.length);
  });

  protected readonly activityStatusLabel = activityStatusLabel;
}
