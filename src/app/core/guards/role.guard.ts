import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService, HOME, Role } from '../services/auth.service';
export const roleGuard = (role:Role):CanActivateFn => () => {const user=inject(AuthService).user(); const router=inject(Router);return !user?router.createUrlTree(['/login']):user.role===role?true:router.parseUrl(HOME[user.role]);};
