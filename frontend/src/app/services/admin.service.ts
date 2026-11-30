import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { CotizacionResponse } from '../models/cotizador.model';
import { CambioEstado, EstadoCotizacion, ProductoAdmin } from '../models/admin.model';

/**
 * AdminService — consume la API protegida /api/admin (el token lo agrega adminInterceptor).
 */
@Injectable({
  providedIn: 'root'
})
export class AdminService {
  private readonly baseUrl = `${environment.apiUrl}/admin`;

  constructor(private http: HttpClient) {}

  // ---------------------------------------------------------------- cotizaciones

  listarCotizaciones(estado: EstadoCotizacion | null, texto: string): Observable<CotizacionResponse[]> {
    let params = new HttpParams();
    if (estado) {
      params = params.set('estado', estado);
    }
    if (texto.trim()) {
      params = params.set('texto', texto.trim());
    }
    return this.http.get<CotizacionResponse[]>(`${this.baseUrl}/cotizaciones`, { params });
  }

  obtenerCotizacion(codigo: string): Observable<CotizacionResponse> {
    return this.http.get<CotizacionResponse>(`${this.baseUrl}/cotizaciones/${encodeURIComponent(codigo)}`);
  }

  cambiarEstado(codigo: string, cambio: CambioEstado): Observable<CotizacionResponse> {
    return this.http.put<CotizacionResponse>(`${this.baseUrl}/cotizaciones/${encodeURIComponent(codigo)}/estado`, cambio);
  }

  eliminarCotizacion(codigo: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/cotizaciones/${encodeURIComponent(codigo)}`);
  }

  // ---------------------------------------------------------------- catálogo

  listarProductos(): Observable<ProductoAdmin[]> {
    return this.http.get<ProductoAdmin[]>(`${this.baseUrl}/productos`);
  }

  registrarProducto(producto: ProductoAdmin): Observable<ProductoAdmin> {
    return this.http.post<ProductoAdmin>(`${this.baseUrl}/productos`, producto);
  }

  actualizarProducto(producto: ProductoAdmin): Observable<ProductoAdmin> {
    return this.http.put<ProductoAdmin>(`${this.baseUrl}/productos/${producto.id}`, producto);
  }
}
