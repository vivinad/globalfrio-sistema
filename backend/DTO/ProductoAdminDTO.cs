namespace DTO
{
    /// <summary>
    /// Equipo o servicio (mano de obra) tal como lo ve y edita el panel administrativo.
    /// </summary>
    public class ProductoAdminDTO
    {
        public long id { get; set; }
        public string nombre { get; set; }
        public string descripcion { get; set; }
        public decimal precio { get; set; }
        public int stock { get; set; }
        public string categoria { get; set; }     // EQUIPO | SERVICIO
        public bool activo { get; set; }
        public int? capacidadBtu { get; set; }
        public int? areaMaxM2 { get; set; }       // solo equipos
        public string tipoServicio { get; set; }  // solo servicios: INSTALACION | MANTENIMIENTO | REPARACION
    }
}
