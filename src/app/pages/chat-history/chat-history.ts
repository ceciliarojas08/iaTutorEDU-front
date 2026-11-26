import { AuthService } from '../../core/services/auth.service';

import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

interface ChatMessage {
  id: string;
  role: 'user';
  content: string;
  createdAt: number;
}

interface ChatConversation {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
}

@Component({
  selector: 'app-chat-history',
  imports: [],
  templateUrl: './chat-history.html',
  styleUrl: './chat-history.scss'
})
export class ChatHistory {

  private readonly auth = inject(AuthService);
  private readonly storageKey = this.auth.scoped('iatutoredu_chat_history_v1');

  private readonly selectedConversationKey =
    this.auth.scoped('iatutoredu_selected_chat_id_v1');

  private readonly router = inject(Router);

  // ESTADO

  protected searchTerm = signal('');

  protected conversations = signal<ChatConversation[]>(
    this.loadConversations()
  );


  // BÚSQUEDA

  protected filteredConversations = computed(() => {

    const query = this.searchTerm()
      .trim()
      .toLocaleLowerCase();

    const conversations = this.conversations();

    const filtered = !query
      ? conversations
      : conversations.filter(conversation => {

          const matchesTitle = conversation.title
            .toLocaleLowerCase()
            .includes(query);

          const matchesMessage = conversation.messages.some(message =>
            message.content.toLocaleLowerCase().includes(query)
          );

          return matchesTitle || matchesMessage;

        });

    return [...filtered].sort(
      (a, b) => b.updatedAt - a.updatedAt
    );

  });


  // AGRUPAR CONVERSACIONES POR FECHA

  protected todayConversations = computed(() =>
    this.filteredConversations().filter(
      conversation => this.isToday(conversation.updatedAt)
    )
  );

  protected yesterdayConversations = computed(() =>
    this.filteredConversations().filter(
      conversation => this.isYesterday(conversation.updatedAt)
    )
  );

  protected olderConversations = computed(() =>
    this.filteredConversations().filter(
      conversation =>
        !this.isToday(conversation.updatedAt) &&
        !this.isYesterday(conversation.updatedAt)
    )
  );


  // ESTADÍSTICAS

  protected totalMessages = computed(() =>
    this.conversations().reduce(
      (total, conversation) =>
        total + conversation.messages.length,
      0
    )
  );

  protected totalConversations = computed(() =>
    this.conversations().length
  );


  // MENSAJES DE INTERFAZ

  protected feedback = signal('');


  // CARGAR CONVERSACIONES DESDE EL MISMO LOCALSTORAGE DEL TUTOR IA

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

      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed as ChatConversation[];

    } catch {

      console.warn('No fue posible cargar el historial de conversaciones.');

      return [];

    }

  }


  // GUARDAR CAMBIOS EN EL MISMO HISTORIAL

  private saveConversations(): void {

    try {

      localStorage.setItem(
        this.storageKey,
        JSON.stringify(this.conversations())
      );

    } catch {

      this.feedback.set(
        'No fue posible actualizar el historial del navegador.'
      );

    }

  }


  // ACTUALIZAR BÚSQUEDA

  protected updateSearch(event: Event): void {

    const input = event.target as HTMLInputElement;

    this.searchTerm.set(input.value);

  }


  // OBTENER PREVISUALIZACIÓN DEL ÚLTIMO MENSAJE

  protected getPreview(conversation: ChatConversation): string {

    const lastMessage =
      conversation.messages[conversation.messages.length - 1];

    if (!lastMessage) {
      return 'Esta conversación todavía no tiene mensajes.';
    }

    const content = lastMessage.content.trim();

    return content.length > 100
      ? content.slice(0, 100) + '...'
      : content;

  }


  // CONTAR MENSAJES

  protected getMessageCount(conversation: ChatConversation): number {

    return conversation.messages.length;

  }


  // FORMATEAR FECHA

  protected formatDate(timestamp: number): string {

    const date = new Date(timestamp);

    if (this.isToday(timestamp)) {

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


  // COMPROBAR SI ES HOY

  private isToday(timestamp: number): boolean {

    const date = new Date(timestamp);

    const today = new Date();

    return date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear();

  }


  // COMPROBAR SI ES AYER

  private isYesterday(timestamp: number): boolean {

    const date = new Date(timestamp);

    const yesterday = new Date();

    yesterday.setDate(yesterday.getDate() - 1);

    return date.getDate() === yesterday.getDate() &&
      date.getMonth() === yesterday.getMonth() &&
      date.getFullYear() === yesterday.getFullYear();

  }


  // ABRIR CONVERSACIÓN EN EL TUTOR IA

  protected openConversation(id: string): void {

    try {

      sessionStorage.setItem(
        this.selectedConversationKey,
        id
      );

      this.router.navigateByUrl('/tutor-ia');

    } catch {

      this.feedback.set(
        'No fue posible abrir la conversación seleccionada.'
      );

    }

  }


  // CREAR UNA CONVERSACIÓN NUEVA

  protected startNewChat(): void {

    try {

      sessionStorage.removeItem(
        this.selectedConversationKey
      );

      this.router.navigateByUrl('/tutor-ia');

    } catch {

      this.feedback.set(
        'No fue posible iniciar una nueva conversación.'
      );

    }

  }


  // ELIMINAR CONVERSACIÓN

  protected deleteConversation(id: string): void {

    this.conversations.update(current =>
      current.filter(
        conversation => conversation.id !== id
      )
    );

    this.saveConversations();

  }


  // LIMPIAR BÚSQUEDA

  protected clearSearch(): void {

    this.searchTerm.set('');

  }

}
