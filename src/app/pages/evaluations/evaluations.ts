import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import {
  AcademicService,
  EvaluationResponse,
  clampPercentage,
  describeAcademicError,
  isValidStudentId,
} from '../../core/services/academic.service';
import { AuthService, LocalUserId } from '../../core/services/auth.service';

type LoadState = 'missing-student' | 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-evaluations',
  imports: [RouterLink],
  templateUrl: './evaluations.html',
  styleUrl: './evaluations.scss',
})
export class Evaluations {
  private readonly auth = inject(AuthService);
  private readonly academic = inject(AcademicService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly studentId = this.auth.studentId;

  protected readonly state = signal<LoadState>('loading');
  protected readonly evaluations = signal<EvaluationResponse[]>([]);
  protected readonly error = signal('');
  protected readonly selectedEvaluationId = signal<number | null>(null);

  private lastLoadedStudentId: LocalUserId | null = null;

  constructor() {
    effect(() => {
      const id = this.studentId();
      if (!isValidStudentId(id)) {
        this.lastLoadedStudentId = null;
        this.evaluations.set([]);
        this.selectedEvaluationId.set(null);
        this.state.set('missing-student');
        return;
      }
      if (this.lastLoadedStudentId !== id) {
        this.lastLoadedStudentId = id;
        this.loadEvaluations(id);
      }
    });
  }

  protected reload(): void {
    const id = this.studentId();
    if (!isValidStudentId(id)) {
      this.state.set('missing-student');
      return;
    }
    this.loadEvaluations(id);
  }

  private loadEvaluations(studentId: LocalUserId): void {
    this.state.set('loading');
    this.error.set('');
    this.academic
      .getStudentEvaluations(studentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.evaluations.set(list ?? []);
          this.state.set('ready');
        },
        error: (err: unknown) => {
          this.error.set(describeAcademicError(err, 'tus evaluaciones'));
          this.state.set('error');
        },
      });
  }

  protected readonly totalEvaluations = computed(() => this.evaluations().length);

  protected readonly averageScore = computed(() => {
    const list = this.evaluations();
    if (list.length === 0) return 0;
    const sum = list.reduce((acc, item) => acc + (Number(item.score) || 0), 0);
    return Math.round((sum / list.length) * 100) / 100;
  });

  protected readonly bestScore = computed(() => {
    const list = this.evaluations();
    if (list.length === 0) return 0;
    return Math.max(...list.map((item) => Number(item.score) || 0));
  });

  protected readonly selectedEvaluation = computed(
    () => this.evaluations().find((item) => item.id === this.selectedEvaluationId()) ?? null,
  );

  protected selectEvaluation(id: number): void {
    this.selectedEvaluationId.set(id);
  }

  protected closeDetail(): void {
    this.selectedEvaluationId.set(null);
  }

  protected formatScore(score: number): number {
    return clampPercentage(score);
  }

  protected scoreBadgeLabel(score: number): string {
    const val = Number(score) || 0;
    if (val >= 90) return 'Excelente';
    if (val >= 70) return 'Aprobada';
    return 'Por reforzar';
  }

  protected scoreBadgeClass(score: number): string {
    const val = Number(score) || 0;
    if (val >= 90) return 'básica';
    if (val >= 70) return 'intermedia';
    return 'avanzada';
  }
}
