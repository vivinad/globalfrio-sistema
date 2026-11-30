using AutoMapper;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using System.Collections.Generic;
using WebApiGlobalFrio.Seguridad;

namespace WebApiGlobalFrio.Controllers
{
    /// <summary>
    /// API del panel administrativo. Todas las rutas, salvo login, exigen el token de sesión.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    public class AdminController : ControllerBase
    {
        private readonly IConfiguration _configuration;
        private readonly string cnBD = "";
        private readonly IMapper mapper;
        private readonly TokenAdmin tokenAdmin;

        public AdminController(IConfiguration configuracion, IMapper mapper, TokenAdmin tokenAdmin)
        {
            this._configuration = configuracion;
            this.mapper = mapper;
            this.tokenAdmin = tokenAdmin;
            this.cnBD = this._configuration.GetConnectionString("cn_bd_globalfrio");
        }

        private Service.PanelSER panel() => new Service.PanelSER(this.cnBD, this.mapper);

        private string administrador => HttpContext.Items[AdminAutorizadoAttribute.USUARIO] as string;

        // ------------------------------------------------------------------ sesión

        /// <summary>Ingreso al panel: devuelve el token para las demás rutas.</summary>
        [HttpPost]
        [Route("login")]
        public ActionResult<DTO.LoginResponseDTO> login([FromBody] DTO.LoginRequestDTO request)
        {
            Entity.UsuarioAdminBE admin = new Service.AdminSER(this.cnBD).ingresar(request);
            return Ok(tokenAdmin.generar(admin));
        }

        // ------------------------------------------------------------------ cotizaciones

        /// <summary>Cotizaciones realizadas. Filtros opcionales: estado (PENDIENTE, APROBADA, RECHAZADA) y texto (código o zona).</summary>
        [HttpGet]
        [Route("cotizaciones")]
        [AdminAutorizado]
        public ActionResult<List<DTO.CotizacionResponseDTO>> getCotizaciones(string estado, string texto)
        {
            return Ok(panel().listarCotizaciones(estado, texto));
        }

        /// <summary>Documento de la cotización: cabecera, estado y líneas.</summary>
        [HttpGet]
        [Route("cotizaciones/{codigo}")]
        [AdminAutorizado]
        public ActionResult<DTO.CotizacionResponseDTO> getCotizacion(string codigo)
        {
            return Ok(panel().obtenerCotizacion(codigo));
        }

        /// <summary>Aprueba, rechaza o vuelve a pendiente una cotización.</summary>
        [HttpPut]
        [Route("cotizaciones/{codigo}/estado")]
        [AdminAutorizado]
        public ActionResult<DTO.CotizacionResponseDTO> putEstado(string codigo, [FromBody] DTO.CambioEstadoDTO cambio)
        {
            return Ok(panel().cambiarEstado(codigo, cambio, administrador));
        }

        /// <summary>Elimina definitivamente una cotización y sus líneas.</summary>
        [HttpDelete]
        [Route("cotizaciones/{codigo}")]
        [AdminAutorizado]
        public IActionResult deleteCotizacion(string codigo)
        {
            panel().eliminarCotizacion(codigo);
            return NoContent();
        }

        // ------------------------------------------------------------------ catálogo

        /// <summary>Equipos y servicios (mano de obra), activos e inactivos.</summary>
        [HttpGet]
        [Route("productos")]
        [AdminAutorizado]
        public ActionResult<List<DTO.ProductoAdminDTO>> getProductos()
        {
            return Ok(panel().listarProductos());
        }

        /// <summary>Agrega un equipo o un servicio al catálogo.</summary>
        [HttpPost]
        [Route("productos")]
        [AdminAutorizado]
        public ActionResult<DTO.ProductoAdminDTO> postProducto([FromBody] DTO.ProductoAdminDTO producto)
        {
            return StatusCode(StatusCodes.Status201Created, panel().registrarProducto(producto));
        }

        /// <summary>Cambia los datos de un equipo o servicio: precio, descripción, stock, activo, etc.</summary>
        [HttpPut]
        [Route("productos/{id}")]
        [AdminAutorizado]
        public ActionResult<DTO.ProductoAdminDTO> putProducto(long id, [FromBody] DTO.ProductoAdminDTO producto)
        {
            return Ok(panel().actualizarProducto(id, producto));
        }
    }
}
