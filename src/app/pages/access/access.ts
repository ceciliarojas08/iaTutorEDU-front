import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AppRole, AuthService, ROLE_LABEL } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';
@Component({selector:'app-access',imports:[FormsModule,RouterLink],templateUrl:'./access.html',styleUrl:'./access.scss'})
export class Access {
  protected readonly theme=inject(ThemeService); private auth=inject(AuthService);private router=inject(Router);
  protected readonly mode=inject(ActivatedRoute).snapshot.data['mode'] as 'landing'|'login'|'register'|'recover';
  protected readonly roles:AppRole[]=['ESTUDIANTE','TUTOR','ASESOR_ACADEMICO'];protected readonly labels=ROLE_LABEL;
  protected role:AppRole='ESTUDIANTE';protected name='';protected email='';protected password='';protected confirm='';protected consent=false;protected show=false;protected busy=false;protected error=signal('');
  protected get currentHome():string {return this.auth.getHomeRouteForRole(this.auth.user()?.role??null);}
  // FASE 2 (temporal): el acceso demo se retiró; los botones demo abren Auth0 Universal Login. El rol elegido se ignora.
  protected enter(_role:AppRole):void {this.auth.login();}
  protected async submit():Promise<void>{this.error.set('');if(this.mode==='recover'){this.error.set('La recuperación por correo requiere el servicio de autenticación. Para explorar, usa una cuenta de demostración.');return;}if(this.busy)return;if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim())||!this.password){this.error.set('Ingresa un correo válido y una contraseña.');return;} if(this.mode==='register'&&(!this.name.trim()||this.password.length<8||this.password!==this.confirm||!this.consent)){this.error.set('Completa tu nombre, acepta el aviso de demostración y confirma una contraseña de al menos 8 caracteres.');return;}this.busy=true;try{/* FASE 2 (temporal): credenciales y rol del formulario se ignoran; Auth0 Universal Login es la única vía. */if(this.mode==='register'){this.auth.signup();}else{this.auth.login();}}catch(e){this.error.set(e instanceof Error?e.message:'No se pudo acceder.');}finally{this.busy=false;}}
}
