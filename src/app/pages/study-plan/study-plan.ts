
import { Component, computed, signal } from '@angular/core';

interface StudySubject {
  id: string;
  name: string;
  code: string;
  color: string;
  progress: number;
}

interface StudyTopic {
  id: number;
  subjectId: string;
  subject: string;
  title: string;
  description: string;
  priority: 'Alta' | 'Media' | 'Baja';
  duration: number;
  completed: boolean;
}

interface ScheduleItem {
  id: number;
  day: string;
  time: string;
  subject: string;
  activity: string;
}

@Component({
  selector: 'app-study-plan',
  imports: [],
  templateUrl: './study-plan.html',
  styleUrl: './study-plan.scss'
})
export class StudyPlan {

  // MATERIAS DISPONIBLES
  protected subjects = signal<StudySubject[]>([
    {
      id: 'calculo',
      name: 'Cálculo diferencial',
      code: 'MAT-101',
      color: 'purple',
      progress: 65
    },
    {
      id: 'programacion',
      name: 'Programación',
      code: 'PRO-102',
      color: 'blue',
      progress: 80
    },
    {
      id: 'algebra',
      name: 'Álgebra lineal',
      code: 'MAT-103',
      color: 'orange',
      progress: 45
    },
    {
      id: 'fisica',
      name: 'Física',
      code: 'FIS-104',
      color: 'green',
      progress: 30
    }
  ]);


  // TEMAS DEL PLAN
  protected topics = signal<StudyTopic[]>([
    {
      id: 1,
      subjectId: 'calculo',
      subject: 'Cálculo diferencial',
      title: 'Límites y continuidad',
      description: 'Comprender el concepto de límite y sus propiedades.',
      priority: 'Alta',
      duration: 45,
      completed: false
    },
    {
      id: 2,
      subjectId: 'calculo',
      subject: 'Cálculo diferencial',
      title: 'Reglas de derivación',
      description: 'Aplicar las reglas básicas para derivar funciones.',
      priority: 'Media',
      duration: 40,
      completed: false
    },
    {
      id: 3,
      subjectId: 'programacion',
      subject: 'Programación',
      title: 'Estructuras de control',
      description: 'Utilizar condiciones y ciclos en programas.',
      priority: 'Media',
      duration: 35,
      completed: true
    },
    {
      id: 4,
      subjectId: 'programacion',
      subject: 'Programación',
      title: 'Arreglos y matrices',
      description: 'Manipular colecciones de datos.',
      priority: 'Alta',
      duration: 50,
      completed: false
    },
    {
      id: 5,
      subjectId: 'algebra',
      subject: 'Álgebra lineal',
      title: 'Matrices y operaciones',
      description: 'Realizar operaciones entre matrices.',
      priority: 'Alta',
      duration: 40,
      completed: false
    },
    {
      id: 6,
      subjectId: 'fisica',
      subject: 'Física',
      title: 'Movimiento rectilíneo',
      description: 'Analizar posición, velocidad y aceleración.',
      priority: 'Baja',
      duration: 30,
      completed: false
    }
  ]);


  // DÍAS DISPONIBLES
  protected readonly weekDays = [
    'Lunes',
    'Martes',
    'Miércoles',
    'Jueves',
    'Viernes',
    'Sábado',
    'Domingo'
  ];

  protected readonly timeOptions = [
    '08:00',
    '09:00',
    '10:00',
    '11:00',
    '12:00',
    '13:00',
    '14:00',
    '15:00',
    '16:00',
    '17:00',
    '18:00',
    '19:00',
    '20:00'
  ];


  // PREFERENCIAS DEL ESTUDIANTE
  protected selectedSubjectIds = signal([
    'calculo',
    'programacion',
    'algebra'
  ]);

  protected selectedDays = signal([
    'Lunes',
    'Martes',
    'Miércoles',
    'Jueves',
    'Viernes'
  ]);

  protected selectedTime = signal('16:00');

  protected isEditing = signal(false);

  protected planSaved = signal(false);

  protected feedback = signal('');


  // FILTRO DE TEMAS
  protected selectedFilter = signal('Todos');


