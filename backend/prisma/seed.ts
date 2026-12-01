import { PrismaClient, Area } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// codigo, nombre, area, puerta, pisos, aulas/piso, filas, columnas, seleccionado
type Def = [string, string, Area, string, number, number, number, number, boolean];
const PABELLONES: Def[] = [
  ['ING-01', 'Pab. Ingeniería de Sistemas e Industrial', 'INGENIERIAS', 'Puerta 1 (Av. Independencia)', 3, 6, 6, 5, true],
  ['ING-02', 'Pab. Ingeniería Civil y Geología', 'INGENIERIAS', 'Puerta 1 (Av. Independencia)', 3, 5, 6, 5, true],
  ['ING-03', 'Pab. Ciencias Básicas (Física / Matemática)', 'INGENIERIAS', 'Puerta 2 (Calle Paucarpata)', 4, 6, 7, 5, true],
  ['ING-04', 'Pab. Ing. Mecánica, Eléctrica y Electrónica', 'INGENIERIAS', 'Puerta 2 (Calle Paucarpata)', 3, 6, 6, 5, true],
  ['ING-05', 'Pab. Ing. Química y Metalúrgica', 'INGENIERIAS', 'Puerta 1 (Av. Independencia)', 3, 5, 6, 5, true],
  ['ING-06', 'Pab. Arquitectura y Urbanismo', 'INGENIERIAS', 'Puerta 1 (Av. Independencia)', 3, 5, 5, 5, false],
  ['SOC-01', 'Facultad de Derecho y Ciencia Política', 'SOCIALES', 'Puerta Principal (Av. Venezuela)', 4, 6, 6, 6, true],
  ['SOC-02', 'Facultad de Administración y Contabilidad', 'SOCIALES', 'Puerta Principal (Av. Venezuela)', 4, 6, 7, 5, true],
  ['SOC-03', 'Pab. Ciencias de la Educación y Psicología', 'SOCIALES', 'Puerta 2 Sociales (Av. Venezuela)', 4, 6, 6, 5, true],
  ['SOC-04', 'Pab. Economía, Historia y Sociología', 'SOCIALES', 'Puerta 2 Sociales (Av. Venezuela)', 3, 6, 6, 5, true],
  ['SOC-05', 'Pab. Ciencias de la Comunicación y Turismo', 'SOCIALES', 'Puerta 3 (Calle Virgen del Pilar)', 3, 5, 6, 5, false],
  ['BIO-01', 'Campus Biomédicas (Medicina, Enfermería, Biología)', 'BIOMEDICAS', 'Av. Alcides Carrión (Excluida por DA)', 0, 0, 0, 0, false],
];

