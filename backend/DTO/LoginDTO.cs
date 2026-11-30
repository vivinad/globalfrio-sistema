using System;

namespace DTO
{
    /// <summary>
    /// Datos que envía la pantalla de ingreso del panel administrativo.
    /// </summary>
    public class LoginRequestDTO
    {
        public string usuario { get; set; }
        public string clave { get; set; }
    }

    /// <summary>
    /// Sesión del administrador: el token se envía en la cabecera Authorization: Bearer {token}.
    /// </summary>
    public class LoginResponseDTO
    {
        public string token { get; set; }
        public string usuario { get; set; }
        public string nombre { get; set; }
        public DateTime expira { get; set; }
    }
}
