using Dapper;
using System.Collections.Generic;
using System.Data;
using System.Data.SqlClient;
using System.Linq;

namespace Data
{
    /// <summary>
    /// Acceso a datos del catálogo desde el panel administrativo: equipos y servicios (mano de obra),
    /// activos e inactivos.
    /// </summary>
    public class ProductoDA
    {
        private readonly string cnBD = "";
        private string sqlQuery = "";

        public ProductoDA(string cnBD)
        {
            this.cnBD = cnBD;
        }

        public List<Entity.ProductoBE> listarTodos()
        {
            sqlQuery = "usp_producto_admin_list";

            using (SqlConnection sqlCn = new SqlConnection(this.cnBD))
            {
                return sqlCn.Query<Entity.ProductoBE>(sqlQuery, commandType: CommandType.StoredProcedure).ToList();
            }
        }

        /// <returns>El id asignado al nuevo producto.</returns>
        public long registrar(Entity.ProductoBE producto)
        {
            sqlQuery = "usp_producto_insert";

            using (SqlConnection sqlCn = new SqlConnection(this.cnBD))
            {
                return sqlCn.ExecuteScalar<long>(sqlQuery, parametros(producto, false), commandType: CommandType.StoredProcedure);
            }
        }

        /// <returns>true si el producto existía y se actualizó.</returns>
        public bool actualizar(Entity.ProductoBE producto)
        {
            sqlQuery = "usp_producto_update";

            using (SqlConnection sqlCn = new SqlConnection(this.cnBD))
            {
                return sqlCn.ExecuteScalar<int>(sqlQuery, parametros(producto, true), commandType: CommandType.StoredProcedure) > 0;
            }
        }

        private static DynamicParameters parametros(Entity.ProductoBE producto, bool conId)
        {
            var p = new DynamicParameters();
            if (conId)
            {
                p.Add("id", producto.id);
            }
            p.Add("nombre", producto.nombre);
            p.Add("descripcion", producto.descripcion);
            p.Add("precio", producto.precio);
            p.Add("stock", producto.stock);
            p.Add("categoria", producto.categoria);
            p.Add("activo", producto.activo);
            p.Add("capacidad_btu", producto.capacidadBtu);
            p.Add("area_max_m2", producto.areaMaxM2);
            p.Add("tipo_servicio", producto.tipoServicio);
            return p;
        }
    }
}
