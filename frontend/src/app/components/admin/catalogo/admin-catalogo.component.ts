import { Component, HostListener, OnInit } from '@angular/core';
import { CategoriaProducto, ProductoAdmin } from '../../../models/admin.model';
import { AdminService } from '../../../services/admin.service';

/**
 * Catálogo del cotizador: precios de mano de obra (servicios) y equipos.
 * Los cambios se ven en el cotizador de la página en la siguiente cotización.
 */
@Component({
  selector: 'app-admin-catalogo',
  templateUrl: './admin-catalogo.component.html',
  styleUrls: ['./admin-catalogo.component.css']
})
export class AdminCatalogoComponent implements OnInit {
  readonly tiposServicio = [
    { codigo: 'INSTALACION', nombre: 'Instalación' },
    { codigo: 'MANTENIMIENTO', nombre: 'Mantenimiento' },
    { codigo: 'REPARACION', nombre: 'Reparación' }
  ];

  vista: CategoriaProducto = 'SERVICIO';
  filtroTipo: string | null = null;

  productos: ProductoAdmin[] = [];
  /** Precio que se está escribiendo en la tabla, por id de producto. */
  precios: Record<number, number | null> = {};
  guardandoId: number | null = null;
  cargando = false;
  error = '';
  mensaje = '';

  /** Producto abierto en el formulario (nuevo o para editar). */
  formulario: ProductoAdmin | null = null;
  guardandoFormulario = false;
  errorFormulario = '';

  constructor(private adminService: AdminService) {}

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.adminService.listarProductos().subscribe({
      next: lista => {
        this.productos = lista;
        this.precios = Object.fromEntries(lista.map(p => [p.id, p.precio]));
        this.cargando = false;
      },
      error: err => {
        this.cargando = false;
        this.error = err?.error?.message || 'No se pudo cargar el catálogo.';
      }
    });
  }

  // ------------------------------------------------------------ listas

  get servicios(): ProductoAdmin[] {
    return this.productos.filter(p => p.categoria === 'SERVICIO' && (!this.filtroTipo || p.tipoServicio === this.filtroTipo));
  }

  get equipos(): ProductoAdmin[] {
    return this.productos.filter(p => p.categoria === 'EQUIPO');
  }

  contarServicios(tipo: string | null): number {
    return this.productos.filter(p => p.categoria === 'SERVICIO' && (!tipo || p.tipoServicio === tipo)).length;
  }

  nombreTipo(codigo: string | null): string {
    return this.tiposServicio.find(t => t.codigo === codigo)?.nombre ?? '—';
  }

  // ------------------------------------------------------------ edición rápida en la tabla

  precioCambiado(p: ProductoAdmin): boolean {
    const nuevo = this.precios[p.id];
    return nuevo != null && Number(nuevo) !== p.precio;
  }

  precioValido(p: ProductoAdmin): boolean {
    const nuevo = this.precios[p.id];
    return nuevo != null && Number(nuevo) > 0;
  }

  guardarPrecio(p: ProductoAdmin): void {
    if (!this.precioCambiado(p) || !this.precioValido(p)) {
      return;
    }
    this.actualizar({ ...p, precio: Number(this.precios[p.id]) }, `Precio de "${p.nombre}" actualizado.`);
  }

  deshacerPrecio(p: ProductoAdmin): void {
    this.precios[p.id] = p.precio;
  }

  alternarActivo(p: ProductoAdmin): void {
    this.actualizar(
      { ...p, activo: !p.activo },
      `"${p.nombre}" ${p.activo ? 'ya no se muestra' : 'vuelve a mostrarse'} en el cotizador.`
    );
  }

  private actualizar(producto: ProductoAdmin, exito: string): void {
    this.guardandoId = producto.id;
    this.error = '';
    this.mensaje = '';
    this.adminService.actualizarProducto(producto).subscribe({
      next: guardado => {
        this.reemplazar(guardado);
        this.guardandoId = null;
        this.mensaje = exito;
      },
      error: err => {
        this.guardandoId = null;
        this.error = err?.error?.message || 'No se pudo guardar el cambio.';
      }
    });
  }

  private reemplazar(guardado: ProductoAdmin): void {
    const existe = this.productos.some(p => p.id === guardado.id);
    this.productos = existe
      ? this.productos.map(p => (p.id === guardado.id ? guardado : p))
      : [...this.productos, guardado];
    this.precios[guardado.id] = guardado.precio;
  }

  // ------------------------------------------------------------ formulario (agregar / editar)

  nuevo(categoria: CategoriaProducto): void {
    this.errorFormulario = '';
    this.formulario = {
      id: 0,
      nombre: '',
      descripcion: '',
      precio: null as unknown as number,
      stock: 0,
      categoria,
      activo: true,
      capacidadBtu: null,
      areaMaxM2: null,
      tipoServicio: categoria === 'SERVICIO' ? (this.filtroTipo ?? 'INSTALACION') : null
    };
  }

  editar(p: ProductoAdmin): void {
    this.errorFormulario = '';
    this.formulario = { ...p, precio: Number(this.precios[p.id] ?? p.precio) };
  }

  @HostListener('document:keydown.escape')
  cerrarFormulario(): void {
    if (!this.guardandoFormulario) {
      this.formulario = null;
    }
  }

  guardarFormulario(): void {
    const f = this.formulario;
    if (!f || this.guardandoFormulario) {
      return;
    }
    const esNuevo = f.id === 0;
    const datos: ProductoAdmin = {
      ...f,
      nombre: (f.nombre ?? '').trim(),
      descripcion: (f.descripcion ?? '').trim() || null,
      precio: Number(f.precio),
      stock: Number(f.stock) || 0,
      capacidadBtu: f.capacidadBtu ? Number(f.capacidadBtu) : null,
      areaMaxM2: f.areaMaxM2 ? Number(f.areaMaxM2) : null
    };

    this.guardandoFormulario = true;
    this.errorFormulario = '';
    const peticion = esNuevo ? this.adminService.registrarProducto(datos) : this.adminService.actualizarProducto(datos);
    peticion.subscribe({
      next: guardado => {
        this.reemplazar(guardado);
        this.guardandoFormulario = false;
        this.formulario = null;
        this.error = '';
        this.mensaje = esNuevo ? `"${guardado.nombre}" se agregó al catálogo.` : `"${guardado.nombre}" se actualizó.`;
      },
      error: err => {
        this.guardandoFormulario = false;
        this.errorFormulario = err?.error?.message || 'No se pudo guardar.';
      }
    });
  }
}
