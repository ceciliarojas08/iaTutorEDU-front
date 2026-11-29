import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import {
  AcademicService,
  PlanResponse,
  PlanSubjectResponse,
  PlanSubjectStatus,
  SubjectColor,
  SubjectResponse,
  clampPercentage,
  describeAcademicError,
  isValidStudentId,
  planSubjectStatusLabel,
  subjectColorByIndex,
  subjectSymbolByName,
} from '../../core/services/academic.service';
import { AuthService, LocalUserId } from '../../core/services/auth.service';

type PlanLoadState = 'missing-student' | 'loading' | 'ready' | 'empty' | 'error';
type CatalogLoadState = 'loading' | 'ready' | 'error';
type SubjectFilter = 'Todas' | PlanSubjectStatus;

export interface PlanSubjectView {
  subjectId: number;
  name: string;
  educationLevel: string | null;
  status: PlanSubjectStatus;
  statusLabel: string;
  progress: number;
  color: SubjectColor;
  symbol: string;
}

@Component({
  selector: 'app-study-plan',
  imports: [RouterLink],
  templateUrl: './study-plan.html',
  styleUrl: './study-plan.scss',
})
export class StudyPlan {
  private readonly auth = inject(AuthService);
  private readonly academic = inject(AcademicService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly studentId = this.auth.studentId;

  // Estado del plan académico del estudiante
  protected readonly planState = signal<PlanLoadState>('loading');
  protected readonly plan = signal<PlanResponse | null>(null);
  protected readonly planError = signal('');

  // Catálogo general de materias (/api/v1/academic/subjects)
  protected readonly catalogState = signal<CatalogLoadState>('loading');
  protected readonly catalogSubjects = signal<SubjectResponse[]>([]);
  protected readonly catalogError = signal('');

  // Filtro de estado de materias en el plan
  protected readonly selectedFilter = signal<SubjectFilter>('Todas');
  protected readonly filterOptions: readonly { value: SubjectFilter; label: string }[] = [
    { value: 'Todas', label: 'Todas' },
    { value: 'EN_CURSO', label: 'En curso' },
    { value: 'PENDIENTE', label: 'Pendientes' },
    { value: 'COMPLETADA', label: 'Completadas' },
  ];

  private lastLoadedStudentId: LocalUserId | null = null;

  constructor() {
    this.loadCatalog();

    effect(() => {
      const id = this.studentId();
      if (!isValidStudentId(id)) {
        this.lastLoadedStudentId = null;
        this.plan.set(null);
        this.planState.set('missing-student');
        return;
      }
      if (this.lastLoadedStudentId !== id) {
        this.lastLoadedStudentId = id;
        this.loadPlan(id);
      }
    });
  }

  protected reload(): void {
    this.loadCatalog();
    const id = this.studentId();
    if (isValidStudentId(id)) {
      this.loadPlan(id);
    } else {
      this.planState.set('missing-student');
    }
  }

  protected loadCatalog(): void {
    this.catalogState.set('loading');
    this.catalogError.set('');
    this.academic
      .getSubjects()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.catalogSubjects.set(list ?? []);
          this.catalogState.set('ready');
        },
        error: (err: unknown) => {
          this.catalogError.set(describeAcademicError(err, 'el catálogo de materias'));
          this.catalogState.set('error');
        },
      });
  }

  protected loadPlan(studentId: LocalUserId): void {
    this.planState.set('loading');
    this.planError.set('');
    this.academic
      .getStudentPlan(studentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const subjects = res?.subjects ?? [];
          if (!res || subjects.length === 0) {
            this.plan.set(res ?? null);
            this.planState.set('empty');
            return;
          }
          this.plan.set({ ...res, subjects });
          this.planState.set('ready');
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 404) {
            this.plan.set(null);
            this.planState.set('empty');
            return;
          }
          this.planError.set(describeAcademicError(err, 'tu plan de estudio'));
          this.planState.set('error');
        },
      });
  }

  protected readonly planSubjects = computed<PlanSubjectView[]>(() => {
    const raw = this.plan()?.subjects ?? [];
    const catalogMap = new Map<number, SubjectResponse>(
      this.catalogSubjects().map((s) => [s.id, s]),
    );
    return raw.map((item: PlanSubjectResponse, index: number) => {
      const cat = catalogMap.get(item.subjectId);
      const name = item.name || cat?.name || `Materia #${item.subjectId}`;
      return {
        subjectId: item.subjectId,
        name,
        educationLevel: cat?.educationLevel ?? null,
        status: item.status,
        statusLabel: planSubjectStatusLabel(item.status),
        progress: clampPercentage(item.progressPercent),
        color: subjectColorByIndex(index),
        symbol: subjectSymbolByName(name),
      };
    });
  });

  protected readonly filteredPlanSubjects = computed<PlanSubjectView[]>(() => {
    const filter = this.selectedFilter();
    const all = this.planSubjects();
    if (filter === 'Todas') return all;
    return all.filter((s) => s.status === filter);
  });

  protected readonly totalSubjectsCount = computed(() => this.planSubjects().length);

  protected readonly completedSubjectsCount = computed(
    () => this.planSubjects().filter((s) => s.status === 'COMPLETADA').length,
  );

  protected readonly inProgressSubjectsCount = computed(
    () => this.planSubjects().filter((s) => s.status === 'EN_CURSO').length,
  );

  protected readonly averagePlanProgress = computed(() => {
    const list = this.planSubjects();
    if (list.length === 0) return 0;
    const sum = list.reduce((acc, item) => acc + item.progress, 0);
    return Math.round(sum / list.length);
  });

  protected isSubjectInPlan(subjectId: number): boolean {
    return this.planSubjects().some((s) => s.subjectId === subjectId);
  }

  protected changeFilter(filter: SubjectFilter): void {
    this.selectedFilter.set(filter);
  }
}
