import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { SesionAdmin } from '../models/admin.model';

/**
 * AdminAuthService — sesión del panel administrativo.
 * La sesión se guarda solo en memoria (no en el navegador): se pierde al salir del panel,
 * al recargar la página o al cerrar la pestaña. Así siempre se vuelve a pedir usuario y clave,
 * aunque sea la misma computadora.
 */
@Injectable({
  providedIn: 'root'
})
export class AdminAuthService {
  private readonly baseUrl = `${environment.apiUrl}/admin`;
  private sesionActual: SesionAdmin | null = null;

  constructor(private http: HttpClient, private router: Router) {}

  ingresar(usuario: string, clave: string): Observable<SesionAdmin> {
    return this.http
      .post<SesionAdmin>(`${this.baseUrl}/login`, { usuario, clave })
      .pipe(tap(sesion => (this.sesionActual = sesion)));
  }

  /** Borra la sesión sin cambiar de página. */
  cerrar(): void {
    this.sesionActual = null;
  }

  /** Borra la sesión y vuelve a la pantalla de ingreso. */
  salir(): void {
    this.cerrar();
    this.router.navigate(['/admin/login']);
  }

  /** La sesión actual, o null si no hay o ya venció. */
  get sesion(): SesionAdmin | null {
    if (this.sesionActual && new Date(this.sesionActual.expira).getTime() <= Date.now()) {
      this.sesionActual = null;
    }
    return this.sesionActual;
  }

  get autenticado(): boolean {
    return this.sesion !== null;
  }
}
