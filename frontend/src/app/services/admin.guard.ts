import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AdminAuthService } from './admin-auth.service';

/** Solo deja entrar al panel con una sesión vigente; si no, lleva a la pantalla de ingreso. */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AdminAuthService);
  return auth.autenticado ? true : inject(Router).createUrlTree(['/admin/login']);
};
