import { Injectable, signal } from '@angular/core';
export type Role = 'student' | 'tutor' | 'advisor';
export interface User { id: string; name: string; email: string; role: Role; }
interface Account extends User { salt: string; hash: string; }
export const ROLE_LABEL: Record<Role,string> = {student:'Alumno', tutor:'Tutor humano', advisor:'Asesor académico'};
export const HOME: Record<Role,string> = {student:'/dashboard', tutor:'/tutor/inicio', advisor:'/asesor/inicio'};
const DEMOS: User[] = [
  {id:'demo-student',name:'Alex Rivera',email:'alumno@demo.local',role:'student'},
  {id:'demo-tutor',name:'María Torres',email:'tutor@demo.local',role:'tutor'},
  {id:'demo-advisor',name:'Daniel Vega',email:'asesor@demo.local',role:'advisor'}
];
@Injectable({providedIn:'root'})
export class AuthService {
  private readonly key='iatutor.demo.session.v2';
  private readonly accountKey='iatutor.demo.accounts.v2';
  readonly user=signal<User|null>(this.readSession());
  private readSession(): User|null { try { const u=JSON.parse(sessionStorage.getItem(this.key)||'null') as User|null; return u && ['student','tutor','advisor'].includes(u.role) ? u : null; } catch {return null;} }
  private accounts(): Account[] {try {return JSON.parse(localStorage.getItem(this.accountKey)||'[]') as Account[];} catch {return [];}}
  private async digest(password:string,salt:string): Promise<string> {const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+password));return Array.from(new Uint8Array(raw),x=>x.toString(16).padStart(2,'0')).join('');}
  private start(u:User): User { const safe={id:u.id,name:u.name,email:u.email,role:u.role};sessionStorage.setItem(this.key,JSON.stringify(safe));this.user.set(safe);return safe; }
  demo(role:Role): User {return this.start(DEMOS.find(u=>u.role===role)!);}
  async login(email:string,password:string): Promise<User> {email=email.trim().toLowerCase();const demo=DEMOS.find(u=>u.email===email);if(demo && password==='Demo1234!') return this.start(demo);const a=this.accounts().find(u=>u.email===email);if(!a || a.hash!==await this.digest(password,a.salt)) throw new Error('Correo o contraseña incorrectos.');return this.start(a);}
  async register(name:string,email:string,password:string,role:Role): Promise<User> {email=email.trim().toLowerCase();const accounts=this.accounts();if(DEMOS.some(u=>u.email===email)||accounts.some(u=>u.email===email)) throw new Error('Este correo ya está registrado.');const salt=crypto.randomUUID();const a:Account={id:crypto.randomUUID(),name:name.trim(),email,role,salt,hash:await this.digest(password,salt)};localStorage.setItem(this.accountKey,JSON.stringify([...accounts,a]));return this.start(a);}
  logout():void {sessionStorage.removeItem(this.key);this.user.set(null);}
  scoped(key:string):string {return `${key}:${this.user()?.id||'anonymous'}`;}
}
