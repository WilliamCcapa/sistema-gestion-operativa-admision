-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ADMIN', 'PLANIFICADOR', 'CONSULTA');

-- CreateEnum
CREATE TYPE "Area" AS ENUM ('INGENIERIAS', 'SOCIALES', 'BIOMEDICAS');

-- CreateEnum
CREATE TYPE "TipoPersona" AS ENUM ('TECNICO', 'CONTROLADOR');

-- CreateTable
CREATE TABLE "Usuario" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "rol" "Rol" NOT NULL DEFAULT 'PLANIFICADOR',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimoAcceso" TIMESTAMP(3),

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Proceso" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "postulantes" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT false,
    "garret" INTEGER NOT NULL DEFAULT 14,
    "arcos" INTEGER NOT NULL DEFAULT 8,
    "orientadoresExternos" INTEGER NOT NULL DEFAULT 12,
    "orientadoresInternos" INTEGER NOT NULL DEFAULT 16,
    "imagenTv" INTEGER NOT NULL DEFAULT 3,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Proceso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pabellon" (
    "id" SERIAL NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "area" "Area" NOT NULL,
    "puerta" TEXT NOT NULL,

    CONSTRAINT "Pabellon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Piso" (
    "id" SERIAL NOT NULL,
    "pabellonId" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,

    CONSTRAINT "Piso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Aula" (
    "id" SERIAL NOT NULL,
    "pisoId" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "filas" INTEGER NOT NULL,
    "columnas" INTEGER NOT NULL,
    "disponible" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Aula_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProcesoPabellon" (
    "procesoId" INTEGER NOT NULL,
    "pabellonId" INTEGER NOT NULL,
    "seleccionado" BOOLEAN NOT NULL DEFAULT false,
    "tecnicosOverride" INTEGER,

    CONSTRAINT "ProcesoPabellon_pkey" PRIMARY KEY ("procesoId","pabellonId")
);

-- CreateTable
CREATE TABLE "Persona" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipo" "TipoPersona" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Persona_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Asignacion" (
    "id" SERIAL NOT NULL,
    "procesoId" INTEGER NOT NULL,
    "clave" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,

    CONSTRAINT "Asignacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Pabellon_codigo_key" ON "Pabellon"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Piso_pabellonId_numero_key" ON "Piso"("pabellonId", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "Aula_pisoId_codigo_key" ON "Aula"("pisoId", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Persona_nombre_tipo_key" ON "Persona"("nombre", "tipo");

-- CreateIndex
CREATE UNIQUE INDEX "Asignacion_procesoId_clave_key" ON "Asignacion"("procesoId", "clave");

-- AddForeignKey
ALTER TABLE "Piso" ADD CONSTRAINT "Piso_pabellonId_fkey" FOREIGN KEY ("pabellonId") REFERENCES "Pabellon"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Aula" ADD CONSTRAINT "Aula_pisoId_fkey" FOREIGN KEY ("pisoId") REFERENCES "Piso"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProcesoPabellon" ADD CONSTRAINT "ProcesoPabellon_procesoId_fkey" FOREIGN KEY ("procesoId") REFERENCES "Proceso"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProcesoPabellon" ADD CONSTRAINT "ProcesoPabellon_pabellonId_fkey" FOREIGN KEY ("pabellonId") REFERENCES "Pabellon"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asignacion" ADD CONSTRAINT "Asignacion_procesoId_fkey" FOREIGN KEY ("procesoId") REFERENCES "Proceso"("id") ON DELETE CASCADE ON UPDATE CASCADE;
