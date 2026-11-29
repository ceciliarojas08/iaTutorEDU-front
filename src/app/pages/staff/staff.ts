import { VideoCall } from '../../shared/components/video-call/video-call';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AuthService, ROLE_LABEL } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';
import { AcademicService, SubjectResponse } from '../../core/services/academic.service';
import {
  ClosureReport,
  TutoringService,
  TutoringSession,
  describeClosureError,
  describeTutoringLoadError,
  formatSessionDateTime,
  safeSessionLink,
  sessionHasStarted,
  sessionStatusLabel,
} from '../../core/services/tutoring.service';
type LoadState='idle'|'loading'|'ready'|'error';
interface Resource<T>{state:LoadState;data:T|null;error:string;}
interface Session {id:number; student:string; subject:string; date:string; time:string; status:string; report?:string;}
interface Student {id:number; name:string; subject:string; progress:number; inactive:number; status:string; plan:string;}
interface Ticket {id:number; student:string; topic:string; hours:number; status:string; answer:string;}
interface Slot {id:number; day:string; start:string; end:string;}
interface NavItem {id:string;label:string;icon:string;}
@Component({selector:'app-staff',imports:[FormsModule,RouterLink,RouterLinkActive,VideoCall],templateUrl:'./staff.html',styleUrl:'./staff.scss'})
export class Staff {
  protected auth=inject(AuthService);protected theme=inject(ThemeService);private route=inject(ActivatedRoute);
  protected user=this.auth.user()!;protected role=this.user.role;protected label=this.role?ROLE_LABEL[this.role]:'';protected isTutor=this.role==='TUTOR';protected base=this.isTutor?'/tutor':'/asesor';
  protected nav:NavItem[]=this.isTutor?[{id:'inicio',label:'Panel principal',icon:'⌂'},{id:'agenda',label:'Mi agenda',icon:'▦'},{id:'disponibilidad',label:'Disponibilidad',icon:'◷'},{id:'alumnos',label:'Mis alumnos',icon:'◎'},{id:'sesiones',label:'Sesiones e informes',icon:'▤'}]:[{id:'inicio',label:'Panel principal',icon:'⌂'},{id:'expedientes',label:'Expedientes CRM',icon:'▤'},{id:'alertas',label:'Alertas de inactividad',icon:'!'},{id:'planes',label:'Planes académicos',icon:'▧'},{id:'informes',label:'Informes de sesión',icon:'☑'},{id:'soporte',label:'Foro de soporte',icon:'◇'},{id:'indicadores',label:'Indicadores SLA',icon:'◒'}];
  private params=toSignal(this.route.paramMap,{initialValue:this.route.snapshot.paramMap});
  protected section=computed(()=>this.nav.find(n=>n.id===this.params().get('section'))?.id||'inicio');protected title=computed(()=>this.nav.find(n=>n.id===this.section())?.label||'Panel principal');
  private read<T>(key:string,fallback:T):T {try{return JSON.parse(localStorage.getItem(this.auth.scoped(key))||'null') as T ||fallback;}catch{return fallback;}}
  private persist<T>(key:string,value:T):void {try{localStorage.setItem(this.auth.scoped(key),JSON.stringify(value));}catch{}}
  protected sessions=signal<Session[]>(this.read('staff-sessions',[{id:1,student:'Alex Rivera',subject:'Matemáticas · Ecuaciones',date:'2026-12-01',time:'16:00',status:'Programada'},{id:2,student:'Sam López',subject:'Física · Movimiento',date:'2026-12-02',time:'17:00',status:'Solicitada'},{id:3,student:'Dani Cruz',subject:'Álgebra · Funciones',date:'2026-12-03',time:'15:30',status:'Programada'}]));
  protected students=signal<Student[]>(this.read('staff-students',[{id:1,name:'Alex Rivera',subject:'Matemáticas',progress:68,inactive:1,status:'Activo',plan:'Reforzar ecuaciones de primer grado.'},{id:2,name:'Sam López',subject:'Física',progress:34,inactive:8,status:'Activo',plan:'Repasar cinemática y unidades.'},{id:3,name:'Dani Cruz',subject:'Álgebra',progress:52,inactive:7,status:'En revisión',plan:'Practicar funciones y gráficas.'},{id:4,name:'Noa Silva',subject:'Química',progress:0,inactive:0,status:'Nuevo',plan:'Pendiente diagnóstico inicial.'}]));
  protected slots=signal<Slot[]>(this.read('staff-slots',[{id:1,day:'Lunes',start:'15:00',end:'18:00'},{id:2,day:'Miércoles',start:'16:00',end:'19:00'}]));
  protected tickets=signal<Ticket[]>(this.read('staff-tickets',[{id:1,student:'Sam López',topic:'Dudas sobre el plan de física',hours:9,status:'Abierto',answer:''},{id:2,student:'Alex Rivera',topic:'Solicita acompañamiento humano',hours:26,status:'Abierto',answer:''},{id:3,student:'Dani Cruz',topic:'Consulta de evaluación',hours:4,status:'Resuelto',answer:'Se compartió una ruta de práctica.'}]));
  protected activeStudents=computed(()=>this.students().filter(s=>s.status==='Activo').length);protected alerts=computed(()=>this.students().filter(s=>s.inactive>=7));protected openTickets=computed(()=>this.tickets().filter(t=>t.status==='Abierto'));protected overdue=computed(()=>this.openTickets().filter(t=>t.hours>=24).length);protected closed=computed(()=>this.sessions().filter(s=>s.status==='Finalizada'));protected sla=computed(()=>{const t=this.tickets().filter(t=>t.status==='Resuelto');return t.length?Math.round(t.filter(x=>x.hours<24).length/t.length*100):0;});
  protected search=signal('');protected filtered=computed(()=>this.students().filter(s=>(s.name+' '+s.subject+' '+s.status).toLowerCase().includes(this.search().toLowerCase())));protected notice=signal('');protected day='Lunes';protected start='15:00';protected end='16:00';protected days=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];protected statuses=['Nuevo','En revisión','Aprobado','Activo','Inactivo'];protected selectedStudent=signal<Student|null>(null);protected plan='';protected selectedSession=signal<Session|null>(null);protected reportTopic='';protected difficulties='';protected activities='';protected understanding='En desarrollo';protected followup=false;protected selectedTicket=signal<Ticket|null>(null);protected answer='';
  constructor(){effect(()=>this.persist('staff-sessions',this.sessions()));effect(()=>this.persist('staff-students',this.students()));effect(()=>this.persist('staff-slots',this.slots()));effect(()=>this.persist('staff-tickets',this.tickets()));
    if(this.isTutor){this.loadTutorSessions();this.academic.getSubjects().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next:l=>this.subjectCatalog.set(l??[]),error:()=>this.subjectCatalog.set([])});}
  }
  protected logout(){this.auth.logout();}
  protected updateSession(id:number,status:string){this.sessions.update(a=>a.map(s=>s.id===id?{...s,status}:s));this.notice.set('Sesión actualizada.');}
  protected openReport(s:Session){this.selectedSession.set(s);const lines=s.report?.split('\n')||[];this.reportTopic=lines[0]?.replace('Temas: ','')||s.subject;this.difficulties=lines[1]?.replace('Dificultades: ','')||'';this.activities=lines[2]?.replace('Actividades: ','')||'';this.understanding=lines[3]?.replace('Comprensión: ','')||'En desarrollo';this.followup=lines[4]==='Continuidad: Sí';this.notice.set('');}
  protected saveReport(){const s=this.selectedSession();if(!s||!this.reportTopic.trim()||!this.difficulties.trim()||!this.activities.trim())return;const report=`Temas: ${this.reportTopic}\nDificultades: ${this.difficulties}\nActividades: ${this.activities}\nComprensión: ${this.understanding}\nContinuidad: ${this.followup?'Sí':'No'}`;this.sessions.update(a=>a.map(x=>x.id===s.id?{...x,report,status:'Finalizada'}:x));this.selectedSession.set(null);this.notice.set('Informe guardado localmente.');}
  protected addSlot(){if(!this.start||!this.end||this.start>=this.end){this.notice.set('La hora final debe ser posterior al inicio.');return;}if(this.slots().some(s=>s.day===this.day&&s.start<this.end&&s.end>this.start)){this.notice.set('El horario coincide con uno existente.');return;}this.slots.update(a=>[...a,{id:Date.now(),day:this.day,start:this.start,end:this.end}]);this.notice.set('Horario añadido.');}
  protected removeSlot(id:number){this.slots.update(a=>a.filter(s=>s.id!==id));this.notice.set('Horario eliminado.');}
  protected changeStatus(id:number,event:Event){const status=(event.target as HTMLSelectElement).value;this.students.update(a=>a.map(s=>s.id===id?{...s,status}:s));this.notice.set('Expediente actualizado.');}
  protected editPlan(s:Student){this.selectedStudent.set(s);this.plan=s.plan;this.notice.set('');}
  protected savePlan(){const s=this.selectedStudent();if(!s||!this.plan.trim())return;this.students.update(a=>a.map(x=>x.id===s.id?{...x,plan:this.plan.trim()}:x));this.selectedStudent.set(null);this.notice.set('Plan académico actualizado.');}
  protected reply(t:Ticket){this.selectedTicket.set(t);this.answer=t.answer;this.notice.set('');}
  // ---------------------------------------------------------------------------
  // Sesiones reales del TUTOR (`/api/v1/tutoring/*`). El rol ASESOR conserva los datos locales.
  // ---------------------------------------------------------------------------
  private tutoring=inject(TutoringService);private academic=inject(AcademicService);private destroyRef=inject(DestroyRef);
  protected tutorSessions=signal<Resource<TutoringSession[]>>({state:'idle',data:null,error:''});
  private subjectCatalog=signal<SubjectResponse[]>([]);
  protected readonly formatDateTime=formatSessionDateTime;protected readonly sessionStatus=sessionStatusLabel;protected readonly safeLink=safeSessionLink;
  /** Sesiones abiertas (no finalizadas), las más próximas primero. */
  protected tutorPending=computed(()=>[...(this.tutorSessions().data??[])].filter(s=>s.status!=='FINALIZADA').sort((a,b)=>a.startAt.localeCompare(b.startAt)));
  protected tutorClosed=computed(()=>[...(this.tutorSessions().data??[])].filter(s=>s.status==='FINALIZADA').sort((a,b)=>b.startAt.localeCompare(a.startAt)));
  protected tutorStudentCount=computed(()=>new Set((this.tutorSessions().data??[]).map(s=>s.studentId)).size);
  protected closureSession=signal<TutoringSession|null>(null);protected closureTopics='';protected closureObstacles='';protected closureActivities='';protected closureComprehension='En desarrollo';protected closureContinuity=false;
  protected closureSubmitting=signal(false);protected closureError=signal('');protected closureAttempted=signal(false);
  protected viewedReport=signal<{session:TutoringSession;state:LoadState;report:ClosureReport|null;error:string}|null>(null);
  protected realCallSession=signal<TutoringSession|null>(null);
  protected loadTutorSessions():void{this.tutorSessions.set({state:'loading',data:null,error:''});this.tutoring.getMyTutorSessions().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next:l=>this.tutorSessions.set({state:'ready',data:l??[],error:''}),error:(e:unknown)=>this.tutorSessions.set({state:'error',data:null,error:describeTutoringLoadError(e,'tus sesiones')})});}
  protected subjectName(id:number):string{return this.subjectCatalog().find(s=>s.id===id)?.name??`Materia #${id}`;}
  protected studentLabel(s:TutoringSession):string{return `Estudiante #${s.studentId}`;}
  protected hasStarted(s:TutoringSession):boolean{return sessionHasStarted(s);}
  protected openClosure(s:TutoringSession):void{if(!this.hasStarted(s)){this.notice.set('Podrás registrar el informe de cierre a partir de la hora de inicio de la sesión.');return;}this.closureSession.set(s);this.closureTopics='';this.closureObstacles='';this.closureActivities='';this.closureComprehension='En desarrollo';this.closureContinuity=false;this.closureError.set('');this.closureAttempted.set(false);this.notice.set('');}
  protected closeClosure():void{if(this.closureSubmitting())return;this.closureSession.set(null);}
  /** Envía el informe obligatorio (RF-24); el backend marca la sesión FINALIZADA. */
  protected submitClosure():void{
    const s=this.closureSession();if(!s||this.closureSubmitting())return;this.closureAttempted.set(true);
    const topics=this.closureTopics.trim(),obstacles=this.closureObstacles.trim(),activities=this.closureActivities.trim(),comprehension=this.closureComprehension.trim();
    if(!topics||!obstacles||!activities||!comprehension){this.closureError.set('Todos los campos del informe son obligatorios.');return;}
    if(topics.length>2000||obstacles.length>2000||activities.length>2000||comprehension.length>500){this.closureError.set('Los textos admiten hasta 2000 caracteres (500 para el grado de comprensión).');return;}
    this.closureError.set('');this.closureSubmitting.set(true);
    this.tutoring.submitClosureReport(s.sessionId,{topics,obstacles,suggestedActivities:activities,comprehension,continuityRequired:this.closureContinuity}).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next:()=>{this.closureSubmitting.set(false);this.closureSession.set(null);this.notice.set(`Informe registrado. La sesión de ${this.studentLabel(s)} quedó finalizada.`);this.loadTutorSessions();},
      error:(e:unknown)=>{this.closureSubmitting.set(false);this.closureError.set(describeClosureError(e));if(e&&(e as {status?:number}).status===409)this.loadTutorSessions();}
    });
  }
  protected viewReport(s:TutoringSession):void{this.viewedReport.set({session:s,state:'loading',report:null,error:''});this.tutoring.getClosureReport(s.sessionId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next:r=>this.viewedReport.set({session:s,state:'ready',report:r,error:''}),error:(e:unknown)=>this.viewedReport.set({session:s,state:'error',report:null,error:describeTutoringLoadError(e,'el informe de cierre')})});}
  /** Videollamada local de demostración (sin endpoint en el backend). Al terminar, abre el informe real. */
  protected startRealCall(s:TutoringSession):void{this.realCallSession.set(s);}
  protected finishRealCall(duration:number):void{const s=this.realCallSession();this.realCallSession.set(null);if(s){this.openClosure(s);if(this.closureSession())this.notice.set('Duración local: '+Math.floor(duration/60)+' min '+duration%60+' s. Completa el informe de cierre.');}}
  protected saveReply(){const t=this.selectedTicket();if(!t||!this.answer.trim())return;this.tickets.update(a=>a.map(x=>x.id===t.id?{...x,answer:this.answer.trim(),status:'Resuelto'}:x));this.selectedTicket.set(null);this.notice.set('Respuesta registrada.');}
}
