using Dapper;
using System.Data;
using System.Data.SqlClient;

namespace Data
{
    /// <summary>
    /// Acceso a datos de los usuarios del panel administrativo.
    /// </summary>
    public class AdminDA
    {
        private readonly string cnBD = "";
        private string sqlQuery = "";

        public AdminDA(string cnBD)
        {
            this.cnBD = cnBD;
        }

        /// <summary>Busca un usuario por su nombre de usuario. Devuelve null si no existe.</summary>
        public Entity.UsuarioAdminBE obtener(string usuario)
        {
            sqlQuery = "usp_admin_get";

            var p = new DynamicParameters();
            p.Add("usuario", usuario);

            using (SqlConnection sqlCn = new SqlConnection(this.cnBD))
            {
                return sqlCn.QueryFirstOrDefault<Entity.UsuarioAdminBE>(sqlQuery, p, commandType: CommandType.StoredProcedure);
            }
        }

        public int contar()
        {
            sqlQuery = "usp_admin_count";

            using (SqlConnection sqlCn = new SqlConnection(this.cnBD))
            {
                return sqlCn.ExecuteScalar<int>(sqlQuery, commandType: CommandType.StoredProcedure);
            }
        }

        public void registrar(Entity.UsuarioAdminBE admin)
        {
            sqlQuery = "usp_admin_insert";

            var p = new DynamicParameters();
            p.Add("usuario", admin.usuario);
            p.Add("nombre", admin.nombre);
            p.Add("clave_hash", admin.claveHash);

            using (SqlConnection sqlCn = new SqlConnection(this.cnBD))
            {
                sqlCn.Execute(sqlQuery, p, commandType: CommandType.StoredProcedure);
            }
        }
    }
}
