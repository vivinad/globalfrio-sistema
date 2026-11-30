/* =====================================================================
   Global Frío - Panel administrativo
   Script de ACTUALIZACIÓN (SQL Server). Se puede ejecutar varias veces:
   solo agrega lo que falta y no borra datos.
   ---------------------------------------------------------------------
   Agrega lo que necesita el panel de administración:
     1. Estados de la cotización: PENDIENTE, APROBADA o RECHAZADA,
        con observación, fecha del último cambio y quién lo hizo.
     2. Tabla usuario_admin: usuarios que entran al panel. La clave se
        guarda cifrada (PBKDF2); el primer usuario lo crea la API al
        iniciar con los datos de appsettings.json (Admin:UsuarioInicial).
     3. Procedimientos para listar cotizaciones, cambiar su estado y
        administrar el catálogo (precios de mano de obra y equipos).

   La API (backend/WebApiGlobalFrio) ejecuta este script cada vez que
   inicia, después de BD_GLOBALFRIO.sql. También se puede ejecutar en
   SSMS con F5.
   ===================================================================== */

USE globalfrio_db;
GO

/* ===================== 1. ESTADOS DE LA COTIZACIÓN ===================== */
-- Bases creadas con la versión anterior: GENERADA/CONTACTADO pasan a PENDIENTE,
-- ACEPTADA a APROBADA y DESCARTADA a RECHAZADA.
IF EXISTS (SELECT 1 FROM sys.check_constraints
           WHERE name = 'ck_cotizacion_estado' AND definition LIKE '%GENERADA%')
BEGIN
    ALTER TABLE cotizacion DROP CONSTRAINT ck_cotizacion_estado;
    ALTER TABLE cotizacion DROP CONSTRAINT df_cotizacion_estado;

    UPDATE cotizacion
    SET estado = CASE estado WHEN 'ACEPTADA'   THEN 'APROBADA'
                             WHEN 'DESCARTADA' THEN 'RECHAZADA'
                             ELSE 'PENDIENTE' END;

    ALTER TABLE cotizacion ADD CONSTRAINT df_cotizacion_estado DEFAULT 'PENDIENTE' FOR estado;
    ALTER TABLE cotizacion ADD CONSTRAINT ck_cotizacion_estado CHECK (estado IN ('PENDIENTE','APROBADA','RECHAZADA'));
END
GO

IF COL_LENGTH('cotizacion', 'observacion') IS NULL
    ALTER TABLE cotizacion ADD observacion VARCHAR(500) NULL;      -- nota del administrador al cambiar el estado
GO
IF COL_LENGTH('cotizacion', 'fecha_estado') IS NULL
    ALTER TABLE cotizacion ADD fecha_estado DATETIME2 NULL;        -- cuándo se cambió el estado por última vez
GO
IF COL_LENGTH('cotizacion', 'actualizado_por') IS NULL
    ALTER TABLE cotizacion ADD actualizado_por VARCHAR(50) NULL;   -- usuario administrador que lo cambió
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'ix_cotizacion_estado')
    CREATE INDEX ix_cotizacion_estado ON cotizacion (estado, fecha);
GO

/* ===================== 2. USUARIOS ADMINISTRADORES ===================== */
IF OBJECT_ID(N'usuario_admin', N'U') IS NULL
CREATE TABLE usuario_admin (
    id             BIGINT IDENTITY(1,1) NOT NULL,
    usuario        VARCHAR(50)          NOT NULL,
    nombre         VARCHAR(100)         NOT NULL,
    clave_hash     VARCHAR(200)         NOT NULL,   -- PBKDF2-SHA256: iteraciones.sal.hash (nunca la clave en texto)
    activo         BIT                  NOT NULL CONSTRAINT df_usuario_admin_activo DEFAULT 1,
    fecha_creacion DATETIME2            NOT NULL CONSTRAINT df_usuario_admin_fecha DEFAULT SYSDATETIME(),
    CONSTRAINT pk_usuario_admin PRIMARY KEY (id),
    CONSTRAINT uq_usuario_admin_usuario UNIQUE (usuario)
);
GO

/* ===================== 3. PROCEDIMIENTOS ===================== */

