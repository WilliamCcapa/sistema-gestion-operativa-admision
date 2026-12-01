CREATE TABLE "ProcesoAula" (
    "procesoId" INTEGER NOT NULL,
    "aulaId" INTEGER NOT NULL,
    "seleccionado" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ProcesoAula_pkey" PRIMARY KEY ("procesoId", "aulaId")
);

ALTER TABLE "ProcesoAula"
ADD CONSTRAINT "ProcesoAula_procesoId_fkey"
FOREIGN KEY ("procesoId") REFERENCES "Proceso"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProcesoAula"
ADD CONSTRAINT "ProcesoAula_aulaId_fkey"
FOREIGN KEY ("aulaId") REFERENCES "Aula"("id") ON DELETE CASCADE ON UPDATE CASCADE;
