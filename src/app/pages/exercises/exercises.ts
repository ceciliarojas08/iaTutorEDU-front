
import { Component, computed, signal } from '@angular/core';

type Difficulty = 'Básica' | 'Intermedia' | 'Avanzada';

interface Exercise {
  id: number;
  title: string;
  instruction: string;
  difficulty: Difficulty;
  answer: string;
  submitted: boolean;
}

@Component({
  selector: 'app-exercises',
  imports: [],
  templateUrl: './exercises.html',
  styleUrl: './exercises.scss'
})
export class Exercises {

  // CONFIGURACIÓN DE LA PRÁCTICA

  protected readonly subjects = [
    'Cálculo diferencial',
    'Programación',
    'Álgebra lineal',
    'Física'
  ];

  protected selectedSubject = signal('Cálculo diferencial');

  protected topic = signal('Límites y continuidad');

  protected difficulty = signal<Difficulty>('Intermedia');

  protected quantity = signal(5);


  // EJERCICIOS

  protected exercises = signal<Exercise[]>([]);

  protected generated = signal(false);

  protected feedback = signal('');


  // ESTADÍSTICAS

  protected answeredCount = computed(() =>
    this.exercises().filter(exercise => exercise.submitted).length
  );

  protected totalCount = computed(() =>
    this.exercises().length
  );

  protected completionPercentage = computed(() => {

    const total = this.totalCount();

    if (total === 0) {
      return 0;
    }

    return Math.round((this.answeredCount() / total) * 100);

  });


  // PLANTILLAS DE DEMOSTRACIÓN

  private readonly exerciseTemplates = [

    (subject: string, topic: string) =>
      `Explica con tus propias palabras qué significa ${topic} dentro de ${subject}. Identifica sus características principales.`,

    (subject: string, topic: string) =>
      `Describe un ejemplo práctico en el que se utilice ${topic}. Explica paso a paso cómo abordarías el problema.`,

    (subject: string, topic: string) =>
      `¿Cuáles son los conceptos fundamentales que necesitas conocer antes de trabajar con ${topic}? Explica su relación.`,

    (subject: string, topic: string) =>
      `Identifica un error frecuente al estudiar ${topic} y explica qué procedimiento seguirías para evitarlo.`,

    (subject: string, topic: string) =>
      `Plantea una situación relacionada con ${topic} y describe cómo aplicarías los conocimientos de ${subject} para resolverla.`,

    (subject: string, topic: string) =>
      `Compara dos métodos o procedimientos que pueden utilizarse para trabajar con ${topic}. Explica sus diferencias.`,

    (subject: string, topic: string) =>
      `¿Qué propiedades o reglas son importantes al resolver problemas de ${topic}? Explica cuándo se utilizan.`,

    (subject: string, topic: string) =>
      `Analiza un problema relacionado con ${topic}. Describe qué información necesitas y cuál sería tu procedimiento.`,

    (subject: string, topic: string) =>
      `Explica cómo comprobarías que un resultado obtenido al trabajar con ${topic} es correcto.`,

    (subject: string, topic: string) =>
      `Relaciona ${topic} con otro tema de ${subject} y explica por qué es importante comprender ambos.`
  ];


  // ACTUALIZAR MATERIA

protected updateSubject(event: Event): void {

  const select = event.target as HTMLSelectElement;
  const subject = select.value;

  this.selectedSubject.set(subject);

  const defaultTopics: Record<string, string> = {
    'Cálculo diferencial': 'Límites y continuidad',
    'Programación': 'Estructuras de control',
    'Álgebra lineal': 'Matrices y operaciones',
    'Física': 'Movimiento rectilíneo'
  };

  this.topic.set(defaultTopics[subject] ?? '');

}


  // ACTUALIZAR TEMA

  protected updateTopic(event: Event): void {

    const input = event.target as HTMLInputElement;

    this.topic.set(input.value);

  }


  // ACTUALIZAR DIFICULTAD

  protected setDifficulty(value: Difficulty): void {

    this.difficulty.set(value);

  }


  // ACTUALIZAR CANTIDAD

  protected updateQuantity(event: Event): void {

    const input = event.target as HTMLInputElement;

    const value = Number(input.value);

    this.quantity.set(
      Math.min(10, Math.max(3, value))
    );

  }


  // GENERAR EJERCICIOS DE DEMOSTRACIÓN

  protected generateExercises(): void {

    const topic = this.topic().trim();

    if (!topic) {

      this.feedback.set('Escribe un tema para generar la práctica.');

      return;

    }

    const subject = this.selectedSubject();

    const difficulty = this.difficulty();

    const quantity = this.quantity();

    const generatedExercises: Exercise[] = Array.from(
      { length: quantity },
      (_, index) => ({

        id: Date.now() + index,

        title: `Ejercicio ${index + 1}`,

        instruction: this.exerciseTemplates[index](
          subject,
          topic
        ),

        difficulty,

        answer: '',

        submitted: false

      })
    );

    this.exercises.set(generatedExercises);

    this.generated.set(true);

    this.feedback.set('');

  }


  // ACTUALIZAR RESPUESTA

  protected updateAnswer(id: number, event: Event): void {

    const textarea = event.target as HTMLTextAreaElement;

    this.exercises.update(current =>
      current.map(exercise =>
        exercise.id === id
          ? {
              ...exercise,
              answer: textarea.value,
              submitted: false
            }
          : exercise
      )
    );

  }


  // REGISTRAR RESPUESTA

  protected submitAnswer(id: number): void {

    const exercise = this.exercises().find(
      item => item.id === id
    );

    if (!exercise || !exercise.answer.trim()) {
      return;
    }

    this.exercises.update(current =>
      current.map(item =>
        item.id === id
          ? { ...item, submitted: true }
          : item
      )
    );

  }


  // REINICIAR PRÁCTICA

  protected resetExercises(): void {

    this.exercises.set([]);

    this.generated.set(false);

    this.feedback.set('');

    this.quantity.set(5);

  }

}
