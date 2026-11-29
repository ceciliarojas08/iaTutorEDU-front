
import { Component, computed, inject, signal, HostListener } from '@angular/core';

import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet
} from '@angular/router';

import { filter } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';


// INTERFACES

interface StudentProfile {
  name: string;
  email: string;
  program: string;
  semester: string;
}

interface SearchItem {
  label: string;
  description: string;
  path: string;
  icon: string;
  keywords: string;
}

interface StudentNotification {
  id: string;
  title: string;
  message: string;
  time: string;
  icon: string;
  route: string;
  read: boolean;
}

// COMPONENTE PRINCIPAL

@Component({
  selector: 'app-student-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive
  ],
  templateUrl: './student-layout.html',
  styleUrl: './student-layout.scss'
})
export class StudentLayout {

  private router = inject(Router);
  private auth = inject(AuthService);
  /** Cierra la sesión en Auth0; el SDK redirige a `window.location.origin`. */
  protected logout():void { this.auth.logout(); }
  protected readonly themeService = inject(ThemeService);

  private readonly profileStorageKey =
    this.auth.scoped('iatutoredu_student_profile_v1');

  protected currentPage = signal('Panel principal');


  // PERFIL DEL ESTUDIANTE
 
  protected profileOpen = signal(false);

  protected profile = signal<StudentProfile>(
    this.loadProfile()
  );

  protected profileMessage = signal('');

  protected profileInitials = computed(() => {

    const name = this.profile().name.trim();

    if (!name) {
      return 'ES';
    }

    const words = name.split(/\s+/).filter(Boolean);

    if (words.length >= 2) {
      return (
        words[0].charAt(0) +
        words[1].charAt(0)
      ).toUpperCase();
    }

    return name.substring(0, 2).toUpperCase();

  });


  // BÚSQUEDA GLOBAL

  protected searchQuery = signal('');

  protected searchOpen = signal(false);

  private readonly searchItems: SearchItem[] = [
    {label:'Diagnóstico inicial',description:'Evaluación de conocimientos',path:'/diagnostico',icon:'☑',keywords:'diagnóstico prueba nivel'},
    {label:'Monedero digital',description:'Recarga tu saldo con tarjeta',path:'/monedero',icon:'$',keywords:'saldo pago monedero'},

    {
      label: 'Panel principal',
      description: 'Resumen de tu actividad académica',
      path: '/dashboard',
      icon: '⌂',
      keywords: 'inicio dashboard principal resumen'
    },

    {
      label: 'Tutor IA',
      description: 'Consulta tus dudas con el tutor',
      path: '/tutor-ia',
      icon: '✧',
      keywords: 'inteligencia artificial chat preguntas respuestas'
    },

    {
      label: 'Mi plan de estudio',
      description: 'Organiza tus asignaturas y temas',
      path: '/plan-estudio',
      icon: '▤',
      keywords: 'plan materias asignaturas calendario estudiar'
    },

    {
      label: 'Ejercicios',
      description: 'Practica y resuelve actividades',
      path: '/ejercicios',
      icon: '✎',
      keywords: 'práctica problemas actividades resolver'
    },

    {
      label: 'Evaluaciones',
      description: 'Consulta y realiza evaluaciones',
      path: '/evaluaciones',
      icon: '☑',
      keywords: 'exámenes pruebas cuestionarios calificaciones'
    },

    {
      label: 'Mi progreso',
      description: 'Consulta tus avances académicos',
      path: '/progreso',
      icon: '◒',
      keywords: 'estadísticas avance rendimiento resultados'
    },

    {
      label: 'Reservar tutoría',
      description: 'Encuentra un tutor y agenda una sesión',
      path: '/reservar-tutoria',
      icon: '▦',
      keywords: 'reservación tutor asesoría cita horario'
    },

    {
      label: 'Historial de chats',
      description: 'Revisa tus conversaciones anteriores',
      path: '/historial-chats',
      icon: '◷',
      keywords: 'historial conversaciones mensajes anteriores'
    },

    {
      label: 'Membresía y pagos',
      description: 'Consulta tus planes y pagos',
      path: '/membresia-pagos',
      icon: '$',
      keywords: 'membresía suscripción pagos plan dinero'
    },

    {
      label: 'Ayuda y soporte',
      description: 'Encuentra respuestas y contacta soporte',
      path: '/ayuda-soporte',
      icon: '?',
      keywords: 'ayuda preguntas frecuentes soporte contacto'
    }

  ];