/* ---------- Usuarios administradores ---------- */
CREATE OR ALTER PROCEDURE usp_admin_get @usuario VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT id, usuario, nombre, clave_hash AS claveHash, activo
    FROM usuario_admin WHERE usuario = @usuario;
END
GO

CREATE OR ALTER PROCEDURE usp_admin_count
AS
BEGIN
    SET NOCOUNT ON;
    SELECT COUNT(*) FROM usuario_admin;
END
GO

CREATE OR ALTER PROCEDURE usp_admin_insert
    @usuario    VARCHAR(50),
    @nombre     VARCHAR(100),
    @clave_hash VARCHAR(200)
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO usuario_admin (usuario, nombre, clave_hash) VALUES (@usuario, @nombre, @clave_hash);
END
GO

/* ---------- Cotizaciones ---------- */
-- Nombre de los servicios de una cotización, p. ej. "Instalación + Mantenimiento".
-- Una cotización puede combinar varios servicios; los equipos cuentan como instalación.
-- Si no tiene líneas, usa el tipo de servicio de la cabecera.
CREATE OR ALTER FUNCTION fn_cotizacion_servicios (@cotizacion_id BIGINT)
RETURNS VARCHAR(200)
AS
BEGIN
    DECLARE @nombres VARCHAR(200);
    SELECT @nombres = STRING_AGG(x.nombre, ' + ') WITHIN GROUP (ORDER BY x.id)
    FROM (SELECT DISTINCT t.id, t.nombre
          FROM detalle_cotizacion d
          INNER JOIN productos p ON p.id = d.producto_id
          INNER JOIN tipo_servicio t
                  ON t.id = COALESCE(p.tipo_servicio_id,
                                     CASE WHEN p.categoria = 'EQUIPO'
                                          THEN (SELECT id FROM tipo_servicio WHERE codigo = 'INSTALACION') END)
          WHERE d.cotizacion_id = @cotizacion_id) x;

    RETURN COALESCE(@nombres, (SELECT ts.nombre FROM cotizacion c
                               INNER JOIN tipo_servicio ts ON ts.id = c.tipo_servicio_id
                               WHERE c.id = @cotizacion_id));
END
GO

-- Consulta pública (RF05) y detalle del panel: cabecera con su estado y sus líneas.
CREATE OR ALTER PROCEDURE usp_cotizacion_get @codigo VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT c.id, c.codigo, c.fecha, dbo.fn_cotizacion_servicios(c.id) AS tipoServicio, tc.nombre AS tipoCliente,
           tc.factor_precio AS factorPrecio, z.nombre AS zona, c.area_m2 AS areaM2,
           c.btu_recomendado AS btuRecomendado, c.subtotal_equipos AS subtotalEquipos,
           c.subtotal_mano_obra AS subtotalManoObra, c.costo_traslado AS costoTraslado, c.total,
           c.estado, c.observacion, c.fecha_estado AS fechaEstado, c.actualizado_por AS actualizadoPor
    FROM cotizacion c
    INNER JOIN tipo_servicio ts ON ts.id = c.tipo_servicio_id
    INNER JOIN tipo_cliente  tc ON tc.id = c.tipo_cliente_id
    INNER JOIN zona          z  ON z.id  = c.zona_id
    WHERE c.codigo = @codigo;

    SELECT d.producto_id AS productoId, p.nombre, p.categoria, d.cantidad,
           d.precio_unitario AS precioUnitario, d.subtotal
    FROM detalle_cotizacion d
    INNER JOIN cotizacion c ON c.id = d.cotizacion_id
    INNER JOIN productos  p ON p.id = d.producto_id
    WHERE c.codigo = @codigo
    ORDER BY d.id;
END
GO

