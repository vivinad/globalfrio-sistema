/** Modelos del cotizador (espejo de los DTO del backend /api/cotizador). */

export interface OpcionCotizador {
  codigo: string;
  nombre: string;
  descripcion: string;
  factorPrecio: number | null;
}

export interface Zona {
  id: number;
  nombre: string;
  distritos: string;
  costoTraslado: number;
}

export interface ProductoCotizador {
  id: number;
  nombre: string;
  descripcion: string;
  precio: number;
  categoria: 'EQUIPO' | 'SERVICIO';
  capacidadBtu: number | null;
  areaMaxM2: number | null;
  tipoServicio: string | null;
}

export interface CatalogoCotizador {
  tiposServicio: OpcionCotizador[];
  tiposCliente: OpcionCotizador[];
  zonas: Zona[];
  equipos: ProductoCotizador[];
}

export interface RecomendacionEquipo {
  areaM2: number;
  equipo: ProductoCotizador | null;
  mensaje: string;
}

export interface ItemCotizacion {
  productoId: number;
  cantidad: number;
}

/** Un servicio dentro de la cotización (puede combinar varios, aunque se repita el tipo). Cada uno cobra el traslado de su zona. */
export interface BloqueServicio {
  tipoServicio: string;
  zonaId: number;
  areaM2: number | null;
  items: ItemCotizacion[];
  /** El cliente confirmó equipos que no alcanzan para el ambiente (sin esto, la API lo rechaza). */
  confirmaEquipoMenor: boolean;
}

export interface CotizacionRequest {
  /** Datos de contacto del cliente: obligatorios para guardar. */
  clienteNombre: string;
  clienteApellido: string;
  clienteCelular: string;
  /** El cliente aceptó que se usen sus datos para atender la cotización (Ley N.° 29733). */
  aceptaDatos: boolean;
  tipoCliente: string;
  /** Zona del primer servicio (cada servicio lleva la suya en servicios[].zonaId). */
  zonaId: number;
  servicios: BloqueServicio[];
}

export interface LineaCotizacion {
  productoId: number;
  nombre: string;
  categoria: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

/** Traslado de un servicio: cada servicio es una visita y cobra el traslado de su zona. */
export interface TrasladoCotizacion {
  orden: number;
  servicio: string;
  zona: string;
  costo: number;
  areaM2?: number | null;
  /** m² que enfrían los equipos elegidos; solo viene si no alcanzan. */
  areaCubiertaM2?: number | null;
  /** El cliente confirmó equipos menores a lo que necesita el ambiente. */
  equipoMenor?: boolean;
}

export interface CotizacionResponse {
  codigo: string | null;
  fecha: string | null;
  tipoServicio: string;
  tipoCliente: string;
  factorPrecio: number;
  zona: string;
  areaM2: number | null;
  btuRecomendado: number | null;
  lineas: LineaCotizacion[];
  subtotalEquipos: number;
  subtotalManoObra: number;
  /** Suma de los traslados. */
  costoTraslado: number;
  traslados: TrasladoCotizacion[];
  /** Algún servicio tiene equipos que no alcanzan para el ambiente (el cliente lo confirmó). */
  equipoMenor?: boolean;
  total: number;
  /** Datos del cliente: vienen al guardar y en el panel; la consulta pública no los muestra. */
  clienteNombre?: string | null;
  clienteApellido?: string | null;
  clienteCelular?: string | null;
  /** PENDIENTE | APROBADA | RECHAZADA (null mientras no se guarda). */
  estado?: string | null;
  /** Solo en el panel administrativo. */
  observacion?: string | null;
  fechaEstado?: string | null;
  actualizadoPor?: string | null;
}
