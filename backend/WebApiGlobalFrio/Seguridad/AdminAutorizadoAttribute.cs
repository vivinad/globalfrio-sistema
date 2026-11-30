using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace WebApiGlobalFrio.Seguridad
{
    /// <summary>
    /// Protege una ruta del panel administrativo: exige la cabecera Authorization: Bearer {token}
    /// con un token válido. Si falta o venció, responde 401 y la página vuelve a la pantalla de ingreso.
    /// El usuario del token queda en HttpContext.Items[USUARIO] para registrar quién hizo cada cambio.
    /// </summary>
    public class AdminAutorizadoAttribute : TypeFilterAttribute
    {
        public const string USUARIO = "adminUsuario";

        public AdminAutorizadoAttribute() : base(typeof(Filtro))
        {
        }

        private class Filtro : IAuthorizationFilter
        {
            private readonly TokenAdmin tokenAdmin;

            public Filtro(TokenAdmin tokenAdmin)
            {
                this.tokenAdmin = tokenAdmin;
            }

            public void OnAuthorization(AuthorizationFilterContext context)
            {
                string cabecera = context.HttpContext.Request.Headers.Authorization;
                string token = cabecera != null && cabecera.StartsWith("Bearer ") ? cabecera.Substring(7).Trim() : null;
                string usuario = tokenAdmin.validar(token);

                if (usuario == null)
                {
                    context.Result = new ObjectResult(new DTO.ErrorDTO
                    {
                        status = StatusCodes.Status401Unauthorized,
                        message = "Tu sesión venció. Vuelve a ingresar."
                    })
                    { StatusCode = StatusCodes.Status401Unauthorized };
                    return;
                }
                context.HttpContext.Items[USUARIO] = usuario;
            }
        }
    }
}
