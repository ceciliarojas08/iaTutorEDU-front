import { VideoCall } from '../../shared/components/video-call/video-call';
import { AuthService } from '../../core/services/auth.service';

import { Component, computed, signal, inject, effect } from '@angular/core';

type TutorCategory =
  | 'Matemáticas'
  | 'Programación'
  | 'Física';

interface Tutor {
  id: string;
  name: string;
  initials: string;
  specialty: string;
  category: TutorCategory;
  experience: number;
  rating: number;
  description: string;
  availableTimes: string[];
}

interface Booking {
  id: number;
  tutorId: string;
  tutorName: string;
  subject: string;
  date: string;
  time: string;
  status: 'Confirmada';
}

@Component({
  selector: 'app-tutor-booking',
  imports: [VideoCall],
  templateUrl: './tutor-booking.html',
  styleUrl: './tutor-booking.scss'
})
export class TutorBooking {
  protected callBooking = signal<Booking | null>(null);

  // TUTORES DE DEMOSTRACIÓN

  protected readonly tutors: Tutor[] = [

    {
      id: 'tutor-math-01',
      name: 'Ana López',
      initials: 'AL',
      specialty: 'Cálculo y matemáticas',
      category: 'Matemáticas',
      experience: 5,
      rating: 4.9,
      description: 'Asesoría en cálculo diferencial, integral y álgebra lineal.',
      availableTimes: [
        '09:00',
        '10:00',
        '11:00',
        '12:00',
        '16:00',
        '17:00'
      ]
    },

    {
      id: 'tutor-math-02',
      name: 'Carlos Méndez',
      initials: 'CM',
      specialty: 'Álgebra y cálculo',
      category: 'Matemáticas',
      experience: 4,
      rating: 4.8,
      description: 'Apoyo en resolución de problemas y fundamentos matemáticos.',
      availableTimes: [
        '10:00',
        '11:00',
        '13:00',
        '15:00',
        '17:00',
        '18:00'
      ]
    },

    {
      id: 'tutor-code-01',
      name: 'Mariana Torres',
      initials: 'MT',
      specialty: 'Desarrollo de software',
      category: 'Programación',
      experience: 6,
      rating: 4.9,
      description: 'Asesoría en programación, algoritmos y estructuras de datos.',
      availableTimes: [
        '09:00',
        '11:00',
        '12:00',
        '14:00',
        '16:00',
        '18:00'
      ]
    },

    {
      id: 'tutor-physics-01',
      name: 'David Ramírez',
      initials: 'DR',
      specialty: 'Física general',
      category: 'Física',
      experience: 5,
      rating: 4.7,
      description: 'Apoyo en mecánica, movimiento y resolución de ejercicios.',
      availableTimes: [
        '08:00',
        '10:00',
        '12:00',
        '15:00',
        '16:00',
        '19:00'
      ]
    }

  ];


  // CATEGORÍAS DEL FILTRO

  protected readonly categories = [
    'Todas',
    'Matemáticas',
    'Programación',
    'Física'
  ];


  // OBTENER FECHA LOCAL SIN PROBLEMAS DE ZONA HORARIA

  private getLocalDate(): string {

    const now = new Date();

    const year = now.getFullYear();

    const month = String(now.getMonth() + 1).padStart(2, '0');

    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;

  }


  protected readonly today = this.getLocalDate();


  // ESTADO DEL FORMULARIO

  protected selectedCategory = signal('Todas');

  protected selectedTutorId = signal<string | null>(null);

  protected selectedDate = signal(this.today);

  protected selectedTime = signal('');

  protected feedback = signal('');

  protected bookingSuccess = signal(false);


  // RESERVAS TEMPORALES

  private readonly bookingKey=inject(AuthService).scoped('bookings-demo');
  private readBookings():Booking[]{try{return JSON.parse(localStorage.getItem(this.bookingKey)||'[]') as Booking[];}catch{return [];}}
  protected bookings = signal<Booking[]>(this.readBookings());
  constructor(){effect(()=>{try{localStorage.setItem(this.bookingKey,JSON.stringify(this.bookings()));}catch{}});}


  // TUTORES FILTRADOS

