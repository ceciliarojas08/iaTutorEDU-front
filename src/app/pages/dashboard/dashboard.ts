import { AuthService } from '../../core/services/auth.service';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'app-dashboard',
  styleUrl: './dashboard.scss',
  templateUrl: './dashboard.html',
})
export class Dashboard { protected readonly auth=inject(AuthService); protected readonly firstName=this.auth.user()?.name.split(" ")[0]||"estudiante"; protected readonly reservations=(()=>{try{return (JSON.parse(localStorage.getItem(this.auth.scoped('bookings-demo'))||'[]') as unknown[]).length;}catch{return 0;}})(); }
