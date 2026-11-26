import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
@Component({selector:'app-diagnostic',imports:[RouterLink],templateUrl:'./diagnostic.html',styleUrl:'./diagnostic.scss'})
export class Diagnostic {
  private auth=inject(AuthService);
  protected questions=[{topic:'Matemáticas',text:'¿Cuál es el valor de x en 2x + 4 = 12?',options:['2','4','8'],correct:1},{topic:'Lectura',text:'¿Qué expresa la idea principal de un texto?',options:['Su tema central','Un ejemplo aislado','El número de palabras'],correct:0},{topic:'Física',text:'¿Cuál es la unidad de fuerza en el SI?',options:['Joule','Watt','Newton'],correct:2},{topic:'Matemáticas',text:'¿Cuánto es el 25% de 80?',options:['15','20','25'],correct:1},{topic:'Lectura',text:'¿Qué ayuda a distinguir una afirmación confiable?',options:['Que sea popular','Que tenga evidencias verificables','Que sea extensa'],correct:1}];
  protected answers=signal<Record<number,number>>({});protected result=signal<number|null>(null);protected answered=computed(()=>Object.keys(this.answers()).length);protected weak=computed(()=>[...new Set(this.questions.filter((q,i)=>this.answers()[i]!==q.correct).map(q=>q.topic))]);
  protected choose(i:number,j:number){this.answers.update(a=>({...a,[i]:j}));}
  protected finish(){if(this.answered()!==this.questions.length)return;const score=this.questions.filter((q,i)=>this.answers()[i]===q.correct).length;this.result.set(score);try{localStorage.setItem(this.auth.scoped('diagnostic'),JSON.stringify({score,total:this.questions.length,weak:this.weak()}));}catch{}}
  protected reset(){this.answers.set({});this.result.set(null);}
}
