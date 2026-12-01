-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TipoPersona" ADD VALUE 'GUARDERO';
ALTER TYPE "TipoPersona" ADD VALUE 'GARRET';
ALTER TYPE "TipoPersona" ADD VALUE 'ARCOS';
ALTER TYPE "TipoPersona" ADD VALUE 'ORIENTADOR_EXTERNO';
ALTER TYPE "TipoPersona" ADD VALUE 'ORIENTADOR_INTERNO';
ALTER TYPE "TipoPersona" ADD VALUE 'IMAGEN_TV';
