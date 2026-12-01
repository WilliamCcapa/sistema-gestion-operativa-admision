DO $$
DECLARE
  proceso_id INTEGER;
BEGIN
  IF EXISTS (SELECT 1 FROM "Persona")
     AND NOT EXISTS (SELECT 1 FROM "Proceso") THEN
    INSERT INTO "Proceso" ("nombre", "activo")
    VALUES ('Proceso migrado', true)
    RETURNING "id" INTO proceso_id;
  ELSE
    SELECT "id" INTO proceso_id
    FROM "Proceso"
    ORDER BY "activo" DESC, "id" DESC
    LIMIT 1;
  END IF;

  ALTER TABLE "Persona" ADD COLUMN "procesoId" INTEGER;
  ALTER TABLE "Persona" ADD COLUMN "seleccionado" BOOLEAN NOT NULL DEFAULT false;
  ALTER TABLE "Persona" ADD COLUMN "ordenSorteo" INTEGER;
  UPDATE "Persona" SET "procesoId" = proceso_id WHERE "procesoId" IS NULL;
END $$;

ALTER TABLE "Persona" ALTER COLUMN "procesoId" SET NOT NULL;
DROP INDEX "Persona_dni_tipo_key";
CREATE UNIQUE INDEX "Persona_procesoId_dni_tipo_key" ON "Persona"("procesoId", "dni", "tipo");
ALTER TABLE "Persona" ADD CONSTRAINT "Persona_procesoId_fkey"
FOREIGN KEY ("procesoId") REFERENCES "Proceso"("id") ON DELETE CASCADE ON UPDATE CASCADE;
