namespace Entity
{
    /// <summary>
    /// Usuario que entra al panel administrativo. Tabla usuario_admin.
    /// </summary>
    public class UsuarioAdminBE
    {
        public long id { get; set; }
        public string usuario { get; set; }
        public string nombre { get; set; }
        public string claveHash { get; set; }
        public bool activo { get; set; }
    }
}
