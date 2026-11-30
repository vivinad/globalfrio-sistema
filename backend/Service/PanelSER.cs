using AutoMapper;
using System;
using System.Collections.Generic;
using System.Linq;

namespace Service
{
    /// <summary>
    /// Lógica del panel administrativo: seguimiento de cotizaciones (estado y documento)
    /// y mantenimiento del catálogo (precios de mano de obra y equipos).
    /// </summary>
    public class PanelSER
    {
        public static readonly string[] ESTADOS = { "PENDIENTE", "APROBADA", "RECHAZADA" };
        private static readonly string[] TIPOS_SERVICIO = { "INSTALACION", "MANTENIMIENTO", "REPARACION" };
        private const string EQUIPO = "EQUIPO";
        private const string SERVICIO = "SERVICIO";
        private const decimal PRECIO_MAXIMO = 99_999_999.99m;  // NUMERIC(10,2)

        private Data.CotizacionDA objCotizacion;
        private Data.ProductoDA objProducto;
        private readonly string cnBD = "";
        private readonly IMapper mapper;

        public PanelSER(string cnBD, IMapper mapper)
        {
            this.cnBD = cnBD;
            this.mapper = mapper;
        }

        // ------------------------------------------------------------------ cotizaciones

        public List<DTO.CotizacionResponseDTO> listarCotizaciones(string estado, string texto)
        {
            string filtroEstado = string.IsNullOrWhiteSpace(estado) ? null : validarEstado(estado);
            string filtroTexto = string.IsNullOrWhiteSpace(texto) ? null : texto.Trim();

            objCotizacion = new Data.CotizacionDA(this.cnBD);
            return mapper.Map<List<DTO.CotizacionResponseDTO>>(objCotizacion.listar(filtroEstado, filtroTexto));
        }

        public DTO.CotizacionResponseDTO obtenerCotizacion(string codigo)
        {
            objCotizacion = new Data.CotizacionDA(this.cnBD);
            Entity.CotizacionBE cotizacion = objCotizacion.obtenerPorCodigo(codigo)
                ?? throw new NegocioException("No existe la cotización " + codigo, noEncontrado: true);
            return mapper.Map<DTO.CotizacionResponseDTO>(cotizacion);
        }

        public DTO.CotizacionResponseDTO cambiarEstado(string codigo, DTO.CambioEstadoDTO cambio, string administrador)
        {
            if (cambio == null)
            {
                throw new NegocioException("Indica el nuevo estado");
            }
            string estado = validarEstado(cambio.estado);
            string observacion = string.IsNullOrWhiteSpace(cambio.observacion) ? null : cambio.observacion.Trim();
            if (observacion != null && observacion.Length > 500)
            {
                throw new NegocioException("La observación no puede tener más de 500 caracteres");
            }

            objCotizacion = new Data.CotizacionDA(this.cnBD);
            if (!objCotizacion.cambiarEstado(codigo, estado, observacion, administrador))
            {
                throw new NegocioException("No existe la cotización " + codigo, noEncontrado: true);
            }
            return obtenerCotizacion(codigo);
        }

        /// <summary>Elimina definitivamente una cotización y sus líneas (por ejemplo, las de prueba).</summary>
        public void eliminarCotizacion(string codigo)
        {
            objCotizacion = new Data.CotizacionDA(this.cnBD);
            if (!objCotizacion.eliminar(codigo))
            {
                throw new NegocioException("No existe la cotización " + codigo, noEncontrado: true);
            }
        }

        private static string validarEstado(string estado)
        {
            string valor = (estado ?? "").Trim().ToUpperInvariant();
            if (!ESTADOS.Contains(valor))
            {
                throw new NegocioException("Estado no válido. Usa PENDIENTE, APROBADA o RECHAZADA");
            }
            return valor;
        }

        // ------------------------------------------------------------------ catálogo

