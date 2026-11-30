import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AdminAuthService } from '../../../services/admin-auth.service';

/**
 * Pantalla de ingreso al panel administrativo (/admin/login).
 */
@Component({
  selector: 'app-admin-login',
  templateUrl: './admin-login.component.html',
  styleUrls: ['./admin-login.component.css']
})
export class AdminLoginComponent {
  usuario = '';
  clave = '';
  verClave = false;
  cargando = false;
  error = '';

  constructor(private auth: AdminAuthService, private router: Router) {
    // Llegar a esta pantalla siempre empieza sin sesión: hay que volver a escribir usuario y clave.
    this.auth.cerrar();
  }

  ingresar(): void {
    if (!this.usuario.trim() || !this.clave || this.cargando) {
      this.error = 'Ingresa tu usuario y tu clave.';
      return;
    }
    this.cargando = true;
    this.error = '';
    this.auth.ingresar(this.usuario.trim(), this.clave).subscribe({
      next: () => this.router.navigate(['/admin']),
      error: err => {
        this.cargando = false;
        this.clave = '';
        this.error = err?.status === 0
          ? 'No se pudo conectar con el servidor. Revisa que la API esté en marcha.'
          : err?.error?.message || 'No pudimos iniciar tu sesión.';
      }
    });
  }
}
