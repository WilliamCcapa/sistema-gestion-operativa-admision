WITH aulas_ordenadas AS (
    SELECT
        pp."procesoId",
        a.id AS "aulaId",
        COALESCE(
            SUM(a."filas" * a."columnas") OVER (
                PARTITION BY pp."procesoId"
                ORDER BY p.id, pi.numero, a.id
                ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
            ),
            0
        ) AS aforo_previo,
        pr.postulantes
    FROM "ProcesoPabellon" pp
    JOIN "Proceso" pr ON pr.id = pp."procesoId"
    JOIN "Pabellon" p ON p.id = pp."pabellonId"
    JOIN "Piso" pi ON pi."pabellonId" = p.id
    JOIN "Aula" a ON a."pisoId" = pi.id
    WHERE pp.seleccionado = true
      AND p.area <> 'BIOMEDICAS'
      AND a.disponible = true
)
INSERT INTO "ProcesoAula" ("procesoId", "aulaId", seleccionado)
SELECT "procesoId", "aulaId", aforo_previo < postulantes
FROM aulas_ordenadas
ON CONFLICT ("procesoId", "aulaId") DO NOTHING;