        public List<DTO.ProductoAdminDTO> listarProductos()
        {
            objProducto = new Data.ProductoDA(this.cnBD);
            return mapper.Map<List<DTO.ProductoAdminDTO>>(objProducto.listarTodos());
        }

        public DTO.ProductoAdminDTO registrarProducto(DTO.ProductoAdminDTO producto)
        {
            Entity.ProductoBE be = validarProducto(producto);
            objProducto = new Data.ProductoDA(this.cnBD);
            be.id = objProducto.registrar(be);
            return mapper.Map<DTO.ProductoAdminDTO>(be);
        }

        public DTO.ProductoAdminDTO actualizarProducto(long id, DTO.ProductoAdminDTO producto)
        {
            Entity.ProductoBE be = validarProducto(producto);
            be.id = id;
            objProducto = new Data.ProductoDA(this.cnBD);
            if (!objProducto.actualizar(be))
            {
                throw new NegocioException("No existe el producto " + id, noEncontrado: true);
            }
            return mapper.Map<DTO.ProductoAdminDTO>(be);
        }

        /// <summary>
        /// Reglas del catálogo (las mismas que los CHECK de la tabla productos):
        /// un EQUIPO necesita capacidad y área máxima; un SERVICIO necesita su tipo de servicio.
        /// </summary>
        private static Entity.ProductoBE validarProducto(DTO.ProductoAdminDTO p)
        {
            if (p == null)
            {
                throw new NegocioException("No se recibieron los datos del producto");
            }

            string nombre = (p.nombre ?? "").Trim();
            string descripcion = string.IsNullOrWhiteSpace(p.descripcion) ? null : p.descripcion.Trim();
            string categoria = (p.categoria ?? "").Trim().ToUpperInvariant();

            if (nombre.Length == 0 || nombre.Length > 100)
            {
                throw new NegocioException("El nombre es obligatorio y puede tener hasta 100 caracteres");
            }
            if (descripcion != null && descripcion.Length > 255)
            {
                throw new NegocioException("La descripción puede tener hasta 255 caracteres");
            }
            if (p.precio <= 0 || p.precio > PRECIO_MAXIMO)
            {
                throw new NegocioException("El precio debe ser mayor a 0");
            }

            var be = new Entity.ProductoBE
            {
                nombre = nombre,
                descripcion = descripcion,
                precio = Math.Round(p.precio, 2, MidpointRounding.AwayFromZero),
                categoria = categoria,
                activo = p.activo,
                capacidadBtu = p.capacidadBtu
            };

            if (categoria == EQUIPO)
            {
                if (p.capacidadBtu == null || p.capacidadBtu <= 0)
                {
                    throw new NegocioException("Indica la capacidad del equipo en BTU/h");
                }
                if (p.areaMaxM2 == null || p.areaMaxM2 <= 0)
                {
                    throw new NegocioException("Indica el área máxima (m²) que cubre el equipo");
                }
                if (p.stock < 0)
                {
                    throw new NegocioException("El stock no puede ser negativo");
                }
                be.areaMaxM2 = p.areaMaxM2;
                be.stock = p.stock;
                be.tipoServicio = null;
            }
            else if (categoria == SERVICIO)
            {
                string tipo = (p.tipoServicio ?? "").Trim().ToUpperInvariant();
                if (!TIPOS_SERVICIO.Contains(tipo))
                {
                    throw new NegocioException("Elige el tipo de servicio: instalación, mantenimiento o reparación");
                }
                if (p.capacidadBtu != null && p.capacidadBtu <= 0)
                {
                    throw new NegocioException("La capacidad debe ser mayor a 0 (o déjala vacía si aplica a cualquier equipo)");
                }
                be.areaMaxM2 = null;
                be.stock = 0;
                be.tipoServicio = tipo;
            }
            else
            {
                throw new NegocioException("La categoría debe ser EQUIPO o SERVICIO");
            }

            return be;
        }
    }
}
