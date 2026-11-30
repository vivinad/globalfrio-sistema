import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AdminAuthService } from './admin-auth.service';

/**
 * Agrega el token del administrador a las llamadas a /api/admin y, si la API responde 401
 * (sesión vencida o inválida), cierra la sesión y vuelve a la pantalla de ingreso.
 */
export const adminInterceptor: HttpInterceptorFn = (req, next) => {
  const rutaAdmin = `${environment.apiUrl}/admin/`;
  if (!req.url.startsWith(rutaAdmin) || req.url === `${rutaAdmin}login`) {
    return next(req);
  }

  const auth = inject(AdminAuthService);
  const token = auth.sesion?.token;
  const conToken = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(conToken).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) {
        auth.salir();
      }
      return throwError(() => err);
    })
  );
};
