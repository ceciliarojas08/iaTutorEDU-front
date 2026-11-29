-- =====================================================================
-- iaTutorEDU · Catálogo de membresías (tabla MEMBRESIA)
-- ---------------------------------------------------------------------
-- Esquema (V1__init_schema.sql del backend):
--   MEMBRESIA(id_membresia INT AI PK, nombre VARCHAR(80),
--             precio DECIMAL(10,2), duracion_dias INT)
--
-- IDs FIJOS: el frontend (membership.ts → BACKEND_MEMBERSHIP_IDS) envía
--   plus    → membershipId = 1
--   premium → membershipId = 2
-- El plan "Sin suscripción" (bajo demanda) NO es una membresía: usa el
-- monedero y no tiene fila en esta tabla.
--
-- Script NO destructivo e idempotente:
--   * Solo inserta un ID si todavía no existe (no sobrescribe filas que ya
--     puedan estar referenciadas por PAGO.id_membresia).
--   * Puede ejecutarse varias veces sin duplicar datos.
--   * Al final verifica que los IDs 1 y 2 correspondan a los planes esperados.
--
-- Uso manual:   mysql -u <usuario> -p iatutoredu < seed_membresias.sql
-- Uso Flyway:   copiar como src/main/resources/db/migration/V4__seed_membresias.sql
--               (en ese caso, quitar la línea USE y el bloque de verificación).
-- =====================================================================

USE iatutoredu;

-- ---------------------------------------------------------------------
-- PRECIOS (MXN) — ⚠️ VALORES DE EJEMPLO: ajustar a los precios definitivos.
-- Restricciones del backend (CheckoutService): >= 10.00 MXN y máx. 2 decimales.
-- "Semestral" en el frontend = 180 días.
-- ---------------------------------------------------------------------
SET @precio_plus      = 499.00;
SET @precio_premium   = 899.00;
SET @duracion_semestre = 180;

START TRANSACTION;

INSERT INTO MEMBRESIA (id_membresia, nombre, precio, duracion_dias)
SELECT 1, 'Estudiante Plus', @precio_plus, @duracion_semestre FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM MEMBRESIA WHERE id_membresia = 1);

INSERT INTO MEMBRESIA (id_membresia, nombre, precio, duracion_dias)
SELECT 2, 'Estudiante Premium', @precio_premium, @duracion_semestre FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM MEMBRESIA WHERE id_membresia = 2);

COMMIT;

-- Mantener el AUTO_INCREMENT por encima de los IDs fijos para que las
-- membresías creadas después desde la API (POST /api/v1/finance/memberships)
-- no choquen con ellos. (InnoDB nunca lo baja por debajo de MAX(id)+1.)
ALTER TABLE MEMBRESIA AUTO_INCREMENT = 3;

-- ---------------------------------------------------------------------
-- VERIFICACIÓN: ambas filas deben mostrar estado = 'OK'.
-- Si aparece 'REVISAR', el ID ya estaba ocupado por otra membresía y el
-- mapeo del frontend (BACKEND_MEMBERSHIP_IDS) debe ajustarse a la BD.
-- ---------------------------------------------------------------------
SELECT esperado.id_membresia,
       esperado.nombre                    AS nombre_esperado,
       m.nombre                           AS nombre_en_bd,
       m.precio,
       m.duracion_dias,
       CASE
           WHEN m.id_membresia IS NULL                 THEN 'FALTA'
           WHEN m.nombre = esperado.nombre COLLATE utf8mb4_unicode_ci
                AND m.precio >= 10.00
                AND m.duracion_dias > 0                THEN 'OK'
           ELSE 'REVISAR'
       END                                AS estado
FROM (SELECT 1 AS id_membresia, 'Estudiante Plus' AS nombre
      UNION ALL
      SELECT 2, 'Estudiante Premium') AS esperado
LEFT JOIN MEMBRESIA m ON m.id_membresia = esperado.id_membresia
ORDER BY esperado.id_membresia;
