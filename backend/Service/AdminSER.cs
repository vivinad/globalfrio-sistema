namespace Service
{
    /// <summary>
    /// Ingreso al panel administrativo y creación del primer administrador.
    /// </summary>
    public class AdminSER
    {
        private Data.AdminDA objData;
        private readonly string cnBD = "";

        public AdminSER(string cnBD)
        {
            this.cnBD = cnBD;
        }

        /// <summary>
        /// Verifica usuario y clave. Devuelve el administrador si son correctos.
        /// El mensaje de error es el mismo si falla el usuario o la clave, para no revelar qué usuarios existen.
        /// </summary>
        public Entity.UsuarioAdminBE ingresar(DTO.LoginRequestDTO request)
        {
            if (request == null || string.IsNullOrWhiteSpace(request.usuario) || string.IsNullOrEmpty(request.clave))
            {
                throw new NegocioException("Ingresa tu usuario y tu clave");
            }

            objData = new Data.AdminDA(this.cnBD);
            Entity.UsuarioAdminBE admin = objData.obtener(request.usuario.Trim());

            if (admin == null || !admin.activo || !ClaveSegura.verificar(request.clave, admin.claveHash))
            {
                throw new NegocioException("Usuario o clave incorrectos", noAutorizado: true);
            }
            return admin;
        }

        /// <summary>
        /// Si todavía no hay ningún administrador, crea el primero con los datos de appsettings.json.
        /// </summary>
        /// <returns>true si lo creó.</returns>
        public bool asegurarAdminInicial(string usuario, string nombre, string clave)
        {
            objData = new Data.AdminDA(this.cnBD);
            if (objData.contar() > 0 || string.IsNullOrWhiteSpace(usuario) || string.IsNullOrEmpty(clave))
            {
                return false;
            }

            objData.registrar(new Entity.UsuarioAdminBE
            {
                usuario = usuario.Trim(),
                nombre = string.IsNullOrWhiteSpace(nombre) ? usuario.Trim() : nombre.Trim(),
                claveHash = ClaveSegura.cifrar(clave)
            });
            return true;
        }
    }
}
