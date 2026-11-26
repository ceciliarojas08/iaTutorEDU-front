
import { Component, computed, signal } from '@angular/core';

type Difficulty = 'Básica' | 'Intermedia' | 'Avanzada';

type EvaluationView = 'catalog' | 'quiz' | 'results';

interface Question {
  id: number;
  prompt: string;
  options: string[];
  correctOption: number;
  explanation: string;
}

interface Evaluation {
  id: string;
  title: string;
  subject: string;
  description: string;
  difficulty: Difficulty;
  duration: number;
  questions: Question[];
}

@Component({
  selector: 'app-evaluations',
  imports: [],
  templateUrl: './evaluations.html',
  styleUrl: './evaluations.scss'
})
export class Evaluations {

  // EVALUACIONES DE DEMOSTRACIÓN

  protected readonly evaluations: Evaluation[] = [

    {
      id: 'calculo',
      title: 'Fundamentos de cálculo',
      subject: 'Cálculo diferencial',
      description: 'Evalúa tus conocimientos sobre límites y derivadas.',
      difficulty: 'Intermedia',
      duration: 10,
      questions: [
        {
          id: 1,
          prompt: '¿Qué representa el límite de una función cuando x se aproxima a un valor?',
          options: [
            'El valor máximo de la función.',
            'El valor al que se aproxima la función.',
            'El dominio de la función.',
            'El punto donde la función deja de existir.'
          ],
          correctOption: 1,
          explanation: 'El límite describe el valor al que se aproxima una función cuando la variable independiente se acerca a determinado punto.'
        },
        {
          id: 2,
          prompt: '¿Cuál es la derivada de f(x) = x²?',
          options: [
            'x',
            'x²',
            '2x',
            '2'
          ],
          correctOption: 2,
          explanation: 'Aplicando la regla de la potencia, la derivada de x elevado a n es n multiplicado por x elevado a n menos uno. Por lo tanto, la derivada de x² es 2x.'
        },
        {
          id: 3,
          prompt: '¿Cuándo se considera continua una función en un punto?',
          options: [
            'Cuando su límite coincide con el valor de la función en ese punto.',
            'Cuando su derivada siempre es cero.',
            'Cuando no tiene dominio.',
            'Cuando sus valores son siempre positivos.'
          ],
          correctOption: 0,
          explanation: 'Para que una función sea continua en un punto, debe existir su límite, estar definida en ese punto y ambos valores deben coincidir.'
        },
        {
          id: 4,
          prompt: '¿Cuál es la derivada de una función constante?',
          options: [
            'La misma constante.',
            'Uno.',
            'La variable independiente.',
            'Cero.'
          ],
          correctOption: 3,
          explanation: 'La derivada de una constante es cero porque su valor no cambia respecto a la variable independiente.'
        }
      ]
    },

    {
      id: 'programacion',
      title: 'Fundamentos de programación',
      subject: 'Programación',
      description: 'Comprueba tus conocimientos de estructuras y arreglos.',
      difficulty: 'Básica',
      duration: 8,
      questions: [
        {
          id: 1,
          prompt: '¿Para qué se utiliza una estructura condicional?',
          options: [
            'Para almacenar imágenes.',
            'Para ejecutar instrucciones dependiendo de una condición.',
            'Para finalizar siempre un programa.',
            'Para declarar exclusivamente variables.'
          ],
          correctOption: 1,
          explanation: 'Las estructuras condicionales permiten elegir qué instrucciones ejecutar de acuerdo con el resultado de una condición.'
        },
        {
          id: 2,
          prompt: '¿Qué estructura permite repetir un bloque de instrucciones?',
          options: [
            'if',
            'switch',
            'for',
            'return'
          ],
          correctOption: 2,
          explanation: 'La estructura for permite repetir un bloque de código mientras se cumple la condición establecida en su ciclo.'
        },
        {
          id: 3,
          prompt: '¿Cuál es el índice del primer elemento de un arreglo en Java y C++?',
          options: [
            '0',
            '1',
            '-1',
            '2'
          ],
          correctOption: 0,
          explanation: 'En Java y C++, los arreglos comienzan en el índice cero.'
        },
        {
          id: 4,
          prompt: '¿Qué representa una variable dentro de un programa?',
          options: [
            'Una instrucción que siempre termina el programa.',
            'Un tipo de comentario.',
            'Una función obligatoria.',
            'Un espacio identificado para almacenar un valor.'
          ],
          correctOption: 3,
          explanation: 'Una variable es un espacio identificado en memoria que permite almacenar y consultar datos durante la ejecución.'
        }
      ]
    },

    {
      id: 'algebra',
      title: 'Introducción al álgebra lineal',
      subject: 'Álgebra lineal',
      description: 'Evalúa matrices, vectores y operaciones básicas.',
      difficulty: 'Intermedia',
      duration: 10,
      questions: [
        {
          id: 1,
          prompt: '¿Qué es una matriz identidad?',
          options: [
            'Una matriz cuyos elementos son todos cero.',
            'Una matriz cuadrada con unos en la diagonal principal y ceros en las demás posiciones.',
            'Una matriz que solamente contiene números negativos.',
            'Una matriz que no tiene filas.'
          ],
          correctOption: 1,
          explanation: 'La matriz identidad es cuadrada, tiene unos en su diagonal principal y ceros en las demás posiciones.'
        },
        {
          id: 2,
          prompt: '¿Qué dimensiones tiene una matriz con 3 filas y 2 columnas?',
          options: [
            '2 × 3',
            '3 × 3',
            '3 × 2',
            '2 × 2'
          ],
          correctOption: 2,
          explanation: 'Las dimensiones de una matriz se expresan como filas por columnas. En este caso corresponden a 3 × 2.'
        },
        {
          id: 3,
          prompt: '¿Cuándo es posible sumar dos matrices?',
          options: [
            'Cuando tienen las mismas dimensiones.',
            'Cuando una tiene más filas.',
            'Cuando ambas son cuadradas, sin importar su orden.',
            'Siempre es posible.'
          ],
          correctOption: 0,
          explanation: 'Para sumar matrices deben tener las mismas dimensiones y se suman sus elementos correspondientes.'
        },
        {
          id: 4,
          prompt: '¿Cuál es el determinante de la matriz [[1, 2], [3, 4]]?',
          options: [
            '10',
            '2',
            '5',
            '-2'
          ],
          correctOption: 3,
          explanation: 'Para una matriz de 2 por 2, el determinante es ad menos bc. En este caso: (1)(4) menos (2)(3) = -2.'
        }
      ]
    }

  ];