// Nombres de ejemplo (ficticios) para probar el sistema. Reemplázalos por el personal real.
const TECNICOS = ['Ing. Carlos Mendoza Quispe', 'Ing. Rosa Elena Paredes Flores', 'Téc. Jorge Luis Huamaní Cruz', 'Ing. Patricia Salas Condori', 'Téc. Marco Antonio Ramos Soto', 'Ing. Silvia Beatriz Mamani Ticona', 'Téc. Luis Alberto Chávez Vilca', 'Ing. Diego Armando Torres Apaza', 'Téc. Carmen Rosa Díaz Herrera', 'Ing. Fernando José Pinto Cárdenas', 'Téc. Gabriela Alejandra Núñez León', 'Ing. Héctor Raúl Medina Vargas', 'Téc. Claudia Milagros Castro Ríos', 'Ing. Ricardo Manuel Ortiz Delgado', 'Téc. Verónica Lucía Gómez Paz', 'Ing. Andrés Felipe Benavides Vera', 'Téc. Miguel Ángel Alpaca Ccama', 'Ing. Paola Andrea Zúñiga Cornejo', 'Téc. César Augusto Llerena Mora', 'Ing. Natalia Sofía Valderrama Gil', 'Téc. Óscar Javier Ticona Chura', 'Ing. José Luis Zeballos Prado', 'Téc. Karina Maribel Flores Huaracha', 'Ing. Daniel Eduardo Carpio Bustamante', 'Téc. Roxana Lizbeth Nina Coaquira', 'Ing. Ernesto Alonso Valencia Rosas', 'Téc. Sandra Paola Quispe Laura', 'Ing. Víctor Hugo Manrique Soto', 'Téc. Juan Carlos Paredes Ccapa', 'Ing. Mónica Beatriz Aguilar Neyra', 'Téc. Raúl Alejandro Supo Hancco', 'Ing. Lorena Guadalupe Chávez Meza', 'Téc. Gustavo Adolfo Rivera Paz', 'Ing. Fabiola Estefanía Linares Cruz', 'Téc. Alberto Enrique Yana Mamani', 'Ing. Renzo Sebastián Cuadros Vela', 'Téc. Fiorella del Carmen Barrios Solís', 'Ing. Gonzalo Martín Tejeda Arenas', 'Téc. Lizeth Carolina Puma Cahuana', 'Ing. Mauricio Nicolás Postigo Lazo', 'Téc. Miriam Noemí Chambi Cutipa', 'Ing. Arturo Guillermo Bellido Salas'];
const CONTROLADORES = ['Mg. Juan Pablo Pérez Rodríguez', 'Lic. María Elena Gómez Salazar', 'Dr. Roberto Carlos Chávez Luna', 'Mg. Ana Lucía Torres Benavides', 'Lic. Pedro Pablo Quispe Mamani', 'Mg. Carmen Julia Flores Condori', 'Lic. José Antonio Ramos Vilca', 'Dra. Silvia Patricia Huamaní Cruz', 'Mg. Luis Fernando Apaza Ticona', 'Lic. Rosa María Cárdenas Soto', 'Mg. Jorge Enrique Pinto Díaz', 'Lic. Claudia Fernanda León Herrera', 'Dr. Marco Aurelio Vargas Núñez', 'Mg. Gabriela Sofía Ríos Castro', 'Lic. Ricardo Alonso Delgado Ortiz', 'Mg. Verónica Isabel Paz Gómez', 'Lic. Andrés Camilo Vera Benavides', 'Dra. Paola Cristina Ccama Alpaca', 'Mg. César Augusto Cornejo Zúñiga', 'Lic. Natalia Beatriz Mora Llerena', 'Mg. Óscar Daniel Gil Valderrama'];

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? 'admin@unsa.edu.pe').toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? 'Admin123*';
  await prisma.usuario.upsert({
    where: { email },
    update: {},
    create: { email, nombre: process.env.ADMIN_NOMBRE ?? 'Administrador DA', passwordHash: await bcrypt.hash(password, 12), rol: 'ADMIN' },
  });

  let proceso = await prisma.proceso.findFirst({ where: { activo: true } });
  if (!proceso) {
    proceso = await prisma.proceso.create({ data: { nombre: 'Ordinario I Fase 2027', postulantes: 7500, activo: true } });
  }

  for (const [codigo, nombre, area, puerta, pisos, aulasPiso, filas, columnas, sel] of PABELLONES) {
    let pab = await prisma.pabellon.findUnique({ where: { codigo } });
    if (!pab) {
      pab = await prisma.pabellon.create({
        data: {
          codigo, nombre, area, puerta,
          pisos: {
            create: Array.from({ length: pisos }, (_, p) => ({
              numero: p + 1,
              nombre: `Piso ${p + 1}`,
              aulas: { create: Array.from({ length: aulasPiso }, (_, a) => ({ codigo: `Aula ${p + 1}${String(a + 1).padStart(2, '0')}`, filas, columnas })) },
            })),
          },
        },
      });
      await prisma.procesoPabellon.create({ data: { procesoId: proceso.id, pabellonId: pab.id, seleccionado: sel } });
    }
  }


  console.log(`Seed listo. Usuario administrador: ${email}`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
