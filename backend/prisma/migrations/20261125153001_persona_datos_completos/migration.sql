/*
  Warnings:

  - You are about to drop the column `nombre` on the `Persona` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[dni,tipo]` on the table `Persona` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `apellidos` to the `Persona` table without a default value. This is not possible if the table is not empty.
  - Added the required column `dni` to the `Persona` table without a default value. This is not possible if the table is not empty.
  - Added the required column `nombres` to the `Persona` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "Persona_nombre_tipo_key";

-- AlterTable
ALTER TABLE "Persona" DROP COLUMN "nombre",
ADD COLUMN     "apellidos" TEXT NOT NULL,
ADD COLUMN     "celular" TEXT,
ADD COLUMN     "correo" TEXT,
ADD COLUMN     "dni" TEXT NOT NULL,
ADD COLUMN     "nombres" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Persona_dni_tipo_key" ON "Persona"("dni", "tipo");
