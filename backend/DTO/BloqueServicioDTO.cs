using System.Collections.Generic;

namespace DTO
{
    /// <summary>
    /// Un servicio dentro de una cotización que combina varios (p. ej. instalación + mantenimiento):
    /// su tipo, el área del ambiente (solo instalación) y los equipos o servicios elegidos.
    /// </summary>
    public class BloqueServicioDTO
    {
        public string tipoServicio { get; set; }
        public decimal? areaM2 { get; set; }
        public List<ItemCotizacionDTO> items { get; set; }
    }
}
