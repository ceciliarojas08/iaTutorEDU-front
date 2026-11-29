import { VideoCall } from '../../shared/components/video-call/video-call';
import { AuthService } from '../../core/services/auth.service';
import { TutorIaService } from '../../core/services/tutor-ia.service';
import { HttpErrorResponse } from '@angular/common/http';

import { MarkdownPipe } from '../../shared/pipes/markdown.pipe';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  escalate?: boolean;
}

interface ChatConversation {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
  // Identificador de la conversación en el agente de IA.
  agentId?: string;
}

@Component({
  selector: 'app-tutor-chat',
  imports: [RouterLink, VideoCall, MarkdownPipe],
  templateUrl: './tutor-chat.html',
  styleUrl: './tutor-chat.scss'
})
export class TutorChat {
  protected callOpen=signal(false);
  protected openCall(){this.callOpen.set(true);}
  protected closeCall(){this.callOpen.set(false);}


  // CLAVES DE ALMACENAMIENTO

  private readonly auth = inject(AuthService);
  private readonly tutorIa = inject(TutorIaService);
  private readonly storageKey = this.auth.scoped('iatutoredu_chat_history_v1');

  private readonly selectedConversationKey =
    this.auth.scoped('iatutoredu_selected_chat_id_v1');


  // ESTADO DEL CHAT

  protected draft = signal('');

  protected searchTerm = signal('');

  // Recuperar la conversación seleccionada desde el historial.
  protected currentConversationId = signal<string | null>(
    this.consumeSelectedConversationId()
  );

  protected conversations = signal<ChatConversation[]>(
    this.loadConversations()
  );


  // CONVERSACIÓN ACTUAL

  protected currentConversation = computed(() =>
    this.conversations().find(
      conversation => conversation.id === this.currentConversationId()
    ) ?? null
  );

  protected messages = computed(
    () => this.currentConversation()?.messages ?? []
  );


  // FILTRAR CONVERSACIONES

  protected filteredConversations = computed(() => {

    const query = this.searchTerm().trim().toLocaleLowerCase();

    if (!query) {
      return this.conversations();
    }

    return this.conversations().filter(conversation => {

      const matchesTitle = conversation.title
        .toLocaleLowerCase()
        .includes(query);

      const matchesMessage = conversation.messages.some(message =>
        message.content.toLocaleLowerCase().includes(query)
      );

      return matchesTitle || matchesMessage;

    });

  });


  // OTROS ESTADOS

  protected sending = signal(false);

  protected errorNotice = signal('');

  protected selectedFileName = signal('');


  // SUGERENCIAS DEL TUTOR IA

  protected readonly suggestions = [
    {
      icon: '∑',
      title: 'Explicar un tema',
      description: 'Quiero comprender un concepto.'
    },
    {
      icon: '✎',
      title: 'Generar ejercicios',
      description: 'Necesito practicar un tema.'
    },
    {
      icon: '☑',
      title: 'Crear un quiz',
      description: 'Quiero evaluar mis conocimientos.'
    },
    {
      icon: '♙',
      title: 'Hablar con un tutor',
      description: 'Necesito ayuda personalizada.'
    }
  ];


  // RECUPERAR CONVERSACIÓN SELECCIONADA

  private consumeSelectedConversationId(): string | null {

    try {

      if (typeof sessionStorage === 'undefined') {
        return null;
      }

      const id = sessionStorage.getItem(
        this.selectedConversationKey
      );

      // Eliminar la selección después de recuperarla.
      sessionStorage.removeItem(
        this.selectedConversationKey
      );

      return id;

    } catch {

      return null;

    }

  }


  // CARGAR HISTORIAL DEL NAVEGADOR

  private loadConversations(): ChatConversation[] {

    try {

      if (typeof localStorage === 'undefined') {
        return [];
      }

      const saved = localStorage.getItem(this.storageKey);

      if (!saved) {
        return [];
      }

      const parsed: unknown = JSON.parse(saved);

      return Array.isArray(parsed)
        ? parsed as ChatConversation[]
        : [];

    } catch {

      return [];

    }

  }


  // GUARDAR HISTORIAL DEL NAVEGADOR

  private saveConversations(): void {

    try {

      localStorage.setItem(
        this.storageKey,
        JSON.stringify(this.conversations())
      );

    } catch {

      console.warn(
        'No fue posible guardar el historial local.'
      );

    }

  }


  // GENERAR IDENTIFICADORES

  private createId(): string {

    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  }


  // GENERAR TÍTULO A PARTIR DEL PRIMER MENSAJE

  private generateTitle(content: string): string {

    const title = content.trim();

    return title.length > 35
      ? title.slice(0, 35) + '...'
      : title;

  }


  // FORMATEAR FECHA