  protected filteredTutors = computed(() => {

    const category = this.selectedCategory();

    if (category === 'Todas') {
      return this.tutors;
    }

    return this.tutors.filter(
      tutor => tutor.category === category
    );

  });


  // TUTOR SELECCIONADO

  protected selectedTutor = computed(() =>
    this.tutors.find(
      tutor => tutor.id === this.selectedTutorId()
    ) ?? null
  );


  // HORARIOS DISPONIBLES PARA EL TUTOR SELECCIONADO

  protected availableTimes = computed(() => {

  const tutor = this.selectedTutor();
  const date = this.selectedDate();

  if (!tutor) {
    return [];
  }

  const bookedTimes = this.bookings()
    .filter(booking =>
      booking.tutorId === tutor.id &&
      booking.date === date
    )
    .map(booking => booking.time);

  return tutor.availableTimes.filter(
    time => !bookedTimes.includes(time)
  );

});


  // RESUMEN DE RESERVAS

  protected bookingCount = computed(() =>
    this.bookings().length
  );


  // CAMBIAR FILTRO

  protected setCategory(category: string): void {

    this.selectedCategory.set(category);

    this.feedback.set('');

    this.bookingSuccess.set(false);

    // Quitar la selección si el tutor ya no pertenece al filtro.
    const currentTutor = this.selectedTutor();

    if (
      currentTutor &&
      category !== 'Todas' &&
      currentTutor.category !== category
    ) {
      this.selectedTutorId.set(null);
      this.selectedTime.set('');
    }

  }


  // SELECCIONAR TUTOR

  protected selectTutor(id: string): void {

    this.selectedTutorId.set(id);

    this.selectedTime.set('');

    this.feedback.set('');

    this.bookingSuccess.set(false);

  }


  // ACTUALIZAR FECHA

  protected updateDate(event: Event): void {

    const input = event.target as HTMLInputElement;

    this.selectedDate.set(input.value);

    this.selectedTime.set('');

    this.feedback.set('');

    this.bookingSuccess.set(false);

  }


  // SELECCIONAR HORARIO

  protected selectTime(time: string): void {

    this.selectedTime.set(time);

    this.feedback.set('');

    this.bookingSuccess.set(false);

  }


  // FORMATEAR FECHA PARA MOSTRARLA

  protected formatDate(date: string): string {

    if (!date) {
      return '';
    }

    return new Date(`${date}T12:00:00`).toLocaleDateString(
      'es-MX',
      {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }
    );

  }


  // CONFIRMAR RESERVA DE DEMOSTRACIÓN

  protected confirmBooking(): void {

    const tutor = this.selectedTutor();

    const date = this.selectedDate();

    const time = this.selectedTime();

    if (!tutor) {

      this.feedback.set(
        'Primero selecciona un tutor.'
      );

      return;

    }

    if (!date || date < this.today) {

      this.feedback.set(
        'Selecciona una fecha válida.'
      );

      return;

    }

    if (!time) {

      this.feedback.set(
        'Selecciona un horario disponible.'
      );

      return;

    }


    // Evitar duplicados del mismo tutor en la misma fecha y hora.

    const alreadyBooked = this.bookings().some(booking =>
      booking.tutorId === tutor.id &&
      booking.date === date &&
      booking.time === time
    );

    if (alreadyBooked) {

      this.feedback.set(
        'Ya tienes una reserva con ese tutor en ese horario.'
      );

      return;

    }


    const newBooking: Booking = {

      id: Date.now(),

      tutorId: tutor.id,

      tutorName: tutor.name,

      subject: tutor.specialty,

      date,

      time,

      status: 'Confirmada'

    };


    this.bookings.update(current => [
      newBooking,
      ...current
    ]);

    this.bookingSuccess.set(true);

    this.feedback.set(
      'Tu solicitud de reserva se registró en esta versión de demostración.'
    );

    this.selectedTutorId.set(null);

    this.selectedTime.set('');

  }


  // CANCELAR RESERVA LOCAL

  protected cancelBooking(id: number): void {

    this.bookings.update(current =>
      current.filter(booking => booking.id !== id)
    );

    this.feedback.set('');

  }

}