  protected searchResults = computed(() => {

    const query = this.searchQuery()
      .trim()
      .toLocaleLowerCase('es-MX');

    if (!query) {
      return this.searchItems.slice(0, 5);
    }

    return this.searchItems
      .filter(item => {

        const searchableText = [
          item.label,
          item.description,
          item.keywords
        ].join(' ').toLocaleLowerCase('es-MX');

        return searchableText.includes(query);

      })
      .slice(0, 7);

  });

  protected searchHeading = computed(() => {

    return this.searchQuery().trim()
      ? 'Resultados de búsqueda'
      : 'Accesos rápidos';

  });

  // NOTIFICACIONES

  protected notificationsOpen = signal(false);

  protected notifications = signal<StudentNotification[]>([

    {
      id: 'welcome',
      title: '¡Bienvenido a iaTutorEDU!',
      message: 'Explora tu espacio y conoce las herramientas disponibles.',
      time: 'Reciente',
      icon: '✦',
      route: '/dashboard',
      read: false
    },

    {
      id: 'study',
      title: 'Organiza tu aprendizaje',
      message: 'Consulta tu plan de estudio y revisa tus temas.',
      time: 'Hoy',
      icon: '▤',
      route: '/plan-estudio',
      read: false
    },

    {
      id: 'practice',
      title: 'Refuerza tus conocimientos',
      message: 'Explora la sección de ejercicios para practicar.',
      time: 'Hoy',
      icon: '✎',
      route: '/ejercicios',
      read: true
    },

    {
      id: 'tutor',
      title: 'Conoce el servicio de tutorías',
      message: 'Consulta los tutores disponibles y las opciones de asesoría.',
      time: 'Reciente',
      icon: '▦',
      route: '/reservar-tutoria',
      read: false
    }

  ]);

  // CONTADOR DE NOTIFICACIONES SIN LEER
  protected unreadNotificationCount = computed(() =>
    this.notifications().filter(
      notification => !notification.read
    ).length
  );

  // CONSTRUCTOR Y NAVEGACIÓN

  constructor() {

    this.updateCurrentPage(this.router.url);

    this.router.events
      .pipe(
        filter(
          (event): event is NavigationEnd =>
            event instanceof NavigationEnd
        )
      )
      .subscribe(event => {
        this.updateCurrentPage(event.urlAfterRedirects);
      });

  }


  // ACTUALIZAR TÍTULO DE LA PÁGINA