  protected formatDate(timestamp: number): string {

    const date = new Date(timestamp);

    const today = new Date();

    const sameDay =
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear();

    if (sameDay) {

      return date.toLocaleTimeString('es-MX', {
        hour: '2-digit',
        minute: '2-digit'
      });

    }

    return date.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: 'short'
    });

  }


  // ACTUALIZAR BÚSQUEDA

  protected updateSearch(event: Event): void {

    const input = event.target as HTMLInputElement;

    this.searchTerm.set(input.value);

  }


  // CREAR NUEVA CONVERSACIÓN

  protected startNewChat(): void {

    const current = this.currentConversation();

    // Evitar crear varias conversaciones vacías.
    if (current && current.messages.length === 0) {

      this.draft.set('');

      this.errorNotice.set('');

      this.selectedFileName.set('');

      return;

    }

    const newConversation: ChatConversation = {

      id: this.createId(),

      title: 'Nueva conversación',

      updatedAt: Date.now(),

      messages: []

    };

    this.conversations.update(current => [
      newConversation,
      ...current
    ]);

    this.currentConversationId.set(newConversation.id);

    this.draft.set('');

    this.errorNotice.set('');

    this.selectedFileName.set('');

    this.saveConversations();

  }


  // SELECCIONAR CONVERSACIÓN

  protected selectConversation(id: string): void {

    this.currentConversationId.set(id);

    this.errorNotice.set('');

    this.draft.set('');

    this.selectedFileName.set('');

  }


  // ELIMINAR CONVERSACIÓN

  protected deleteConversation(id: string): void {

    const updated = this.conversations().filter(
      conversation => conversation.id !== id
    );

    this.conversations.set(updated);

    if (this.currentConversationId() === id) {

      const nextConversation = updated[0] ?? null;

      this.currentConversationId.set(
        nextConversation?.id ?? null
      );

      this.errorNotice.set('');

    }

    this.saveConversations();

  }


  // SELECCIONAR SUGERENCIA

  protected useSuggestion(title: string): void {

    const prompts: Record<string, string> = {

      'Explicar un tema':
        'Quiero que me expliques un tema paso a paso.',

      'Generar ejercicios':
        'Quiero que generes ejercicios para practicar.',

      'Crear un quiz':
        'Quiero realizar un cuestionario sobre un tema.',

      'Hablar con un tutor':
        'Quiero solicitar ayuda de un tutor humano.'

    };

    this.draft.set(prompts[title] ?? title);

  }


  // ACTUALIZAR MENSAJE

  protected updateDraft(event: Event): void {

    const target = event.target as HTMLTextAreaElement;

    this.draft.set(target.value);

  }


  // ENVIAR MENSAJE

  protected sendMessage(event: Event): void {

    event.preventDefault();

    const content = this.draft().trim();

    if (!content || this.sending()) {
      return;
    }

    const now = Date.now();

    const message: ChatMessage = {

      id: this.createId(),

      role: 'user',

      content,

      createdAt: now

    };

    let conversation = this.currentConversation();

    // Crear conversación automáticamente si no existe.
    if (!conversation) {

      conversation = {

        id: this.createId(),

        title: 'Nueva conversación',

        updatedAt: now,

        messages: []

      };

      this.currentConversationId.set(conversation.id);

    }


    // ASIGNAR TÍTULO UTILIZANDO EL PRIMER MENSAJE

    const title = conversation.messages.length === 0
      ? this.generateTitle(content)
      : conversation.title;


    const updatedConversation: ChatConversation = {

      ...conversation,

      title,

      updatedAt: now,

      messages: [
        ...conversation.messages,
        message
      ]

    };


    // COLOCAR LA CONVERSACIÓN MÁS RECIENTE AL PRINCIPIO

    this.conversations.update(current => [

      updatedConversation,

      ...current.filter(
        item => item.id !== updatedConversation.id
      )

    ]);


    this.draft.set('');

    this.selectedFileName.set('');

    this.saveConversations();

    this.askTutor(updatedConversation, content);

  }


  // PEDIR RESPUESTA AL AGENTE DE IA

  private askTutor(conversation: ChatConversation, question: string): void {

    this.sending.set(true);

    this.errorNotice.set('');

    this.tutorIa.sendMessage(question, conversation.agentId ?? null).subscribe({

      next: response => {

        const reply: ChatMessage = {
          id: this.createId(),
          role: 'assistant',
          content: response.respuesta,
          createdAt: Date.now(),
          escalate: response.escalar_a_humano
        };

        // Se actualiza por id: el alumno pudo cambiar de chat mientras esperaba.
        this.conversations.update(current =>
          current.map(item =>
            item.id === conversation.id
              ? {
                  ...item,
                  agentId: response.id_historial,
                  updatedAt: reply.createdAt,
                  messages: [...item.messages, reply]
                }
              : item
          )
        );

        this.saveConversations();

        this.sending.set(false);

      },

      error: (error: HttpErrorResponse) => {

        this.errorNotice.set(
          error.status === 0
            ? 'No hay conexión con el Tutor IA. Verifica que el agente esté encendido.'
            : `El Tutor IA no pudo responder (error ${error.status}).`
        );

        // Se devuelve la pregunta al cuadro de texto para poder reintentar.
        if (this.currentConversationId() === conversation.id && !this.draft()) {
          this.draft.set(question);
        }

        this.sending.set(false);

      }

    });

  }


  // CONTROLAR ENTER Y SHIFT + ENTER

  protected handleEnter(event: Event): void {

    const keyboardEvent = event as KeyboardEvent;

    if (keyboardEvent.shiftKey) {
      return;
    }

    keyboardEvent.preventDefault();

    const textarea = event.target as HTMLTextAreaElement;

    textarea.form?.requestSubmit();

  }


  // SELECCIONAR ARCHIVOS

  protected onFileSelected(event: Event): void {

    const input = event.target as HTMLInputElement;

    const file = input.files?.[0];

    if (file) {
      this.selectedFileName.set(file.name);
    }

  }

}
