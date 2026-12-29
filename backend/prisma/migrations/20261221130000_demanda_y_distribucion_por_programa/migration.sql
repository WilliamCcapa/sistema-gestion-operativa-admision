CREATE TABLE "ProgramaDemanda" (
    "procesoId" INTEGER NOT NULL,
    "programaCodigo" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL,

    CONSTRAINT "ProgramaDemanda_pkey" PRIMARY KEY ("procesoId", "programaCodigo")
);

CREATE TABLE "ProgramaDestino" (
    "procesoId" INTEGER NOT NULL,
    "programaCodigo" TEXT NOT NULL,
    "pabellonId" INTEGER NOT NULL,
    "orden" INTEGER NOT NULL,

    CONSTRAINT "ProgramaDestino_pkey" PRIMARY KEY ("procesoId", "programaCodigo", "pabellonId")
);

CREATE TABLE "DistribucionPrograma" (
    "procesoId" INTEGER NOT NULL,
    "programaCodigo" TEXT NOT NULL,
    "aulaId" INTEGER NOT NULL,
    "cantidad" INTEGER NOT NULL,

    CONSTRAINT "DistribucionPrograma_pkey" PRIMARY KEY ("procesoId", "programaCodigo", "aulaId")
);

ALTER TABLE "ProgramaDemanda"
ADD CONSTRAINT "ProgramaDemanda_procesoId_fkey"
FOREIGN KEY ("procesoId") REFERENCES "Proceso"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProgramaDestino"
ADD CONSTRAINT "ProgramaDestino_procesoId_programaCodigo_fkey"
FOREIGN KEY ("procesoId", "programaCodigo")
REFERENCES "ProgramaDemanda"("procesoId", "programaCodigo")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProgramaDestino"
ADD CONSTRAINT "ProgramaDestino_pabellonId_fkey"
FOREIGN KEY ("pabellonId") REFERENCES "Pabellon"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DistribucionPrograma"
ADD CONSTRAINT "DistribucionPrograma_procesoId_programaCodigo_fkey"
FOREIGN KEY ("procesoId", "programaCodigo")
REFERENCES "ProgramaDemanda"("procesoId", "programaCodigo")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DistribucionPrograma"
ADD CONSTRAINT "DistribucionPrograma_aulaId_fkey"
FOREIGN KEY ("aulaId") REFERENCES "Aula"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
