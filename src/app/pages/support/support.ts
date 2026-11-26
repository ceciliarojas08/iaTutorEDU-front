
import { Component, computed, signal } from '@angular/core';

interface FAQ {
  id: string;
  category: string;
  question: string;
  answer: string;
}

@Component({
  selector: 'app-support',
  imports: [],
  templateUrl: './support.html',
  styleUrl: './support.scss'
})
export class Support {

  protected searchTerm = signal('');
  protected selectedCategory = signal('Todas');
  protected expandedFaqId = signal<string | null>(null);
  protected confirmationMessage = signal('');

  protected readonly categories = [
    'Todas',
    'Cuenta',
    'Tutor IA',
    'Estudio',
    'Tutorías',
    'Pagos'
  ];

  protected readonly faqs: FAQ[] = [
    {
      id: 'account',
      category: 'Cuenta',
      question: '¿Cómo puedo administrar mi cuenta?',
      answer: 'Desde tu espacio de estudiante puedes consultar las diferentes secciones de la plataforma. Las opciones de edición del perfil y administración de cuenta se habilitarán conforme se integre el servicio correspondiente.'
    },
    {
      id: 'chat',
      category: 'Tutor IA',
      question: '¿Cómo puedo iniciar una conversación con el Tutor IA?',
      answer: 'Entra a la sección Tutor IA, escribe tu pregunta en el cuadro de conversación y utiliza el botón de envío. En el prototipo actual puedes probar la interfaz y consultar el historial local. Las respuestas automáticas del tutor se habilitarán al integrar el servicio de inteligencia artificial.'
    },
    {
      id: 'history',
      category: 'Tutor IA',
      question: '¿Dónde puedo consultar mis conversaciones anteriores?',
      answer: 'Entra a la sección Historial de chats desde el menú lateral. Desde ahí puedes buscar, abrir y eliminar las conversaciones guardadas en este navegador.'
    },
    {
      id: 'study',
      category: 'Estudio',
      question: '¿Cómo puedo modificar mi plan de estudio?',
      answer: 'Accede a Mi plan de estudio para consultar tus temas, ajustar la organización y marcar actividades como completadas. En el prototipo, estos cambios son demostrativos y se administran localmente.'
    },
    {
      id: 'exercises',
      category: 'Estudio',
      question: '¿Cómo puedo practicar con ejercicios?',
      answer: 'Entra a la sección Ejercicios, selecciona una asignatura, un tema y el nivel de dificultad. Después podrás trabajar con los ejercicios que presenta el prototipo.'
    },
    {
      id: 'booking',
      category: 'Tutorías',
      question: '¿Cómo puedo reservar una tutoría?',
      answer: 'Accede a Reservar tutoría, consulta los tutores disponibles, selecciona uno y elige una fecha y horario. En esta versión la reserva es demostrativa y no se envía a un sistema externo.'
    },
    {
      id: 'cancel',
      category: 'Tutorías',
      question: '¿Puedo cancelar una tutoría?',
      answer: 'La interfaz del prototipo permite cancelar una reserva desde la sección de tutorías. La gestión definitiva de las reservaciones se realizará cuando se conecte el servicio correspondiente.'
    },
    {
      id: 'membership',
      category: 'Pagos',
      question: '¿Cómo puedo cambiar mi membresía?',
      answer: 'Entra a Membresía y pagos y selecciona el plan que deseas consultar. Por ahora, la selección es únicamente demostrativa: no activa una suscripción ni genera cobros.'
    },
    {
      id: 'payment',
      category: 'Pagos',
      question: '¿Cómo puedo registrar un método de pago?',
      answer: 'La administración de métodos de pago todavía no está habilitada. Se incorporará cuando se integre un servicio de pagos seguro.'
    }
  ];

  protected filteredFaqs = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const category = this.selectedCategory();

    return this.faqs.filter(faq => {
      const matchesCategory =
        category === 'Todas' || faq.category === category;

      const matchesSearch =
        !term ||
        faq.question.toLowerCase().includes(term) ||
        faq.answer.toLowerCase().includes(term) ||
        faq.category.toLowerCase().includes(term);

      return matchesCategory && matchesSearch;
    });
  });

  protected updateSearch(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchTerm.set(input.value);
  }

  protected selectCategory(category: string): void {
    this.selectedCategory.set(category);
  }

  protected toggleFaq(id: string): void {
    this.expandedFaqId.update(current => current === id ? null : id);
  }

  protected sendMessage(event: Event): void {
    event.preventDefault();

    const form = event.target as HTMLFormElement;

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    this.confirmationMessage.set(
      'Tu mensaje se preparó correctamente en esta demostración. El envío al equipo de soporte estará disponible cuando se integre el servicio correspondiente.'
    );

    form.reset();
  }

  protected clearConfirmation(): void {
    this.confirmationMessage.set('');
  }

  protected clearSearch(): void {
    this.searchTerm.set('');
    this.selectedCategory.set('Todas');
  }
}
