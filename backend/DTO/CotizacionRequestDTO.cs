using System;
using System.Collections.Generic;

namespace DTO
{
    /// <summary>
    /// Datos que envía la página para calcular (RF03) o guardar (RF04) una cotización. Sin datos personales.
    /// Una cotización puede combinar varios servicios en la lista servicios (un bloque por tipo de servicio).
    /// Si servicios viene vacía, se usa un solo servicio con tipoServicio, areaM2 e items (forma anterior).
    /// </summary>
    public class CotizacionRequestDTO
    {
        public string tipoServicio { get; set; }
        public string tipoCliente { get; set; }
        public long zonaId { get; set; }
        public decimal? areaM2 { get; set; }
        public List<ItemCotizacionDTO> items { get; set; }
        public List<BloqueServicioDTO> servicios { get; set; }
    }
}
