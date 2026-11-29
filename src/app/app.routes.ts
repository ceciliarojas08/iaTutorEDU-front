
import { Routes } from '@angular/router';

import { StudentLayout } from './layout/student-layout/student-layout';

import { Dashboard } from './pages/dashboard/dashboard';
import { TutorChat } from './pages/tutor-chat/tutor-chat';
import { StudyPlan } from './pages/study-plan/study-plan';
import { Exercises } from './pages/exercises/exercises';
import { Evaluations } from './pages/evaluations/evaluations';
import { Progress } from './pages/progress/progress';
import { TutorBooking } from './pages/tutor-booking/tutor-booking';
import { ChatHistory } from './pages/chat-history/chat-history';
import { Membership } from './pages/membership/membership';
import { Support } from './pages/support/support';

import { Access } from './pages/access/access';
import { Staff } from './pages/staff/staff';
import { Diagnostic } from './pages/diagnostic/diagnostic';
import { Wallet } from './pages/wallet/wallet';
import { Admin } from './pages/admin/admin';
import { PaymentSuccess } from './pages/payments/payment-success';
import { PaymentCancelled } from './pages/payments/payment-cancelled';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {path:'',pathMatch:'full',component:Access,data:{mode:'landing'},title:'iaTutorEDU | Aprendizaje personalizado'},
  {path:'login',component:Access,data:{mode:'login'},title:'Iniciar sesión | iaTutorEDU'},
  {path:'registro',component:Access,data:{mode:'register'},title:'Crear cuenta | iaTutorEDU'},
  // La recuperación de contraseña la gestiona Auth0 Universal Login; se conserva la URL por compatibilidad.
  {path:'recuperar',pathMatch:'full',redirectTo:'login'},
  {path:'tutor',pathMatch:'full',redirectTo:'tutor/inicio'},
  {path:'asesor',pathMatch:'full',redirectTo:'asesor/inicio'},
  {path:'tutor/:section',component:Staff,canActivate:[roleGuard('TUTOR')],title:'Tutor humano | iaTutorEDU'},
  {path:'asesor/:section',component:Staff,canActivate:[roleGuard('ASESOR_ACADEMICO')],title:'Asesor académico | iaTutorEDU'},
  // Administración: alta de tutores y asesores académicos (POST /users/tutors y /users/advisors).
  {path:'admin',pathMatch:'full',redirectTo:'admin/inicio'},
  {path:'admin/inicio',component:Admin,canActivate:[roleGuard('ADMIN')],title:'Administración | iaTutorEDU'},

  {
    path: '',
    component: StudentLayout,
    canActivate:[roleGuard('ESTUDIANTE')],
    canActivateChild:[roleGuard('ESTUDIANTE')],

    children: [
      {path:'diagnostico',component:Diagnostic,title:'Diagnóstico | iaTutorEDU'},
      {path:'monedero',component:Wallet,title:'Monedero digital | iaTutorEDU'},
      // Retorno de Stripe Checkout. Heredan roleGuard('ESTUDIANTE') del layout (canActivate + canActivateChild).
      {path:'pagos/exito',component:PaymentSuccess,title:'Pago recibido | iaTutorEDU'},
      {path:'pagos/cancelado',component:PaymentCancelled,title:'Pago cancelado | iaTutorEDU'},

      {
        path: 'dashboard',
        component: Dashboard,
        title: 'Panel principal | iaTutorEDU'
      },

      {
        path: 'tutor-ia',
        component: TutorChat,
        title: 'Tutor IA | iaTutorEDU'
      },

      {
        path: 'plan-estudio',
        component: StudyPlan,
        title: 'Mi plan de estudio | iaTutorEDU'
      },

      {
        path: 'ejercicios',
        component: Exercises,
        title: 'Ejercicios | iaTutorEDU'
      },

      {
        path: 'evaluaciones',
        component: Evaluations,
        title: 'Evaluaciones | iaTutorEDU'
      },

      {
        path: 'progreso',
        component: Progress,
        title: 'Mi progreso | iaTutorEDU'
      },

      {
        path: 'reservar-tutoria',
        component: TutorBooking,
        title: 'Reservar tutoría | iaTutorEDU'
      },

      {
  path: 'historial-chats',
  component: ChatHistory,
  title: 'Historial de chats | iaTutorEDU'
},

{
        path: 'membresia-pagos',
        component: Membership,
        title: 'Membresía y pagos | iaTutorEDU'
      },

      {
  path: 'ayuda-soporte',
  component: Support,
  title: 'Ayuda y soporte | iaTutorEDU'
},

      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      }

    ]
  },

  {
    path: '**',
    redirectTo: ''
  }

];
