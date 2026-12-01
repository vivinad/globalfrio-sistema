import { Component, HostListener, OnInit } from '@angular/core';
import { CotizacionResponse } from '../../../models/cotizador.model';
import { ESTADOS_COTIZACION, EstadoCotizacion } from '../../../models/admin.model';
import { AdminService } from '../../../services/admin.service';
import { ImpresionService } from '../../../services/impresion.service';

/**
 * Cotizaciones realizadas desde la página: resumen por estado, búsqueda, documento de cada una
 * y cambio de estado (pendiente, aprobada o rechazada).
 */
@Component({
  selector: 'app-admin-cotizaciones',
  templateUrl: './admin-cotizaciones.component.html',
  styleUrls: ['./admin-cotizaciones.component.css']
})
export class AdminCotizacionesComponent implements OnInit {
  readonly estados = ESTADOS_COTIZACION;

  cotizaciones: CotizacionResponse[] = [];
  filtroEstado: EstadoCotizacion | null = null;
  texto = '';
  cargando = false;
  error = '';

  /** Cotización abierta, con sus líneas. */
  seleccionada: CotizacionResponse | null = null;
  nuevoEstado: EstadoCotizacion = 'PENDIENTE';
  observacion = '';
  guardando = false;
  errorDetalle = '';
  mensaje = '';
  /** true cuando ya llegó el detalle (con o sin líneas) de la cotización abierta. */
  detalleCargado = false;

  /** Cotización que se pidió eliminar (espera confirmación). */
  porEliminar: CotizacionResponse | null = null;
  eliminando = false;
  errorEliminar = '';
  mensajeLista = '';

  constructor(private adminService: AdminService, private impresion: ImpresionService) {}

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.adminService.listarCotizaciones(null, '').subscribe({
      next: lista => {
        this.cotizaciones = lista;
        this.cargando = false;
      },
      error: err => {
        this.cargando = false;
        this.error = err?.error?.message || 'No se pudieron cargar las cotizaciones.';
      }
    });
  }

  // ------------------------------------------------------------ resumen y filtros

  contar(estado: EstadoCotizacion): number {
    return this.cotizaciones.filter(c => c.estado === estado).length;
  }

  get montoAprobado(): number {
    return this.cotizaciones.filter(c => c.estado === 'APROBADA').reduce((suma, c) => suma + c.total, 0);
  }

  get filtradas(): CotizacionResponse[] {
    const texto = this.texto.trim().toLowerCase();
    return this.cotizaciones.filter(c =>
      (!this.filtroEstado || c.estado === this.filtroEstado) &&
      (!texto || [c.codigo, c.tipoServicio, c.tipoCliente, c.zona,
                  `${c.clienteNombre ?? ''} ${c.clienteApellido ?? ''}`, c.clienteCelular]
        .some(v => (v ?? '').toLowerCase().includes(texto)))
    );
  }

  /** 987654321 → 987 654 321 */
  celular(c: CotizacionResponse): string {
    return (c.clienteCelular ?? '').replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3');
  }

  /** Chat de WhatsApp con el cliente, con un saludo que menciona su cotización. */
  enlaceWhatsapp(c: CotizacionResponse): string {
    const mensaje = `Hola ${c.clienteNombre ?? ''}, te escribimos de Global Frío por tu cotización ${c.codigo}.`;
    return `https://wa.me/51${c.clienteCelular}?text=${encodeURIComponent(mensaje)}`;
  }

  filtrar(estado: EstadoCotizacion | null): void {
    this.filtroEstado = this.filtroEstado === estado ? null : estado;
  }

  nombreEstado(estado: string | null | undefined): string {
    return this.estados.find(e => e.codigo === estado)?.nombre ?? 'Pendiente';
  }

  // ------------------------------------------------------------ documento

  abrir(c: CotizacionResponse): void {
    this.errorDetalle = '';
    this.mensaje = '';
    this.mensajeLista = '';
    this.detalleCargado = false;
    this.seleccionada = c;
    this.nuevoEstado = (c.estado as EstadoCotizacion) ?? 'PENDIENTE';
    this.observacion = c.observacion ?? '';
    // El listado no trae las líneas: se piden al abrir.
    this.adminService.obtenerCotizacion(c.codigo!).subscribe({
      next: completa => {
        if (this.seleccionada?.codigo === completa.codigo) {
          this.seleccionada = completa;
          this.detalleCargado = true;
        }
      },
      error: err => {
        this.detalleCargado = true;
        this.errorDetalle = err?.error?.message || 'No se pudo cargar el detalle.';
      }
    });
  }

  @HostListener('document:keydown.escape')
  cerrar(): void {
    if (this.porEliminar) {
      this.cancelarEliminar();
      return;
    }
    if (!this.guardando) {
      this.seleccionada = null;
    }
  }

  // ------------------------------------------------------------ eliminar

  pedirEliminar(c: CotizacionResponse): void {
    this.errorEliminar = '';
    this.porEliminar = c;
  }

  cancelarEliminar(): void {
    if (!this.eliminando) {
      this.porEliminar = null;
    }
  }

  confirmarEliminar(): void {
    const c = this.porEliminar;
    if (!c || this.eliminando) {
      return;
    }
    this.eliminando = true;
    this.errorEliminar = '';
    this.adminService.eliminarCotizacion(c.codigo!).subscribe({
      next: () => {
        this.eliminando = false;
        this.porEliminar = null;
        this.cotizaciones = this.cotizaciones.filter(x => x.codigo !== c.codigo);
        if (this.seleccionada?.codigo === c.codigo) {
          this.seleccionada = null;
        }
        this.mensajeLista = `Se eliminó la cotización ${c.codigo}.`;
      },
      error: err => {
        this.eliminando = false;
        this.errorEliminar = err?.error?.message || 'No se pudo eliminar la cotización.';
      }
    });
  }

  get hayCambios(): boolean {
    const s = this.seleccionada;
    return !!s && (s.estado !== this.nuevoEstado || (s.observacion ?? '') !== this.observacion.trim());
  }

  guardarEstado(): void {
    const s = this.seleccionada;
    if (!s || !this.hayCambios || this.guardando) {
      return;
    }
    this.guardando = true;
    this.errorDetalle = '';
    this.mensaje = '';
    this.adminService.cambiarEstado(s.codigo!, { estado: this.nuevoEstado, observacion: this.observacion.trim() || null }).subscribe({
      next: actualizada => {
        this.guardando = false;
        this.seleccionada = actualizada;
        this.observacion = actualizada.observacion ?? '';
        this.cotizaciones = this.cotizaciones.map(c => (c.codigo === actualizada.codigo ? { ...actualizada, lineas: [] } : c));
        this.mensaje = `Cotización marcada como ${this.nombreEstado(actualizada.estado).toLowerCase()}.`;
      },
      error: err => {
        this.guardando = false;
        this.errorDetalle = err?.error?.message || 'No se pudo cambiar el estado.';
      }
    });
  }

  descargarPdf(): void {
    const s = this.seleccionada;
    if (!s?.lineas?.length) {
      return;
    }
    this.impresion.imprimir(document.querySelector('app-admin-cotizaciones .gf-cot-print'), `Cotizacion-${s.codigo}`);
  }
}
