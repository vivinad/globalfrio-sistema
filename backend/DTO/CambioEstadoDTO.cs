namespace DTO
{
    /// <summary>
    /// Nuevo estado de una cotización (PENDIENTE, APROBADA o RECHAZADA) y una nota opcional.
    /// </summary>
    public class CambioEstadoDTO
    {
        public string estado { get; set; }
        public string observacion { get; set; }
    }
}
