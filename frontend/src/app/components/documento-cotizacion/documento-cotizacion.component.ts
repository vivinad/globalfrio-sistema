import { Component, Input } from '@angular/core';
import { CotizacionResponse } from '../../models/cotizador.model';
import { ConfigService } from '../../services/config.service';

/**
 * Documento de la cotización (lo que se descarga en PDF, RF05).
 * Lo usan el cotizador (cliente) y el panel administrativo, así ambos ven el mismo documento.
 * Los estilos están en styles.css: .gf-cot-print (impresión) y .gf-doc (vista en pantalla del panel).
 */
@Component({
  selector: 'app-documento-cotizacion',
  templateUrl: './documento-cotizacion.component.html'
})
export class DocumentoCotizacionComponent {
  @Input({ required: true }) cotizacion!: CotizacionResponse;
  /** El panel muestra el estado y la nota interna; el documento del cliente no. */
  @Input() mostrarEstado = false;

  constructor(public configService: ConfigService) {}

  /** 987654321 → 987 654 321 */
  get celularVisible(): string {
    return (this.cotizacion.clienteCelular ?? '').replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3');
  }

  get nombreEstado(): string {
    switch (this.cotizacion.estado) {
      case 'APROBADA': return 'Aprobada';
      case 'RECHAZADA': return 'Rechazada';
      default: return 'Pendiente';
    }
  }
}
