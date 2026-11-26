import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
interface Movement {id:number;amount:number;date:string;}
@Component({selector:'app-wallet',imports:[FormsModule,RouterLink],templateUrl:'./wallet.html',styleUrl:'./wallet.scss'})
export class Wallet {
  private auth=inject(AuthService);private key=this.auth.scoped('wallet-demo');private load():Movement[]{try{return JSON.parse(localStorage.getItem(this.key)||'[]') as Movement[];}catch{return [];}}
  protected movements=signal<Movement[]>(this.load());protected amount=100;protected notice=signal('');protected get balance(){return this.movements().reduce((s,m)=>s+m.amount,0);}
  protected add(){if(!Number.isFinite(this.amount)||this.amount<=0||this.amount>10000){this.notice.set('Ingresa un monto de demostración entre $1 y $10,000.');return;}this.movements.update(a=>[{id:Date.now(),amount:Math.round(this.amount*100)/100,date:new Date().toLocaleDateString('es-MX')},...a]);try{localStorage.setItem(this.key,JSON.stringify(this.movements()));}catch{}this.notice.set('Saldo ficticio actualizado. No se realizó ningún cargo.');}
}