  // CALENDARIO INICIAL DE EJEMPLO
  protected schedule = signal<ScheduleItem[]>([
    {
      id: 1,
      day: 'Lunes',
      time: '16:00',
      subject: 'Cálculo diferencial',
      activity: 'Límites y continuidad'
    },
    {
      id: 2,
      day: 'Martes',
      time: '16:00',
      subject: 'Programación',
      activity: 'Arreglos y matrices'
    },
    {
      id: 3,
      day: 'Miércoles',
      time: '16:00',
      subject: 'Álgebra lineal',
      activity: 'Matrices y operaciones'
    },
    {
      id: 4,
      day: 'Jueves',
      time: '16:00',
      subject: 'Cálculo diferencial',
      activity: 'Reglas de derivación'
    },
    {
      id: 5,
      day: 'Viernes',
      time: '16:00',
      subject: 'Programación',
      activity: 'Repaso de estructuras'
    }
  ]);


  // DATOS CALCULADOS
  protected selectedSubjects = computed(() =>
    this.subjects().filter(subject =>
      this.selectedSubjectIds().includes(subject.id)
    )
  );

  protected filteredTopics = computed(() => {

    const selectedIds = this.selectedSubjectIds();

    return this.topics().filter(topic => {

      const matchesSubject = selectedIds.includes(topic.subjectId);

      const matchesFilter =
        this.selectedFilter() === 'Todos' ||
        topic.priority === this.selectedFilter() ||
        (this.selectedFilter() === 'Completados' && topic.completed) ||
        (this.selectedFilter() === 'Pendientes' && !topic.completed);

      return matchesSubject && matchesFilter;

    });

  });

  protected completedTopics = computed(() =>
    this.topics().filter(topic => topic.completed).length
  );

  protected totalTopics = computed(() => this.topics().length);

  protected overallProgress = computed(() => {

    const total = this.totalTopics();

    if (total === 0) {
      return 0;
    }

    return Math.round(
      (this.completedTopics() / total) * 100
    );

  });

  protected totalStudyMinutes = computed(() =>
    this.filteredTopics()
      .filter(topic => !topic.completed)
      .reduce((total, topic) => total + topic.duration, 0)
  );


  // CONSULTAR ACTIVIDADES DE UN DÍA
  protected scheduleForDay(day: string): ScheduleItem[] {

    return this.schedule().filter(item => item.day === day);

  }


  // SELECCIONAR O DESELECCIONAR MATERIA
  protected toggleSubject(id: string): void {

    this.selectedSubjectIds.update(current => {

      if (current.includes(id)) {
        return current.filter(subjectId => subjectId !== id);
      }

      return [...current, id];

    });

    this.planSaved.set(false);

  }


  // SELECCIONAR O DESELECCIONAR DÍA
  protected toggleDay(day: string): void {

    this.selectedDays.update(current => {

      if (current.includes(day)) {
        return current.filter(selectedDay => selectedDay !== day);
      }

      return [...current, day];

    });

    this.planSaved.set(false);

  }


  // CAMBIAR HORARIO
  protected updateTime(event: Event): void {

    const select = event.target as HTMLSelectElement;

    this.selectedTime.set(select.value);

    this.planSaved.set(false);

  }


  // CAMBIAR FILTRO
  protected changeFilter(filter: string): void {

    this.selectedFilter.set(filter);

  }


  // MARCAR TEMA COMO COMPLETADO
  protected toggleTopic(id: number): void {

    this.topics.update(current =>
      current.map(topic =>
        topic.id === id
          ? { ...topic, completed: !topic.completed }
          : topic
      )
    );

    this.planSaved.set(false);

  }


  // ABRIR EDICIÓN
  protected editPlan(): void {

    this.feedback.set('');
    this.isEditing.set(!this.isEditing());

  }


  // GUARDAR PLAN
  protected savePlan(): void {

    const subjects = this.selectedSubjects();
    const days = this.selectedDays();

    if (subjects.length === 0) {

      this.feedback.set('Selecciona al menos una materia.');
      return;

    }

    if (days.length === 0) {

      this.feedback.set('Selecciona al menos un día de estudio.');
      return;

    }

    const pendingTopics = this.topics().filter(topic =>
      this.selectedSubjectIds().includes(topic.subjectId) &&
      !topic.completed
    );

    const newSchedule: ScheduleItem[] = days.map((day, index) => {

      const subject = subjects[index % subjects.length];

      const subjectTopics = pendingTopics.filter(
        topic => topic.subjectId === subject.id
      );

      const topic = subjectTopics[index % Math.max(subjectTopics.length, 1)];

      return {
        id: Date.now() + index,
        day,
        time: this.selectedTime(),
        subject: subject.name,
        activity: topic?.title ?? 'Repaso de contenidos'
      };

    });

    this.schedule.set(newSchedule);

    this.planSaved.set(true);
    this.feedback.set('Tu plan se actualizó correctamente.');

    this.isEditing.set(false);

  }

}
