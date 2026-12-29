ALTER TABLE "Persona"
ADD COLUMN "cargo2" TEXT,
ADD COLUMN "coordinacionPabellonId" INTEGER;

CREATE TABLE "CoordinacionGrupo" (
    "procesoId" INTEGER NOT NULL,
    "grupoClave" TEXT NOT NULL,
    "pabellonId" INTEGER NOT NULL,

    CONSTRAINT "CoordinacionGrupo_pkey" PRIMARY KEY ("procesoId", "grupoClave")
);

CREATE INDEX "Persona_coordinacionPabellonId_idx"
ON "Persona"("coordinacionPabellonId");

ALTER TABLE "Persona"
ADD CONSTRAINT "Persona_coordinacionPabellonId_fkey"
FOREIGN KEY ("coordinacionPabellonId") REFERENCES "Pabellon"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CoordinacionGrupo"
ADD CONSTRAINT "CoordinacionGrupo_procesoId_fkey"
FOREIGN KEY ("procesoId") REFERENCES "Proceso"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CoordinacionGrupo"
ADD CONSTRAINT "CoordinacionGrupo_pabellonId_fkey"
FOREIGN KEY ("pabellonId") REFERENCES "Pabellon"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
