import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { CotizadorService } from '../../services/cotizador.service';
import { ConfigService } from '../../services/config.service';
import { CotizadorModalService } from '../../services/cotizador-modal.service';
import { ImpresionService } from '../../services/impresion.service';
import {
  CatalogoCotizador,
  CotizacionRequest,
  CotizacionResponse,
  ItemCotizacion,
  OpcionCotizador,
  ProductoCotizador,
  RecomendacionEquipo
} from '../../models/cotizador.model';

/** Un servicio sumado a la cotización, con lo que se eligió en el paso de detalles (para poder modificarlo). */
interface BloqueCotizado {
  tipoServicio: OpcionCotizador;
  zonaId: number;
  areaM2: number | null;
  recomendacion: RecomendacionEquipo | null;
  equipoId: number | null;
  cantidadEquipos: number;
  confirmaEquipoMenor: boolean;
  capacidadBtu: number | null;
  servicios: ProductoCotizador[];
  seleccionados: number[];
  items: ItemCotizacion[];
}

/**
 * Cotizador web en 5 pasos:
 * 1) datos del cliente (nombre, apellido y celular), 2) tipo de servicio, 3) tipo de lugar,
 * 4) equipo y/o servicios + zona, 5) precio estimado.
 * Se puede sumar otro servicio, incluso del mismo tipo; cada uno cobra el traslado de su zona.
 * El cliente puede descargar su cotización (PDF) y continuar por WhatsApp. No requiere crear una cuenta.
 * Se muestra como un modal aparte, que se abre con CotizadorModalService.
 */
@Component({
  selector: 'app-cotizador',
  templateUrl: './cotizador.component.html',
  styleUrls: ['./cotizador.component.css']
})
export class CotizadorComponent implements OnInit, OnDestroy {
  readonly pasos = ['Tus datos', 'Servicio', 'Lugar', 'Detalles', 'Precio'];
  /** Servicios que puede tener una cotización (el backend valida lo mismo). */
  readonly maxServicios = 5;
  readonly capacidades = [12000, 18000, 24000];

  paso = 1;
  cargando = false;
  error = '';

  // Paso 1: datos para que la empresa se comunique con el cliente
  clienteNombre = '';
  clienteApellido = '';
  clienteCelular = '';
  /** Consentimiento para usar los datos de contacto (Ley N.° 29733). Obligatorio para continuar. */
  aceptaDatos = false;
  /** Se marcan los campos con error recién cuando intenta continuar. */
  datosIntentados = false;

  catalogo: CatalogoCotizador | null = null;
  tipoServicio: OpcionCotizador | null = null;
  tipoCliente: OpcionCotizador | null = null;
  zonaId: number | null = null;

  // Instalación: área → equipo recomendado
  areaM2: number | null = null;
  recomendacion: RecomendacionEquipo | null = null;
  /** Aviso en modal cuando ningún equipo cubre el área (ambientes grandes): lleva a WhatsApp. */
  avisoAreaGrande: string | null = null;
  /** Advertencia: los equipos elegidos no alcanzan para el área del ambiente. */
  avisoCapacidad = false;
  /** El cliente confirmó que quiere esos equipos aunque no alcancen (la cotización queda marcada). */
  confirmaEquipoMenor = false;
  equipoId: number | null = null;
  cantidadEquipos = 1;

  // Servicios disponibles para el tipo y la capacidad
  capacidadBtu: number | null = null;
  servicios: ProductoCotizador[] = [];
  seleccionados = new Set<number>();

  resultado: CotizacionResponse | null = null;
  guardada: CotizacionResponse | null = null;

  /**
   * Servicios ya sumados a la cotización (hasta maxServicios; el tipo puede repetirse).
   * El que se está editando en el paso 4 no está en esta lista hasta que se pulsa "Ver precio".
   */
  bloques: BloqueCotizado[] = [];
  /** Precio que se veía antes de pulsar "Agregar otro servicio" (para poder cancelar). */
  private resultadoAnterior: CotizacionResponse | null = null;
  private guardadaAnterior: CotizacionResponse | null = null;

  private suscripcion?: Subscription;

  constructor(
    private cotizadorService: CotizadorService,
    public configService: ConfigService,
    public cotizadorModal: CotizadorModalService,
    private impresion: ImpresionService
  ) {}

  ngOnInit(): void {
    // El catálogo se pide la primera vez que se abre el modal.
    this.suscripcion = this.cotizadorModal.visible$.subscribe(visible => {
      if (visible && !this.catalogo && !this.cargando) {
        this.cargarCatalogo();
      }
    });
  }

