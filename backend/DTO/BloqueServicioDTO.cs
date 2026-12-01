using System.Collections.Generic;

namespace DTO
{
    /// <summary>
    /// Un servicio dentro de una cotización que combina varios (p. ej. instalación + mantenimiento):
    /// su tipo, la zona a la que se va (cada servicio cobra su traslado), el área del ambiente
    /// (solo instalación) y los equipos o servicios elegidos. Si no trae zona, usa la de la cotización.
    /// </summary>
    public class BloqueServicioDTO
    {
        public string tipoServicio { get; set; }
        public long? zonaId { get; set; }
        public decimal? areaM2 { get; set; }
        public List<ItemCotizacionDTO> items { get; set; }
    }
}