  // ESTADO DE LA EVALUACIÓN

  protected view = signal<EvaluationView>('catalog');

  protected selectedEvaluationId = signal<string | null>(null);

  protected currentQuestionIndex = signal(0);

  protected answers = signal<Record<number, number>>({});

  protected feedback = signal('');


  // EVALUACIÓN ACTUAL

  protected currentEvaluation = computed(() =>
    this.evaluations.find(
      evaluation => evaluation.id === this.selectedEvaluationId()
    ) ?? null
  );

  protected currentQuestion = computed(() => {

    const evaluation = this.currentEvaluation();

    if (!evaluation) {
      return null;
    }

    return evaluation.questions[this.currentQuestionIndex()] ?? null;

  });


  // ESTADÍSTICAS

  protected answeredCount = computed(() =>
    Object.keys(this.answers()).length
  );

  protected totalQuestions = computed(() =>
    this.currentEvaluation()?.questions.length ?? 0
  );

  protected correctCount = computed(() => {

    const evaluation = this.currentEvaluation();

    if (!evaluation) {
      return 0;
    }

    return evaluation.questions.filter(question =>
      this.answers()[question.id] === question.correctOption
    ).length;

  });

  protected score = computed(() => {

    const total = this.totalQuestions();

    if (total === 0) {
      return 0;
    }

    return Math.round(
      (this.correctCount() / total) * 100
    );

  });

  protected questionProgress = computed(() => {

    const total = this.totalQuestions();

    if (total === 0) {
      return 0;
    }

    return Math.round(
      ((this.currentQuestionIndex() + 1) / total) * 100
    );

  });

  protected readonly letters = ['A', 'B', 'C', 'D'];


  // OBTENER ICONO DE CADA EVALUACIÓN

  protected getEvaluationIcon(id: string): string {

    switch (id) {

      case 'calculo':
        return '∑';

      case 'programacion':
        return '⌘';

      case 'algebra':
        return '▦';

      default:
        return '✦';

    }

  }


  // OBTENER TEXTO DE LA RESPUESTA SELECCIONADA

  protected getAnswerText(question: Question): string {

    const selected = this.answers()[question.id];

    if (selected === undefined) {
      return 'Sin respuesta';
    }

    return question.options[selected] ?? 'Respuesta no disponible';

  }


  // OBTENER TEXTO DE LA RESPUESTA CORRECTA

  protected getCorrectAnswerText(question: Question): string {

    return question.options[question.correctOption] ?? 'Respuesta no disponible';

  }


  // INICIAR EVALUACIÓN

  protected startEvaluation(id: string): void {

    this.selectedEvaluationId.set(id);

    this.currentQuestionIndex.set(0);

    this.answers.set({});

    this.feedback.set('');

    this.view.set('quiz');

  }


  // SELECCIONAR RESPUESTA

  protected selectAnswer(questionId: number, optionIndex: number): void {

    this.answers.update(current => ({
      ...current,
      [questionId]: optionIndex
    }));

    this.feedback.set('');

  }


  // CONSULTAR RESPUESTA SELECCIONADA

  protected isSelected(questionId: number, optionIndex: number): boolean {

    return this.answers()[questionId] === optionIndex;

  }


  // NAVEGACIÓN ENTRE PREGUNTAS

  protected previousQuestion(): void {

    if (this.currentQuestionIndex() > 0) {

      this.currentQuestionIndex.update(index => index - 1);

      this.feedback.set('');

    }

  }

  protected nextQuestion(): void {

    if (this.currentQuestionIndex() < this.totalQuestions() - 1) {

      this.currentQuestionIndex.update(index => index + 1);

      this.feedback.set('');

    }

  }


  // ENTREGAR EVALUACIÓN

  protected submitEvaluation(): void {

    const unanswered = this.totalQuestions() - this.answeredCount();

    if (unanswered > 0) {

      this.feedback.set(
        `Todavía tienes ${unanswered} pregunta(s) sin responder.`
      );

      return;

    }

    this.feedback.set('');

    this.view.set('results');

  }


  // REGRESAR AL CATÁLOGO

  protected returnToCatalog(): void {

    this.view.set('catalog');

    this.selectedEvaluationId.set(null);

    this.currentQuestionIndex.set(0);

    this.answers.set({});

    this.feedback.set('');

  }


  // REPETIR EVALUACIÓN

  protected retryEvaluation(): void {

    const id = this.selectedEvaluationId();

    if (id) {
      this.startEvaluation(id);
    }

  }

}
