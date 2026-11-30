import { Component, OnDestroy } from '@angular/core';
import { AdminAuthService } from '../../../services/admin-auth.service';
import { AmbienteService } from '../../../services/ambiente.service';

type Pestana = 'cotizaciones' | 'catalogo';

/**
 * Panel administrativo (/admin): cotizaciones realizadas y catálogo de precios y equipos.
 */
@Component({
  selector: 'app-admin-panel',
  templateUrl: './admin-panel.component.html',
  styleUrls: ['./admin-panel.component.css']
})
export class AdminPanelComponent implements OnDestroy {
  pestana: Pestana = 'cotizaciones';

  constructor(public auth: AdminAuthService, public ambienteService: AmbienteService) {}

  get nombre(): string {
    return this.auth.sesion?.nombre ?? '';
  }

  salir(): void {
    this.auth.salir();
  }

  /** Al salir del panel por cualquier camino (enlace, botón Atrás, logo…) la sesión se cierra. */
  ngOnDestroy(): void {
    this.auth.cerrar();
  }
}
