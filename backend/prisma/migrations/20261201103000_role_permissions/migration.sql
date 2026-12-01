DO $$ BEGIN
  CREATE TYPE "Interfaz" AS ENUM (
    'DASHBOARD',
    'PROCESOS',
    'INFRAESTRUCTURA',
    'SELECCION',
    'PERSONAL',
    'PERSONAS',
    'ASIGNACION',
    'REFRIGERIO'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Usuario"
  ADD COLUMN IF NOT EXISTS "interfaces" "Interfaz"[] NOT NULL
  DEFAULT ARRAY[
    'DASHBOARD',
    'PROCESOS',
    'INFRAESTRUCTURA',
    'SELECCION',
    'PERSONAL',
    'PERSONAS',
    'ASIGNACION',
    'REFRIGERIO'
  ]::"Interfaz"[];

CREATE TABLE IF NOT EXISTS "RolPermiso" (
  "rol" "Rol" NOT NULL,
  "interfaz" "Interfaz" NOT NULL,
  "ver" BOOLEAN NOT NULL DEFAULT false,
  "crear" BOOLEAN NOT NULL DEFAULT false,
  "editar" BOOLEAN NOT NULL DEFAULT false,
  "borrar" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "RolPermiso_pkey" PRIMARY KEY ("rol", "interfaz")
);

INSERT INTO "RolPermiso" ("rol", "interfaz", "ver", "crear", "editar", "borrar")
SELECT roles.rol, interfaces.interfaz, true,
  roles.rol <> 'CONSULTA'::"Rol",
  roles.rol <> 'CONSULTA'::"Rol",
  roles.rol <> 'CONSULTA'::"Rol"
FROM unnest(enum_range(NULL::"Rol")) AS roles(rol)
CROSS JOIN unnest(enum_range(NULL::"Interfaz")) AS interfaces(interfaz)
ON CONFLICT ("rol", "interfaz") DO NOTHING;
