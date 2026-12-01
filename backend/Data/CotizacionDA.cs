using Dapper;
using System.Collections.Generic;
using System.Data;
using System.Data.SqlClient;
using System.Linq;

namespace Data
{
    /// <summary>
    /// Acceso a datos de las cotizaciones: registrar (RF04) y consultar (RF05).
    /// </summary>
    public class CotizacionDA
    {
        private readonly string cnBD = "";
        private string sqlQuery = "";

        public CotizacionDA(string cnBD)
        {
            this.cnBD = cnBD;
        }

        /// <summary>
        /// Guarda la cabecera y sus líneas en una sola transacción: si algo falla, no se guarda nada.
        /// Devuelve la cotización con el id, código y fecha que asignó la base de datos.
        /// </summary>
        public Entity.CotizacionBE registrar(Entity.CotizacionBE cotizacion)
        {
            using (SqlConnection sqlCn = new SqlConnection(this.cnBD))
            {
                sqlCn.Open();
                using (SqlTransaction tx = sqlCn.BeginTransaction())
                {
                    sqlQuery = "usp_cotizacion_insert";

                    var p = new DynamicParameters();
                    p.Add("tipo_servicio_id", cotizacion.tipoServicioId);
                    p.Add("tipo_cliente_id", cotizacion.tipoClienteId);
                    p.Add("zona_id", cotizacion.zonaId);
                    p.Add("area_m2", cotizacion.areaM2);
                    p.Add("btu_recomendado", cotizacion.btuRecomendado);
                    p.Add("subtotal_equipos", cotizacion.subtotalEquipos);
                    p.Add("subtotal_mano_obra", cotizacion.subtotalManoObra);
                    p.Add("costo_traslado", cotizacion.costoTraslado);
                    p.Add("total", cotizacion.total);
                    p.Add("cliente_nombre", cotizacion.clienteNombre);
                    p.Add("cliente_apellido", cotizacion.clienteApellido);
                    p.Add("cliente_celular", cotizacion.clienteCelular);
                    p.Add("acepta_datos", cotizacion.aceptaDatos);

                    var registrada = sqlCn.QueryFirst<Entity.CotizacionBE>(sqlQuery, p, tx, commandType: CommandType.StoredProcedure);
                    cotizacion.id = registrada.id;
                    cotizacion.codigo = registrada.codigo;
                    cotizacion.fecha = registrada.fecha;

                    sqlQuery = "usp_detalle_cotizacion_insert";
                    foreach (var detalle in cotizacion.detalles)
                    {
                        var pd = new DynamicParameters();
                        pd.Add("cotizacion_id", cotizacion.id);
                        pd.Add("producto_id", detalle.productoId);
                        pd.Add("cantidad", detalle.cantidad);
                        pd.Add("precio_unitario", detalle.precioUnitario);
                        pd.Add("subtotal", detalle.subtotal);
                        sqlCn.Execute(sqlQuery, pd, tx, commandType: CommandType.StoredProcedure);
                    }

                    // Un registro por servicio, con su zona y su traslado.
                    sqlQuery = "usp_cotizacion_servicio_insert";
                    foreach (var traslado in cotizacion.traslados)
                    {
                        var pt = new DynamicParameters();
                        pt.Add("cotizacion_id", cotizacion.id);
                        pt.Add("orden", traslado.orden);
                        pt.Add("tipo_servicio_id", traslado.tipoServicioId);
                        pt.Add("zona_id", traslado.zonaId);
                        pt.Add("area_m2", traslado.areaM2);
                        pt.Add("costo_traslado", traslado.costo);
                        pt.Add("area_cubierta_m2", traslado.areaCubiertaM2);
                        pt.Add("equipo_menor", traslado.equipoMenor);
                        sqlCn.Execute(sqlQuery, pt, tx, commandType: CommandType.StoredProcedure);
                    }

                    tx.Commit();
                }
            }
            return cotizacion;
        }

        /// <summary>
        /// Busca una cotización por su código, con sus líneas. Devuelve null si no existe.
        /// </summary>
        public Entity.CotizacionBE obtenerPorCodigo(string codigo)
        {
            sqlQuery = "usp_cotizacion_get";

            var p = new DynamicParameters();
            p.Add("codigo", codigo);

            using (SqlConnection sqlCn = new SqlConnection(this.cnBD))
            using (var resultado = sqlCn.QueryMultiple(sqlQuery, p, commandType: CommandType.StoredProcedure))
            {
                var cotizacion = resultado.ReadFirstOrDefault<Entity.CotizacionBE>();
                if (cotizacion == null)
                {
                    return null;
                }
                cotizacion.detalles = resultado.Read<Entity.DetalleCotizacionBE>().ToList();
                cotizacion.traslados = resultado.Read<Entity.TrasladoCotizacionBE>().ToList();
                return cotizacion;
            }
        }

        /// <summary>
        /// Panel administrativo: cotizaciones de la más reciente a la más antigua (sin sus líneas).
        /// estado y texto son filtros opcionales.
        /// </summary>
        public List<Entity.CotizacionBE> listar(string estado, string texto)
        {
            sqlQuery = "usp_cotizacion_admin_list";

            var p = new DynamicParameters();
            p.Add("estado", estado);
            p.Add("texto", texto);

            using (SqlConnection sqlCn = new SqlConnection(this.cnBD))
            {
                return sqlCn.Query<Entity.CotizacionBE>(sqlQuery, p, commandType: CommandType.StoredProcedure).ToList();
            }
        }

        /// <returns>true si la cotización existía y se eliminó (con sus líneas).</returns>
        public bool eliminar(string codigo)
        {
            sqlQuery = "usp_cotizacion_delete";

            var p = new DynamicParameters();
            p.Add("codigo", codigo);

            using (SqlConnection sqlCn = new SqlConnection(this.cnBD))
            {
                return sqlCn.ExecuteScalar<int>(sqlQuery, p, commandType: CommandType.StoredProcedure) > 0;
            }
        }

        /// <returns>true si la cotización existía y se actualizó.</returns>
        public bool cambiarEstado(string codigo, string estado, string observacion, string actualizadoPor)
        {
            sqlQuery = "usp_cotizacion_estado_update";

            var p = new DynamicParameters();
            p.Add("codigo", codigo);
            p.Add("estado", estado);
            p.Add("observacion", observacion);
            p.Add("actualizado_por", actualizadoPor);

            using (SqlConnection sqlCn = new SqlConnection(this.cnBD))
            {
                return sqlCn.ExecuteScalar<int>(sqlQuery, p, commandType: CommandType.StoredProcedure) > 0;
            }
        }
    }
}
