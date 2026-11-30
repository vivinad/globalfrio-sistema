using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using System;
using System.IO;

namespace WebApiGlobalFrio
{
    public class Program
    {
        public static void Main(string[] args)
        {
            IHost host = CreateHostBuilder(args).Build();
            PrepararBaseDatos(host);
            host.Run();
        }

        public static IHostBuilder CreateHostBuilder(string[] args) =>
            Host.CreateDefaultBuilder(args)
                .ConfigureWebHostDefaults(webBuilder =>
                {
                    webBuilder.UseStartup<Startup>();
                });

        /// <summary>
        /// 1. Si en appsettings.json BaseDatos:CrearSiNoExiste es true y la base todavía no existe,
        ///    la crea con database/BD_GLOBALFRIO.sql (tablas, datos y procedimientos almacenados).
        /// 2. Aplica database/BD_GLOBALFRIO_ADMIN.sql (panel administrativo); solo agrega lo que falta.
        /// 3. Si no hay ningún administrador, crea el primero con Admin:UsuarioInicial y Admin:ClaveInicial.
        /// </summary>
        private static void PrepararBaseDatos(IHost host)
        {
            var configuracion = host.Services.GetRequiredService<IConfiguration>();
            var log = host.Services.GetRequiredService<ILogger<Program>>();

            try
            {
                string cnBD = configuracion.GetConnectionString("cn_bd_globalfrio");
                string carpeta = Path.Combine(AppContext.BaseDirectory, "database");
                var inicializador = new Data.InicializadorBD(cnBD);

                if (configuracion.GetValue<bool>("BaseDatos:CrearSiNoExiste"))
                {
                    bool creada = inicializador.crearSiNoExiste(Path.Combine(carpeta, "BD_GLOBALFRIO.sql"));
                    log.LogInformation(creada
                        ? "Base de datos globalfrio_db creada con sus tablas, datos y procedimientos."
                        : "Base de datos globalfrio_db encontrada.");
                }

                inicializador.aplicarActualizacion(Path.Combine(carpeta, "BD_GLOBALFRIO_ADMIN.sql"));

                bool adminCreado = new Service.AdminSER(cnBD).asegurarAdminInicial(
                    configuracion["Admin:UsuarioInicial"],
                    configuracion["Admin:NombreInicial"],
                    configuracion["Admin:ClaveInicial"]);
                if (adminCreado)
                {
                    log.LogWarning("Se creó el administrador inicial \"{usuario}\". Cambia su clave antes de publicar el sistema.",
                        configuracion["Admin:UsuarioInicial"]);
                }
            }
            catch (Exception ex)
            {
                log.LogError(ex, "No se pudo preparar la base de datos. Revisa la cadena de conexión en appsettings.json.");
            }
        }
    }
}