  ngOnDestroy(): void {
    this.suscripcion?.unsubscribe();
  }

  // ------------------------------------------------------------ modal

  cerrar(): void {
    this.cotizadorModal.cerrar();
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('gf-cot-modal')) {
      this.cerrar();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.avisoAreaGrande) {
      this.cerrarAvisoArea();
      return;
    }
    if (this.avisoCapacidad) {
      this.cerrarAvisoCapacidad();
      return;
    }
    if (this.cotizadorModal.visible) {
      this.cerrar();
    }
  }

  cargarCatalogo(): void {
    this.cargando = true;
    this.error = '';
    this.cotizadorService.obtenerCatalogo().subscribe({
      next: catalogo => {
        this.catalogo = catalogo;
        this.cargando = false;
      },
      error: () => this.mostrarError('No pudimos cargar el cotizador. Verifica que el servidor esté encendido.')
    });
  }

  // ------------------------------------------------------------ paso 1: datos del cliente

  get nombreValido(): boolean {
    return CotizadorComponent.esNombre(this.clienteNombre);
  }

  get apellidoValido(): boolean {
    return CotizadorComponent.esNombre(this.clienteApellido);
  }

  /** Celular peruano: 9 dígitos que empiezan con 9 (se aceptan espacios y el +51). */
  get celularValido(): boolean {
    return /^9\d{8}$/.test(this.celularLimpio);
  }

  get celularLimpio(): string {
    const digitos = this.clienteCelular.replace(/\D/g, '');
    return digitos.length === 11 && digitos.startsWith('51') ? digitos.slice(2) : digitos;
  }

  get datosValidos(): boolean {
    return this.nombreValido && this.apellidoValido && this.celularValido && this.aceptaDatos;
  }

  get nombreCompleto(): string {
    return `${this.clienteNombre.trim()} ${this.clienteApellido.trim()}`.trim();
  }

  continuarDatos(): void {
    this.datosIntentados = true;
    if (!this.datosValidos) {
      return;
    }
    this.error = '';
    this.paso = 2;
  }

  private static esNombre(texto: string): boolean {
    const t = texto.trim();
    return t.length >= 2 && t.length <= 60 && /^\p{L}[\p{L} .'-]*$/u.test(t);
  }

  // ------------------------------------------------------------ paso 2 y 3

  get esInstalacion(): boolean {
    return this.tipoServicio?.codigo === 'INSTALACION';
  }

  elegirServicio(opcion: OpcionCotizador): void {
    this.tipoServicio = opcion;
    this.limpiarBloque();
    if (this.agregandoServicio && this.tipoCliente) {
      // El tipo de lugar ya se eligió para el primer servicio; la zona queda propuesta y se puede cambiar.
      this.elegirCliente(this.tipoCliente);
      return;
    }
    this.resultado = null;
    this.guardada = null;
    this.paso = 3;
  }

  // ------------------------------------------------------------ varios servicios en una cotización

  /** true mientras se elige un servicio adicional para una cotización que ya tiene otros. */
  get agregandoServicio(): boolean {
    return this.bloques.length > 0;
  }

  /** Cuántas veces ya se sumó este tipo de servicio (se puede repetir, p. ej. dos instalaciones). */
  vecesAgregado(codigo: string): number {
    return this.bloques.filter(b => b.tipoServicio.codigo === codigo).length;
  }

  get puedeAgregarServicio(): boolean {
    return !!this.catalogo && this.bloques.length < this.maxServicios;
  }

  /** Paso 5 → paso 2: suma otro servicio a la misma cotización. */
  agregarOtroServicio(): void {
    this.resultadoAnterior = this.resultado;
    this.guardadaAnterior = this.guardada;
    this.tipoServicio = null;
    this.limpiarBloque();
    this.resultado = null;
    this.guardada = null;
    this.paso = 2;
  }

  /** Deja de agregar el servicio nuevo y vuelve al precio que ya tenía. */
  cancelarAgregar(): void {
    const ultimo = this.bloques[this.bloques.length - 1];
    if (!ultimo || !this.resultadoAnterior) {
      return;
    }
    this.restaurar(ultimo);
    this.resultado = this.resultadoAnterior;
    this.guardada = this.guardadaAnterior;
    this.error = '';
    this.paso = 5;
  }

  /** Quita un servicio que ya estaba sumado (desde el paso de detalles de otro servicio). */
  quitarBloque(bloque: BloqueCotizado): void {
    this.bloques = this.bloques.filter(b => b !== bloque);
    this.resultadoAnterior = null;
  }

  resumenBloque(bloque: BloqueCotizado): string {
    const n = bloque.items.length;
    return `${bloque.tipoServicio.nombre} · ${this.nombreZona(bloque.zonaId)} (${n} ${n === 1 ? 'ítem' : 'ítems'})`;
  }

  nombreZona(id: number | null): string {
    return this.catalogo?.zonas.find(z => z.id === id)?.nombre ?? '';
  }

  private fotoBloque(): BloqueCotizado {
    return {
      tipoServicio: this.tipoServicio!,
      zonaId: this.zonaId!,
      areaM2: this.esInstalacion ? this.areaM2 : null,
      recomendacion: this.recomendacion,
      equipoId: this.equipoId,
      cantidadEquipos: this.cantidadEquipos,
      confirmaEquipoMenor: this.confirmaEquipoMenor,
      capacidadBtu: this.capacidadBtu,
      servicios: this.servicios,
      seleccionados: [...this.seleccionados],
      items: this.items
    };
  }

  private restaurar(b: BloqueCotizado): void {
    this.tipoServicio = b.tipoServicio;
    this.zonaId = b.zonaId;
    this.areaM2 = b.areaM2;
    this.recomendacion = b.recomendacion;
    this.equipoId = b.equipoId;
    this.cantidadEquipos = b.cantidadEquipos;
    this.confirmaEquipoMenor = b.confirmaEquipoMenor;
    this.capacidadBtu = b.capacidadBtu;
    this.servicios = b.servicios;
    this.seleccionados = new Set(b.seleccionados);
  }

  elegirCliente(opcion: OpcionCotizador): void {
    this.tipoCliente = opcion;
    this.paso = 4;
    if (!this.esInstalacion && this.servicios.length === 0) {
      this.cambiarCapacidad(null);
    }
  }

  // ------------------------------------------------------------ paso 4

  recomendar(): void {
    if (!this.areaM2 || this.areaM2 <= 0) {
      this.error = 'Ingresa el tamaño del ambiente en m².';
      return;
    }
    this.error = '';
    this.cotizadorService.recomendarEquipo(this.areaM2).subscribe({
      next: rec => {
        this.recomendacion = rec;
        if (rec.equipo) {
          this.seleccionarEquipo(rec.equipo);
        } else {
          this.avisoAreaGrande = rec.mensaje;
        }
      },
      error: () => this.mostrarError('No pudimos calcular la recomendación.')
    });
  }

  cerrarAvisoArea(): void {
    this.avisoAreaGrande = null;
  }

  /** WhatsApp con el pedido de asesoría para un ambiente grande. */
  get enlaceWhatsappAreaGrande(): string {
    const mensaje =
      `Hola Global Frío, soy ${this.nombreCompleto}. Necesito ${(this.tipoServicio?.nombre ?? 'instalación').toLowerCase()} de aire acondicionado ` +
      `para un ambiente de ${this.areaM2} m² (${this.tipoCliente?.nombre ?? ''}). ` +
      '¿Me pueden asesorar o agendar una visita técnica?';
    return `https://wa.me/${this.configService.contacto.telefonoInternacional}?text=${encodeURIComponent(mensaje)}`;
  }

  seleccionarEquipo(equipo: ProductoCotizador): void {
    this.equipoId = equipo.id;
    this.confirmaEquipoMenor = false;
    this.cargarServicios(equipo.capacidadBtu, true);
    this.revisarCapacidad();
  }

  cambiarCantidad(cantidad: number): void {
    this.cantidadEquipos = cantidad;
    this.confirmaEquipoMenor = false;
    this.revisarCapacidad();
  }

  // ------------------------------------------------------------ regla: los equipos deben cubrir el ambiente

  get equipoElegido(): ProductoCotizador | null {
    return this.catalogo?.equipos.find(e => e.id === this.equipoId) ?? null;
  }

  /** m² que enfrían los equipos elegidos (área máxima del equipo × cantidad). */
  get areaCubierta(): number {
    return (this.equipoElegido?.areaMaxM2 ?? 0) * this.cantidadEquipos;
  }

  /** true si hay área y equipo, y los equipos no alcanzan para el ambiente. */
  get coberturaInsuficiente(): boolean {
    return this.esInstalacion && !!this.areaM2 && this.areaM2 > 0 && !!this.equipoElegido
      && this.areaCubierta < this.areaM2;
  }

  /** El equipo más pequeño que, solo, cubre el ambiente (null si ninguno alcanza). */
  get equipoParaArea(): ProductoCotizador | null {
    if (!this.catalogo || !this.areaM2) {
      return null;
    }
    return [...this.catalogo.equipos]
      .filter(e => (e.areaMaxM2 ?? 0) >= this.areaM2!)
      .sort((a, b) => (a.areaMaxM2 ?? 0) - (b.areaMaxM2 ?? 0))[0] ?? null;
  }

  /** Cuántos equipos como el elegido hacen falta para cubrir el ambiente. */
  get equiposNecesarios(): number {
    const area = this.equipoElegido?.areaMaxM2 ?? 0;
    return area > 0 && this.areaM2 ? Math.ceil(this.areaM2 / area) : 0;
  }

  /** Abre la advertencia si los equipos no alcanzan y el cliente todavía no lo confirmó. */
  private revisarCapacidad(): boolean {
    this.avisoCapacidad = this.coberturaInsuficiente && !this.confirmaEquipoMenor;
    return this.avisoCapacidad;
  }

  usarEquipoParaArea(): void {
    const equipo = this.equipoParaArea;
    this.avisoCapacidad = false;
    if (equipo) {
      this.cantidadEquipos = 1;
      this.seleccionarEquipo(equipo);
    }
  }

  llevarEquiposNecesarios(): void {
    this.cantidadEquipos = this.equiposNecesarios;
    this.confirmaEquipoMenor = false;
    this.avisoCapacidad = false;
  }

  confirmarEquipoMenor(): void {
    this.confirmaEquipoMenor = true;
    this.avisoCapacidad = false;
  }

  cerrarAvisoCapacidad(): void {
    this.avisoCapacidad = false;
  }

  get enlaceWhatsappCapacidad(): string {
    const mensaje =
      `Hola Global Frío, soy ${this.nombreCompleto}. Mi ambiente tiene ${this.areaM2} m² y quiero ` +
      `un equipo de ${this.equipoElegido?.capacidadBtu ?? ''} BTU. ¿Me pueden asesorar?`;
    return `https://wa.me/${this.configService.contacto.telefonoInternacional}?text=${encodeURIComponent(mensaje)}`;
  }

  cambiarCapacidad(btu: number | null): void {
    this.capacidadBtu = btu;
    this.cargarServicios(btu, false);
  }

  private cargarServicios(btu: number | null, seleccionarPrimero: boolean): void {
    if (!this.tipoServicio) {
      return;
    }
    this.cotizadorService.listarServicios(this.tipoServicio.codigo, btu).subscribe({
      next: servicios => {
        this.servicios = servicios;
        this.seleccionados.clear();
        if (seleccionarPrimero && servicios.length > 0) {
          this.seleccionados.add(servicios[0].id);
        }
      },
      error: () => this.mostrarError('No pudimos cargar los servicios.')
    });
  }

  alternarServicio(id: number): void {
    if (this.seleccionados.has(id)) {
      this.seleccionados.delete(id);
    } else {
      this.seleccionados.add(id);
    }
  }

  /** Precio que verá el cliente según su tipo de lugar (el cálculo final lo hace el backend). */
  precioServicio(servicio: ProductoCotizador): number {
    const factor = this.tipoCliente?.factorPrecio ?? 1;
    return Math.round(servicio.precio * factor * 100) / 100;
  }

  get items(): ItemCotizacion[] {
    const items: ItemCotizacion[] = [];
    if (this.esInstalacion && this.equipoId) {
      items.push({ productoId: this.equipoId, cantidad: this.cantidadEquipos });
    }
    this.seleccionados.forEach(id =>
      items.push({ productoId: id, cantidad: this.esInstalacion ? this.cantidadEquipos : 1 })
    );
    return items;
  }

  get puedeVerPrecio(): boolean {
    return !!this.zonaId && this.items.length > 0;
  }

  verPrecio(): void {
    if (!this.puedeVerPrecio || this.revisarCapacidad()) {
      return;
    }
    this.cargando = true;
    this.error = '';
    this.guardada = null;
    const bloque = this.fotoBloque();
    this.cotizadorService.calcular(this.armarSolicitud([...this.bloques, bloque])).subscribe({
      next: resultado => {
        // El servicio que se estaba editando ya forma parte de la cotización.
        this.bloques = [...this.bloques, bloque];
        this.resultadoAnterior = null;
        this.resultado = resultado;
        this.cargando = false;
        this.paso = 5;
      },
      error: err => this.mostrarError(err?.error?.message || 'No pudimos calcular el precio.')
    });
  }

  // ------------------------------------------------------------ paso 5

  descargarPdf(): void {
    this.asegurarGuardada(() => this.imprimir());
  }

  continuarWhatsapp(): void {
    if (this.guardada) {
      window.open(this.enlaceWhatsapp(this.guardada), '_blank', 'noopener');
      return;
    }
    // Se abre la pestaña de inmediato para que el navegador no la bloquee y se completa al guardar.
    const pestana = window.open('', '_blank');
    this.asegurarGuardada(guardada => {
      if (pestana) {
        pestana.location.href = this.enlaceWhatsapp(guardada);
      }
    }, () => pestana?.close());
  }

  /** Paso 5 → paso 4: vuelve a editar el último servicio sumado. */
  modificar(): void {
    const ultimo = this.bloques[this.bloques.length - 1];
    if (ultimo) {
      this.bloques = this.bloques.slice(0, -1);
      this.restaurar(ultimo);
    }
    this.paso = 4;
  }

  /** Empieza otra cotización. Conserva los datos del cliente (los puede cambiar en el paso 1). */
  nuevaCotizacion(): void {
    this.tipoServicio = null;
    this.tipoCliente = null;
    this.zonaId = null;
    this.bloques = [];
    this.resultadoAnterior = null;
    this.guardadaAnterior = null;
    this.reiniciarDetalles();
    this.paso = 1;
  }

  irAPaso(paso: number): void {
    if (paso >= this.paso) {
      return;
    }
    if (this.paso === 5) {
      // Desde el precio, volver atrás es modificar el último servicio sumado.
      this.modificar();
    }
    this.paso = paso;
  }

  enlaceWhatsapp(c: CotizacionResponse): string {
    const mensaje =
      `Hola Global Frío, soy ${this.nombreCompleto}. Quiero concretar mi cotización ${c.codigo}: ` +
      `${c.tipoServicio} para ${c.tipoCliente} en ${c.zona}. ` +
      `Total estimado: S/ ${c.total.toFixed(2)}.`;
    return `https://wa.me/${this.configService.contacto.telefonoInternacional}?text=${encodeURIComponent(mensaje)}`;
  }

  // ------------------------------------------------------------ apoyo

  private asegurarGuardada(siguiente: (c: CotizacionResponse) => void, alFallar?: () => void): void {
    if (this.guardada) {
      siguiente(this.guardada);
      return;
    }
    this.cargando = true;
    this.cotizadorService.guardar(this.armarSolicitud()).subscribe({
      next: guardada => {
        this.guardada = guardada;
        this.resultado = guardada;
        this.cargando = false;
        siguiente(guardada);
      },
      error: err => {
        alFallar?.();
        this.mostrarError(err?.error?.message || 'No pudimos guardar la cotización.');
      }
    });
  }

  private imprimir(): void {
    // Se espera un momento para que Angular dibuje el documento (*ngIf="guardada").
    setTimeout(() => this.impresion.imprimir(
      document.querySelector('app-cotizador .gf-cot-print'),
      `Cotizacion-${this.guardada?.codigo ?? 'GlobalFrio'}`
    ), 150);
  }

  /** Solicitud con todos los servicios sumados (por defecto, los que ya forman la cotización). */
  private armarSolicitud(bloques: BloqueCotizado[] = this.bloques): CotizacionRequest {
    return {
      clienteNombre: this.clienteNombre.trim(),
      clienteApellido: this.clienteApellido.trim(),
      clienteCelular: this.celularLimpio,
      aceptaDatos: this.aceptaDatos,
      tipoCliente: this.tipoCliente!.codigo,
      zonaId: bloques[0]?.zonaId ?? this.zonaId!,
      servicios: bloques.map(b => ({
        tipoServicio: b.tipoServicio.codigo, zonaId: b.zonaId, areaM2: b.areaM2, items: b.items,
        confirmaEquipoMenor: b.confirmaEquipoMenor
      }))
    };
  }

  private reiniciarDetalles(): void {
    this.limpiarBloque();
    this.resultado = null;
    this.guardada = null;
  }

  /** Limpia lo elegido en el paso 4 para el servicio actual (no toca lugar, zona ni otros servicios). */
  private limpiarBloque(): void {
    this.areaM2 = null;
    this.recomendacion = null;
    this.avisoAreaGrande = null;
    this.avisoCapacidad = false;
    this.confirmaEquipoMenor = false;
    this.equipoId = null;
    this.cantidadEquipos = 1;
    this.capacidadBtu = null;
    this.servicios = [];
    this.seleccionados = new Set<number>();
    this.error = '';
  }

  private mostrarError(mensaje: string): void {
    this.cargando = false;
    this.error = mensaje;
  }
}
