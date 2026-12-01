using System;
using System.Collections.Generic;

namespace DTO
{
    /// <summary>
    /// Datos que envía la página para calcular (RF03) o guardar (RF04) una cotización.
    /// Al guardar se exigen el nombre, el apellido y el celular del cliente, para poder comunicarse con él.
    /// Una cotización puede combinar varios servicios en la lista servicios, aunque se repita el tipo;
    /// cada uno tiene su zona y cobra su traslado.
    /// Si servicios viene vacía, se usa un solo servicio con tipoServicio, areaM2 e items (forma anterior).
    /// </summary>
    public class CotizacionRequestDTO
    {
        public string clienteNombre { get; set; }
        public string clienteApellido { get; set; }
        public string clienteCelular { get; set; }
        /// <summary>El cliente aceptó que se usen sus datos para atender la cotización (Ley N.° 29733).</summary>
        public bool aceptaDatos { get; set; }
        public string tipoServicio { get; set; }
        public string tipoCliente { get; set; }
        public long zonaId { get; set; }
        public decimal? areaM2 { get; set; }
        public List<ItemCotizacionDTO> items { get; set; }
        public List<BloqueServicioDTO> servicios { get; set; }
    }
}
