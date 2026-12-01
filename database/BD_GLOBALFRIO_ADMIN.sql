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
     4. Datos del cliente (nombre, apellido y celular) en cada cotización,
        y la tabla cotizacion_servicio: cada servicio de la cotización con
        su zona y su propio traslado (cada servicio es una visita aparte).
     5. Marca de equipo menor: el cliente confirmó equipos que, sumados,
        no cubren el área del ambiente (equipo_menor y area_cubierta_m2).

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

/* ===================== 1b. DATOS DEL CLIENTE Y TRASLADO POR SERVICIO ===================== */
-- Para comunicarse con quien cotizó. Las cotizaciones anteriores quedan sin estos datos (NULL).
IF COL_LENGTH('cotizacion', 'cliente_nombre') IS NULL
    ALTER TABLE cotizacion ADD cliente_nombre VARCHAR(60) NULL;
GO
IF COL_LENGTH('cotizacion', 'cliente_apellido') IS NULL
    ALTER TABLE cotizacion ADD cliente_apellido VARCHAR(60) NULL;
GO
IF COL_LENGTH('cotizacion', 'cliente_celular') IS NULL
    ALTER TABLE cotizacion ADD cliente_celular VARCHAR(15) NULL;   -- 9 dígitos, sin +51
GO
-- Cuándo aceptó el cliente que se usen sus datos de contacto (Ley N.° 29733).
IF COL_LENGTH('cotizacion', 'fecha_consentimiento') IS NULL
    ALTER TABLE cotizacion ADD fecha_consentimiento DATETIME2 NULL;
GO

-- Cada servicio de la cotización con su zona y su traslado. costo_traslado de la cabecera es la suma.
IF OBJECT_ID(N'cotizacion_servicio', N'U') IS NULL
CREATE TABLE cotizacion_servicio (
    id               BIGINT IDENTITY(1,1) NOT NULL,
    cotizacion_id    BIGINT               NOT NULL,
    orden            INT                  NOT NULL,   -- 1, 2, 3… en el orden en que se agregaron
    tipo_servicio_id BIGINT               NOT NULL,
    zona_id          BIGINT               NOT NULL,
    area_m2          NUMERIC(6,2)         NULL,
    costo_traslado   NUMERIC(10,2)        NOT NULL,
    CONSTRAINT pk_cotizacion_servicio PRIMARY KEY (id),
    CONSTRAINT fk_cot_servicio_cotizacion FOREIGN KEY (cotizacion_id) REFERENCES cotizacion(id) ON DELETE CASCADE,
    CONSTRAINT fk_cot_servicio_tipo FOREIGN KEY (tipo_servicio_id) REFERENCES tipo_servicio(id),
    CONSTRAINT fk_cot_servicio_zona FOREIGN KEY (zona_id) REFERENCES zona(id),
    CONSTRAINT ck_cot_servicio_costo CHECK (costo_traslado >= 0)
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'ix_cotizacion_servicio')
    CREATE INDEX ix_cotizacion_servicio ON cotizacion_servicio (cotizacion_id, orden);
GO

-- Equipo menor: los equipos elegidos no cubren el área y el cliente lo confirmó.
IF COL_LENGTH('cotizacion_servicio', 'area_cubierta_m2') IS NULL
    ALTER TABLE cotizacion_servicio ADD area_cubierta_m2 INT NULL;    -- m² que enfrían los equipos elegidos
GO
IF COL_LENGTH('cotizacion_servicio', 'equipo_menor') IS NULL
    ALTER TABLE cotizacion_servicio ADD equipo_menor BIT NOT NULL
        CONSTRAINT df_cot_servicio_equipo_menor DEFAULT 0;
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

    -- Cotizaciones nuevas: los servicios en el orden en que se agregaron (pueden repetirse).
    SELECT @nombres = STRING_AGG(t.nombre, ' + ') WITHIN GROUP (ORDER BY s.orden)
    FROM cotizacion_servicio s
    INNER JOIN tipo_servicio t ON t.id = s.tipo_servicio_id
    WHERE s.cotizacion_id = @cotizacion_id;
    IF @nombres IS NOT NULL RETURN @nombres;

    -- Cotizaciones anteriores: se deduce de sus líneas.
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