  private updateCurrentPage(url: string): void {

    this.closeSearch();

    const routes: Record<string, string> = {

      '/dashboard': 'Panel principal',
      '/diagnostico': 'Diagnóstico inicial',
      '/monedero': 'Monedero digital',
      '/pagos/exito': 'Pago recibido',
      '/pagos/cancelado': 'Pago cancelado',
      '/tutor-ia': 'Tutor IA',
      '/plan-estudio': 'Mi plan de estudio',
      '/ejercicios': 'Ejercicios',
      '/evaluaciones': 'Evaluaciones',
      '/progreso': 'Mi progreso',
      '/reservar-tutoria': 'Reservar tutoría',
      '/historial-chats': 'Historial de chats',
      '/membresia-pagos': 'Membresía y pagos',
      '/ayuda-soporte': 'Ayuda y soporte'

    };

    const path = url.split(/[?#]/)[0];

    this.currentPage.set(
      routes[path] ?? 'Mi espacio'
    );

  }


  // FUNCIONES DEL PERFIL

  // CARGAR PERFIL

  private loadProfile(): StudentProfile {

    const defaultProfile: StudentProfile = {
      name: this.auth.user()?.name || '',
      email: this.auth.user()?.email || '',
      program: '',
      semester: ''
    };

    try {

      const saved = localStorage.getItem(
        this.profileStorageKey
      );

      if (!saved) {
        return defaultProfile;
      }

      const data = JSON.parse(saved) as Partial<StudentProfile>;

      return {
        name: typeof data.name === 'string' ? data.name : '',
        email: typeof data.email === 'string' ? data.email : '',
        program: typeof data.program === 'string' ? data.program : '',
        semester: typeof data.semester === 'string' ? data.semester : ''
      };

    } catch {

      return defaultProfile;

    }

  }


  // ABRIR PERFIL

  protected openProfile(): void {

    this.profileMessage.set('');
    this.profileOpen.set(true);

  }


  // CERRAR PERFIL

  protected closeProfile(): void {

    this.profileOpen.set(false);
    this.profileMessage.set('');

  }


  // GUARDAR PERFIL

  protected saveProfile(event: Event): void {

    event.preventDefault();

    const form = event.target as HTMLFormElement;
    const formData = new FormData(form);

    const updatedProfile: StudentProfile = {

      name: String(formData.get('name') ?? '').trim(),
      email: String(formData.get('email') ?? '').trim(),
      program: String(formData.get('program') ?? '').trim(),
      semester: String(formData.get('semester') ?? '').trim()

    };

    if (!updatedProfile.name) {
      return;
    }

    this.profile.set(updatedProfile);

    try {

      localStorage.setItem(
        this.profileStorageKey,
        JSON.stringify(updatedProfile)
      );

      this.profileMessage.set(
        'Tus cambios se guardaron correctamente.'
      );

    } catch {

      this.profileMessage.set(
        'Los cambios se actualizaron en esta sesión, pero no pudieron guardarse permanentemente en el navegador.'
      );

    }

  }


  // FUNCIONES DE BÚSQUEDA GLOBAL

  // ACTUALIZAR BÚSQUEDA

  protected updateSearch(event: Event): void {

    const input = event.target as HTMLInputElement;

    this.searchQuery.set(input.value);
    this.searchOpen.set(true);

  }


  // MOSTRAR RESULTADOS

  protected openSearch(): void {

    this.searchOpen.set(true);

  }


  // CERRAR RESULTADOS

  protected closeSearch(): void {

  this.searchOpen.set(false);
  this.searchQuery.set('');

}

// CERRAR BÚSQUEDA AL HACER CLIC FUERA DE ELLA

@HostListener('document:click', ['$event'])
protected handleOutsideClick(event: MouseEvent): void {

  const target = event.target as Element | null;

  // Cerrar el buscador al pulsar fuera.
  if (!target?.closest('.global-search')) {
    this.closeSearch();
  }

  // Cerrar las notificaciones al pulsar fuera.
  if (!target?.closest('.notification-wrapper')) {
    this.notificationsOpen.set(false);
  }

}

  // NAVEGAR AL RESULTADO SELECCIONADO

  protected selectSearchResult(item: SearchItem): void {

    this.searchOpen.set(false);
    this.searchQuery.set('');

    void this.router.navigateByUrl(item.path);

  }


  // ABRIR EL PRIMER RESULTADO CON ENTER

  protected openFirstSearchResult(): void {

    const firstResult = this.searchResults()[0];

    if (firstResult) {
      this.selectSearchResult(firstResult);
    }

  }


  // =========================================
  // FUNCIONES DE NOTIFICACIONES
  // =========================================

  // ABRIR Y CERRAR NOTIFICACIONES

  protected toggleNotifications(): void {

    this.notificationsOpen.update(
      open => !open
    );

  }


  // MARCAR TODAS COMO LEÍDAS

  protected markAllNotificationsRead(): void {

    this.notifications.update(items =>
      items.map(notification => ({
        ...notification,
        read: true
      }))
    );

  }


  // ABRIR UNA NOTIFICACIÓN

  protected openNotification(
    notification: StudentNotification
  ): void {

    // Marcar como leída

    this.notifications.update(items =>
      items.map(item =>
        item.id === notification.id
          ? { ...item, read: true }
          : item
      )
    );

    // Cerrar el panel

    this.notificationsOpen.set(false);

    // Navegar a la sección relacionada

    void this.router.navigateByUrl(notification.route);

  }

}
