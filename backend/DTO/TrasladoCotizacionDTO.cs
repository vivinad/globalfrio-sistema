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
        public decimal? areaM2 { get; set; }
        public int? areaCubiertaM2 { get; set; }
        /// <summary>El cliente confirmó equipos que no alcanzan para el área del ambiente.</summary>
        public bool equipoMenor { get; set; }
    }
}
