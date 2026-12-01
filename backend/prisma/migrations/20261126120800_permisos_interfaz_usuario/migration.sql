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

ALTER TABLE "Usuario"
ADD COLUMN "interfaces" "Interfaz"[] NOT NULL DEFAULT ARRAY[
    'DASHBOARD'::"Interfaz",
    'PROCESOS'::"Interfaz",
    'INFRAESTRUCTURA'::"Interfaz",
    'SELECCION'::"Interfaz",
    'PERSONAL'::"Interfaz",
    'PERSONAS'::"Interfaz",
    'ASIGNACION'::"Interfaz",
    'REFRIGERIO'::"Interfaz"
];
