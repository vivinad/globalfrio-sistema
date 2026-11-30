using Microsoft.Extensions.Configuration;
using System;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace WebApiGlobalFrio.Seguridad
{
    /// <summary>
    /// Genera y valida el token de sesión del panel administrativo: un JWT firmado con HMAC-SHA256 (HS256).
    /// La clave de firma sale de Admin:ClaveToken en appsettings.json; si está vacía se genera una al azar
    /// al iniciar la API (en ese caso las sesiones se cierran cuando la API se reinicia).
    /// </summary>
    public class TokenAdmin
    {
        private readonly byte[] clave;
        private readonly TimeSpan duracion;

        public TokenAdmin(IConfiguration configuracion)
        {
            string claveConfigurada = configuracion["Admin:ClaveToken"];
            clave = string.IsNullOrWhiteSpace(claveConfigurada)
                ? RandomNumberGenerator.GetBytes(32)
                : Encoding.UTF8.GetBytes(claveConfigurada);
            duracion = TimeSpan.FromHours(configuracion.GetValue("Admin:HorasSesion", 8));
        }

        public DTO.LoginResponseDTO generar(Entity.UsuarioAdminBE admin)
        {
            DateTime expira = DateTime.UtcNow.Add(duracion);
            string cabecera = base64Url(Encoding.UTF8.GetBytes("{\"alg\":\"HS256\",\"typ\":\"JWT\"}"));
            string datos = base64Url(JsonSerializer.SerializeToUtf8Bytes(new Datos
            {
                sub = admin.usuario,
                name = admin.nombre,
                exp = new DateTimeOffset(expira).ToUnixTimeSeconds()
            }));
            string firma = base64Url(firmar(cabecera + "." + datos));

            return new DTO.LoginResponseDTO
            {
                token = cabecera + "." + datos + "." + firma,
                usuario = admin.usuario,
                nombre = admin.nombre,
                expira = expira
            };
        }

        /// <returns>El usuario del token si la firma es correcta y no venció; null en cualquier otro caso.</returns>
        public string validar(string token)
        {
            if (string.IsNullOrEmpty(token))
            {
                return null;
            }
            string[] partes = token.Split('.');
            if (partes.Length != 3)
            {
                return null;
            }

            try
            {
                byte[] esperada = firmar(partes[0] + "." + partes[1]);
                if (!CryptographicOperations.FixedTimeEquals(esperada, desdeBase64Url(partes[2])))
                {
                    return null;
                }
                Datos datos = JsonSerializer.Deserialize<Datos>(desdeBase64Url(partes[1]));
                if (datos == null || datos.exp < DateTimeOffset.UtcNow.ToUnixTimeSeconds())
                {
                    return null;
                }
                return datos.sub;
            }
            catch (Exception ex) when (ex is FormatException || ex is JsonException)
            {
                return null;
            }
        }

        private byte[] firmar(string texto)
        {
            using (var hmac = new HMACSHA256(clave))
            {
                return hmac.ComputeHash(Encoding.UTF8.GetBytes(texto));
            }
        }

        private static string base64Url(byte[] bytes) =>
            Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

        private static byte[] desdeBase64Url(string texto)
        {
            string b64 = texto.Replace('-', '+').Replace('_', '/');
            return Convert.FromBase64String(b64.PadRight(b64.Length + (4 - b64.Length % 4) % 4, '='));
        }

        /// <summary>Contenido del token (nombres estándar de JWT).</summary>
        private class Datos
        {
            public string sub { get; set; }
            public string name { get; set; }
            public long exp { get; set; }
        }
    }
}
