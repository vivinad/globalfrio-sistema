namespace DTO
{
    /// <summary>
    /// Traslado de un servicio de la cotización: a qué zona va y cuánto cuesta.
    /// </summary>
    public class TrasladoCotizacionDTO
    {
        public int orden { get; set; }
        public string servicio { get; set; }
        public string zona { get; set; }
        public decimal costo { get; set; }
    }
}