-- Listado del panel, de la más reciente a la más antigua. Filtros opcionales: estado y texto (código o zona).
CREATE OR ALTER PROCEDURE usp_cotizacion_admin_list
    @estado VARCHAR(15) = NULL,
    @texto  VARCHAR(60) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT c.id, c.codigo, c.fecha, dbo.fn_cotizacion_servicios(c.id) AS tipoServicio, tc.nombre AS tipoCliente,
           tc.factor_precio AS factorPrecio, z.nombre AS zona, c.area_m2 AS areaM2,
           c.btu_recomendado AS btuRecomendado, c.subtotal_equipos AS subtotalEquipos,
           c.subtotal_mano_obra AS subtotalManoObra, c.costo_traslado AS costoTraslado, c.total,
           c.estado, c.observacion, c.fecha_estado AS fechaEstado, c.actualizado_por AS actualizadoPor
    FROM cotizacion c
    INNER JOIN tipo_servicio ts ON ts.id = c.tipo_servicio_id
    INNER JOIN tipo_cliente  tc ON tc.id = c.tipo_cliente_id
    INNER JOIN zona          z  ON z.id  = c.zona_id
    WHERE (@estado IS NULL OR c.estado = @estado)
      AND (@texto IS NULL OR c.codigo LIKE '%' + @texto + '%' OR z.nombre LIKE '%' + @texto + '%')
    ORDER BY c.fecha DESC, c.id DESC;
END
GO

-- Cambia el estado de una cotización. Devuelve la cantidad de filas actualizadas (0 si no existe).
CREATE OR ALTER PROCEDURE usp_cotizacion_estado_update
    @codigo          VARCHAR(20),
    @estado          VARCHAR(15),
    @observacion     VARCHAR(500) = NULL,
    @actualizado_por VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE cotizacion
    SET estado = @estado, observacion = @observacion,
        fecha_estado = SYSDATETIME(), actualizado_por = @actualizado_por
    WHERE codigo = @codigo;
    SELECT @@ROWCOUNT;
END
GO

-- Elimina una cotización y sus líneas (ON DELETE CASCADE). Devuelve 1 si existía, 0 si no.
CREATE OR ALTER PROCEDURE usp_cotizacion_delete @codigo VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM cotizacion WHERE codigo = @codigo;
    SELECT @@ROWCOUNT;
END
GO

/* ---------- Catálogo: equipos y servicios (mano de obra) ---------- */
-- Todos los productos, activos e inactivos, para el panel.
CREATE OR ALTER PROCEDURE usp_producto_admin_list
AS
BEGIN
    SET NOCOUNT ON;
    SELECT p.id, p.nombre, p.descripcion, p.precio, p.stock, p.categoria, p.activo,
           p.capacidad_btu AS capacidadBtu, p.area_max_m2 AS areaMaxM2, t.codigo AS tipoServicio
    FROM productos p
    LEFT JOIN tipo_servicio t ON t.id = p.tipo_servicio_id
    ORDER BY p.categoria, t.id, p.capacidad_btu, p.precio;
END
GO

CREATE OR ALTER PROCEDURE usp_producto_insert
    @nombre        VARCHAR(100),
    @descripcion   VARCHAR(255) = NULL,
    @precio        NUMERIC(10,2),
    @stock         INT,
    @categoria     VARCHAR(50),
    @activo        BIT,
    @capacidad_btu INT = NULL,
    @area_max_m2   INT = NULL,
    @tipo_servicio VARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO productos (nombre, descripcion, precio, stock, categoria, activo, capacidad_btu, area_max_m2, tipo_servicio_id)
    VALUES (@nombre, @descripcion, @precio, @stock, @categoria, @activo, @capacidad_btu, @area_max_m2,
            (SELECT id FROM tipo_servicio WHERE codigo = @tipo_servicio));
    SELECT CAST(SCOPE_IDENTITY() AS BIGINT);
END
GO

-- Devuelve la cantidad de filas actualizadas (0 si no existe).
CREATE OR ALTER PROCEDURE usp_producto_update
    @id            BIGINT,
    @nombre        VARCHAR(100),
    @descripcion   VARCHAR(255) = NULL,
    @precio        NUMERIC(10,2),
    @stock         INT,
    @categoria     VARCHAR(50),
    @activo        BIT,
    @capacidad_btu INT = NULL,
    @area_max_m2   INT = NULL,
    @tipo_servicio VARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE productos
    SET nombre = @nombre, descripcion = @descripcion, precio = @precio, stock = @stock,
        categoria = @categoria, activo = @activo, capacidad_btu = @capacidad_btu, area_max_m2 = @area_max_m2,
        tipo_servicio_id = (SELECT id FROM tipo_servicio WHERE codigo = @tipo_servicio)
    WHERE id = @id;
    SELECT @@ROWCOUNT;
END
GO

PRINT 'LISTO: panel administrativo preparado en globalfrio_db.';