-- Zonas de una cotización, p. ej. "Lima Norte / Callao" (sin repetir). Si no tiene servicios registrados, la de la cabecera.
CREATE OR ALTER FUNCTION fn_cotizacion_zonas (@cotizacion_id BIGINT)
RETURNS VARCHAR(200)
AS
BEGIN
    DECLARE @zonas VARCHAR(200);
    SELECT @zonas = STRING_AGG(x.nombre, ' / ') WITHIN GROUP (ORDER BY x.orden)
    FROM (SELECT z.nombre, MIN(s.orden) AS orden
          FROM cotizacion_servicio s
          INNER JOIN zona z ON z.id = s.zona_id
          WHERE s.cotizacion_id = @cotizacion_id
          GROUP BY z.nombre) x;

    RETURN COALESCE(@zonas, (SELECT z.nombre FROM cotizacion c
                             INNER JOIN zona z ON z.id = c.zona_id
                             WHERE c.id = @cotizacion_id));
END
GO

-- Registra la cabecera con los datos del cliente y genera el código COT-AAAA-NNNNNN. Devuelve id, código y fecha.
-- Reemplaza la versión de BD_GLOBALFRIO.sql (que no tenía los datos del cliente).
-- El número del código es el id que asigna la base (IDENTITY), que nunca se reutiliza: si se elimina
-- una cotización, su código no vuelve a usarse (antes se calculaba con MAX(id) + 1 y se repetía).
CREATE OR ALTER PROCEDURE usp_cotizacion_insert
    @tipo_servicio_id   BIGINT,
    @tipo_cliente_id    BIGINT,
    @zona_id            BIGINT,
    @area_m2            NUMERIC(6,2) = NULL,
    @btu_recomendado    INT = NULL,
    @subtotal_equipos   NUMERIC(10,2),
    @subtotal_mano_obra NUMERIC(10,2),
    @costo_traslado     NUMERIC(10,2),
    @total              NUMERIC(10,2),
    @cliente_nombre     VARCHAR(60) = NULL,
    @cliente_apellido   VARCHAR(60) = NULL,
    @cliente_celular    VARCHAR(15) = NULL,
    @acepta_datos       BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    -- Código provisional único; se reemplaza enseguida por el definitivo, que usa el id asignado.
    DECLARE @provisional VARCHAR(20) = CONCAT('TMP-', LEFT(REPLACE(CONVERT(VARCHAR(36), NEWID()), '-', ''), 16));

    INSERT INTO cotizacion (codigo, tipo_servicio_id, tipo_cliente_id, zona_id, area_m2, btu_recomendado,
                            subtotal_equipos, subtotal_mano_obra, costo_traslado, total,
                            cliente_nombre, cliente_apellido, cliente_celular, fecha_consentimiento)
    VALUES (@provisional, @tipo_servicio_id, @tipo_cliente_id, @zona_id, @area_m2, @btu_recomendado,
            @subtotal_equipos, @subtotal_mano_obra, @costo_traslado, @total,
            @cliente_nombre, @cliente_apellido, @cliente_celular,
            CASE WHEN @acepta_datos = 1 THEN SYSDATETIME() END);

    DECLARE @id BIGINT = SCOPE_IDENTITY();
    UPDATE cotizacion
    SET codigo = CONCAT('COT-', YEAR(fecha), '-', RIGHT(CONCAT('000000', @id), 6))
    WHERE id = @id;

    SELECT id, codigo, fecha FROM cotizacion WHERE id = @id;
END
GO

-- Un servicio de la cotización con su zona y su traslado.
CREATE OR ALTER PROCEDURE usp_cotizacion_servicio_insert
    @cotizacion_id    BIGINT,
    @orden            INT,
    @tipo_servicio_id BIGINT,
    @zona_id          BIGINT,
    @area_m2          NUMERIC(6,2) = NULL,
    @costo_traslado   NUMERIC(10,2),
    @area_cubierta_m2 INT = NULL,
    @equipo_menor     BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO cotizacion_servicio (cotizacion_id, orden, tipo_servicio_id, zona_id, area_m2, costo_traslado,
                                     area_cubierta_m2, equipo_menor)
    VALUES (@cotizacion_id, @orden, @tipo_servicio_id, @zona_id, @area_m2, @costo_traslado,
            @area_cubierta_m2, @equipo_menor);
END
GO

