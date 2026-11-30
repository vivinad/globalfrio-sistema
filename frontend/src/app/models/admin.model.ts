/** Modelos del panel administrativo (espejo de los DTO de /api/admin). */

export type EstadoCotizacion = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';

export const ESTADOS_COTIZACION: { codigo: EstadoCotizacion; nombre: string }[] = [
  { codigo: 'PENDIENTE', nombre: 'Pendiente' },
  { codigo: 'APROBADA', nombre: 'Aprobada' },
  { codigo: 'RECHAZADA', nombre: 'Rechazada' }
];

export interface SesionAdmin {
  token: string;
  usuario: string;
  nombre: string;
  expira: string;
}

export interface CambioEstado {
  estado: EstadoCotizacion;
  observacion: string | null;
}

export type CategoriaProducto = 'EQUIPO' | 'SERVICIO';

export interface ProductoAdmin {
  id: number;
  nombre: string;
  descripcion: string | null;
  precio: number;
  stock: number;
  categoria: CategoriaProducto;
  activo: boolean;
  capacidadBtu: number | null;
  areaMaxM2: number | null;
  tipoServicio: string | null;
}
