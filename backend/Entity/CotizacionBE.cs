using System;
using System.Collections.Generic;

namespace Entity
{
    /// <summary>
    /// Cabecera de una cotización. Tabla cotizacion.
    /// </summary>
    public class CotizacionBE
    {
        public long id { get; set; }
        public string codigo { get; set; }
        public DateTime? fecha { get; set; }
        public long tipoServicioId { get; set; }
        public long tipoClienteId { get; set; }
        public long zonaId { get; set; }
        public string tipoServicio { get; set; }  // nombre, para mostrar
        public string tipoCliente { get; set; }   // nombre, para mostrar
        public decimal factorPrecio { get; set; }
        public string zona { get; set; }          // nombre, para mostrar
        public decimal? areaM2 { get; set; }
        public int? btuRecomendado { get; set; }
        public decimal subtotalEquipos { get; set; }
        public decimal subtotalManoObra { get; set; }
        public decimal costoTraslado { get; set; }
        public decimal total { get; set; }
        public string estado { get; set; }          // PENDIENTE | APROBADA | RECHAZADA
        public string observacion { get; set; }     // nota del administrador
        public DateTime? fechaEstado { get; set; }  // último cambio de estado
        public string actualizadoPor { get; set; }  // usuario administrador que hizo el cambio
        public string clienteNombre { get; set; }
        public string clienteApellido { get; set; }
        public string clienteCelular { get; set; }   // 9 dígitos, para comunicarse con el cliente
        public bool aceptaDatos { get; set; }         // consentimiento del cliente (se guarda la fecha en la BD)
        public bool equipoMenor { get; set; }        // algún servicio tiene equipos menores a lo recomendado (confirmado)
        public List<TrasladoCotizacionBE> traslados { get; set; } = new List<TrasladoCotizacionBE>();
        public List<DetalleCotizacionBE> detalles { get; set; } = new List<DetalleCotizacionBE>();
    }
}
