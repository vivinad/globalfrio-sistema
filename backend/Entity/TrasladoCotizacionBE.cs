namespace Entity
{
    /// <summary>
    /// Un servicio de la cotización con su zona y su traslado. Tabla cotizacion_servicio.
    /// Cada servicio es una visita aparte, así que cada uno cobra su propio traslado.
    /// </summary>
    public class TrasladoCotizacionBE
    {
        public int orden { get; set; }
        public long tipoServicioId { get; set; }
        public long zonaId { get; set; }
        public string servicio { get; set; }   // nombre del tipo de servicio, para mostrar
        public string zona { get; set; }       // nombre de la zona, para mostrar
        public decimal? areaM2 { get; set; }
        public decimal costo { get; set; }
        public int? areaCubiertaM2 { get; set; }  // m² que enfrían los equipos elegidos (solo si no alcanzan)
        public bool equipoMenor { get; set; }     // el cliente confirmó equipos menores a lo que necesita el ambiente
    }
}