-- Consulta pública (RF05) y detalle del panel. Devuelve tres resultados:
-- la cabecera (con estado y datos del cliente), sus líneas y el traslado de cada servicio.
CREATE OR ALTER PROCEDURE usp_cotizacion_get @codigo VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT c.id, c.codigo, c.fecha, dbo.fn_cotizacion_servicios(c.id) AS tipoServicio, tc.nombre AS tipoCliente,
           tc.factor_precio AS factorPrecio, dbo.fn_cotizacion_zonas(c.id) AS zona, c.area_m2 AS areaM2,
           c.btu_recomendado AS btuRecomendado, c.subtotal_equipos AS subtotalEquipos,
           c.subtotal_mano_obra AS subtotalManoObra, c.costo_traslado AS costoTraslado, c.total,
           c.estado, c.observacion, c.fecha_estado AS fechaEstado, c.actualizado_por AS actualizadoPor,
           c.cliente_nombre AS clienteNombre, c.cliente_apellido AS clienteApellido, c.cliente_celular AS clienteCelular,
           CAST(CASE WHEN EXISTS (SELECT 1 FROM cotizacion_servicio s WHERE s.cotizacion_id = c.id AND s.equipo_menor = 1)
                     THEN 1 ELSE 0 END AS BIT) AS equipoMenor
    FROM cotizacion c
    INNER JOIN tipo_cliente tc ON tc.id = c.tipo_cliente_id
    WHERE c.codigo = @codigo;

    SELECT d.producto_id AS productoId, p.nombre, p.categoria, d.cantidad,
           d.precio_unitario AS precioUnitario, d.subtotal
    FROM detalle_cotizacion d
    INNER JOIN cotizacion c ON c.id = d.cotizacion_id
    INNER JOIN productos  p ON p.id = d.producto_id
    WHERE c.codigo = @codigo
    ORDER BY d.id;

    -- Traslados: uno por servicio. Las cotizaciones anteriores tienen un solo traslado, el de la cabecera.
    SELECT s.orden, t.nombre AS servicio, z.nombre AS zona, s.area_m2 AS areaM2, s.costo_traslado AS costo,
           s.area_cubierta_m2 AS areaCubiertaM2, s.equipo_menor AS equipoMenor
    FROM cotizacion_servicio s
    INNER JOIN cotizacion    c ON c.id = s.cotizacion_id
    INNER JOIN tipo_servicio t ON t.id = s.tipo_servicio_id
    INNER JOIN zona          z ON z.id = s.zona_id
    WHERE c.codigo = @codigo
    UNION ALL
    SELECT 1, dbo.fn_cotizacion_servicios(c.id), z.nombre, c.area_m2, c.costo_traslado, NULL, CAST(0 AS BIT)
    FROM cotizacion c
    INNER JOIN zona z ON z.id = c.zona_id
    WHERE c.codigo = @codigo
      AND NOT EXISTS (SELECT 1 FROM cotizacion_servicio s WHERE s.cotizacion_id = c.id)
    ORDER BY 1;
END
GO

-- Listado del panel, de la más reciente a la más antigua.
-- Filtros opcionales: estado y texto (código, zona, nombre, apellido o celular del cliente).
CREATE OR ALTER PROCEDURE usp_cotizacion_admin_list
    @estado VARCHAR(15) = NULL,
    @texto  VARCHAR(60) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT c.id, c.codigo, c.fecha, dbo.fn_cotizacion_servicios(c.id) AS tipoServicio, tc.nombre AS tipoCliente,
           tc.factor_precio AS factorPrecio, dbo.fn_cotizacion_zonas(c.id) AS zona, c.area_m2 AS areaM2,
           c.btu_recomendado AS btuRecomendado, c.subtotal_equipos AS subtotalEquipos,
           c.subtotal_mano_obra AS subtotalManoObra, c.costo_traslado AS costoTraslado, c.total,
           c.estado, c.observacion, c.fecha_estado AS fechaEstado, c.actualizado_por AS actualizadoPor,
           c.cliente_nombre AS clienteNombre, c.cliente_apellido AS clienteApellido, c.cliente_celular AS clienteCelular,
           CAST(CASE WHEN EXISTS (SELECT 1 FROM cotizacion_servicio s WHERE s.cotizacion_id = c.id AND s.equipo_menor = 1)
                     THEN 1 ELSE 0 END AS BIT) AS equipoMenor
    FROM cotizacion c
    INNER JOIN tipo_cliente tc ON tc.id = c.tipo_cliente_id
    WHERE (@estado IS NULL OR c.estado = @estado)
      AND (@texto IS NULL
           OR c.codigo LIKE '%' + @texto + '%'
           OR dbo.fn_cotizacion_zonas(c.id) LIKE '%' + @texto + '%'
           OR CONCAT(c.cliente_nombre, ' ', c.cliente_apellido) LIKE '%' + @texto + '%'
           OR c.cliente_celular LIKE '%' + @texto + '%')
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
