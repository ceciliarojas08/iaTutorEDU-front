
import { Component, computed, signal } from '@angular/core';

type ActivityPeriod = 'Semana' | 'Mes';

interface SubjectProgress {
  id: string;
  name: string;
  progress: number;
  completedTopics: number;
  totalTopics: number;
  color: string;
  status: string;
}

interface ChartItem {
  label: string;
  minutes: number;
  height: number;
}

interface AcademicActivity {
  id: number;
  title: string;
  description: string;
  date: string;
  type: 'study' | 'exercise' | 'evaluation';
  status: string;
}

@Component({
  selector: 'app-progress',
  imports: [],
  templateUrl: './progress.html',
  styleUrl: './progress.scss'
})
export class Progress {

  // PROGRESO POR MATERIA

  protected readonly subjects: SubjectProgress[] = [
    {
      id: 'programacion',
      name: 'Programación',
      progress: 80,
      completedTopics: 8,
      totalTopics: 10,
      color: 'blue',
      status: 'Buen dominio'
    },
    {
      id: 'calculo',
      name: 'Cálculo diferencial',
      progress: 67,
      completedTopics: 6,
      totalTopics: 9,
      color: 'purple',
      status: 'En desarrollo'
    },
    {
      id: 'algebra',
      name: 'Álgebra lineal',
      progress: 45,
      completedTopics: 4,
      totalTopics: 9,
      color: 'orange',
      status: 'Requiere práctica'
    },
    {
      id: 'fisica',
      name: 'Física',
      progress: 30,
      completedTopics: 3,
      totalTopics: 10,
      color: 'green',
      status: 'Requiere atención'
    }
  ];


  // ACTIVIDAD SEMANAL DE DEMOSTRACIÓN

  private readonly weeklyData: ChartItem[] = [
    { label: 'Lun', minutes: 35, height: 44 },
    { label: 'Mar', minutes: 55, height: 69 },
    { label: 'Mié', minutes: 40, height: 50 },
    { label: 'Jue', minutes: 75, height: 94 },
    { label: 'Vie', minutes: 50, height: 63 },
    { label: 'Sáb', minutes: 20, height: 25 },
    { label: 'Dom', minutes: 0, height: 0 }
  ];


  // ACTIVIDAD MENSUAL DE DEMOSTRACIÓN

  private readonly monthlyData: ChartItem[] = [
    { label: 'Semana 1', minutes: 180, height: 75 },
    { label: 'Semana 2', minutes: 220, height: 92 },
    { label: 'Semana 3', minutes: 165, height: 69 },
    { label: 'Semana 4', minutes: 240, height: 100 }
  ];


  // ACTIVIDAD RECIENTE DE DEMOSTRACIÓN

  protected readonly recentActivities: AcademicActivity[] = [
    {
      id: 1,
      title: 'Tema completado',
      description: 'Estructuras de control · Programación',
      date: 'Hoy',
      type: 'study',
      status: 'Completado'
    },
    {
      id: 2,
      title: 'Práctica de ejercicios',
      description: 'Arreglos y matrices · Programación',
      date: 'Ayer',
      type: 'exercise',
      status: 'Registrada'
    },
    {
      id: 3,
      title: 'Evaluación realizada',
      description: 'Fundamentos de cálculo',
      date: 'Hace 2 días',
      type: 'evaluation',
      status: 'Finalizada'
    },
    {
      id: 4,
      title: 'Tema en progreso',
      description: 'Límites y continuidad · Cálculo diferencial',
      date: 'Hace 3 días',
      type: 'study',
      status: 'En progreso'
    }
  ];


  // FORTALEZAS Y TEMAS POR REFORZAR

  protected readonly strengths = [
    {
      title: 'Estructuras de control',
      subject: 'Programación',
      description: 'Buen manejo de condiciones y ciclos.'
    },
    {
      title: 'Fundamentos de programación',
      subject: 'Programación',
      description: 'Comprensión de conceptos básicos.'
    },
    {
      title: 'Reglas de derivación',
      subject: 'Cálculo diferencial',
      description: 'Avance favorable en procedimientos.'
    }
  ];


  protected readonly improvementAreas = [
    {
      title: 'Límites y continuidad',
      subject: 'Cálculo diferencial',
      recommendation: 'Reforzar conceptos y resolución de ejercicios.'
    },
    {
      title: 'Matrices y operaciones',
      subject: 'Álgebra lineal',
      recommendation: 'Practicar operaciones y determinantes.'
    },
    {
      title: 'Movimiento rectilíneo',
      subject: 'Física',
      recommendation: 'Repasar velocidad, posición y aceleración.'
    }
  ];


  // FILTRO DE ACTIVIDAD

  protected period = signal<ActivityPeriod>('Semana');


  protected chartData = computed(() =>
    this.period() === 'Semana'
      ? this.weeklyData
      : this.monthlyData
  );


  // ESTADÍSTICAS CALCULADAS

  protected completedTopics = computed(() =>
    this.subjects.reduce(
      (total, subject) => total + subject.completedTopics,
      0
    )
  );

  protected totalTopics = computed(() =>
    this.subjects.reduce(
      (total, subject) => total + subject.totalTopics,
      0
    )
  );

  protected overallProgress = computed(() => {

    const total = this.totalTopics();

    if (total === 0) {
      return 0;
    }

    return Math.round(
      (this.completedTopics() / total) * 100
    );

  });


  // TIEMPO DE ESTUDIO

  protected totalStudyMinutes = computed(() =>
    this.chartData().reduce(
      (total, activity) => total + activity.minutes,
      0
    )
  );

  protected totalStudyLabel = computed(() => {

    const minutes = this.totalStudyMinutes();

    const hours = Math.floor(minutes / 60);

    const remainingMinutes = minutes % 60;

    return hours > 0
      ? `${hours} h ${remainingMinutes} min`
      : `${remainingMinutes} min`;

  });


  // CAMBIAR PERIODO DEL GRÁFICO

  protected setPeriod(period: ActivityPeriod): void {

    this.period.set(period);

  }


  // ICONOS DE LAS ACTIVIDADES

  protected getActivityIcon(type: AcademicActivity['type']): string {

    switch (type) {

      case 'study':
        return '▤';

      case 'exercise':
        return '✎';

      case 'evaluation':
        return '☑';

      default:
        return '•';

    }

  }

  
protected getSubjectIcon(id: string): string {

  switch (id) {

    case 'calculo':
      return '∑';

    case 'programacion':
      return '⌘';

    case 'algebra':
      return '▦';

    case 'fisica':
      return '◉';

    default:
      return '✦';

  }

}


}
