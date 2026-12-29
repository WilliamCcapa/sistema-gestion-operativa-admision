import { Area, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

type AulaSeed = { codigo: string; piso: string; filas: number; columnas: number; asistentesAdministrativos: number };
type PabellonSeed = { codigo: string; nombre: string; area: Area; puerta: string; aulas: string };

const PUERTA_SOCIALES = 'Av. Virgen del Pilar s/n';
const PUERTA_INDEPENDENCIA = 'Av. Independencia s/n';
const PUERTA_PAUCARPATA = 'Calle Paucarpata s/n';

const SOCIALES: PabellonSeed[] = [
  { codigo: 'SOC-CONTABILIDAD', nombre: 'Contabilidad', area: 'SOCIALES', puerta: PUERTA_SOCIALES, aulas: '201|2|5|8|2;202|2|5|8;203|2|5|8;204|2|5|8;208|2|5|8;209|2|5|8;301|3|8|6;302|3|8|6|2;303|3|8|6;305|3|5|8;306|3|5|8;307|3|5|8;308|3|5|8;401|4|8|6;402|4|8|6|2;403|4|8|6;404|4|8|6;406|4|5|8;407|4|5|8;408|4|5|8;409|4|5|8' },
  { codigo: 'SOC-DERECHO-C', nombre: 'Derecho Pabellón C', area: 'SOCIALES', puerta: PUERTA_SOCIALES, aulas: '201C|2|6|8|2;202C|2|6|8;301C|3|7|8;302C|3|7|8;401C|4|7|8;402C|4|7|8' },
  { codigo: 'SOC-DERECHO-B', nombre: 'Derecho Pabellón B', area: 'SOCIALES', puerta: PUERTA_SOCIALES, aulas: '201B|2|6|10|2;202B|2|6|10;301B|3|6|10;302B|3|6|10;401B|4|6|10;402B|4|6|10' },
  { codigo: 'SOC-ECONOMIA', nombre: 'Economía', area: 'SOCIALES', puerta: PUERTA_SOCIALES, aulas: '1|1|7|8|2;2|1|7|8;3|1|7|8;4|1|7|8;5|2|7|8;6|2|7|8|2;7|2|7|8;8|2|6|8;9|2|6|8;10|3|6|8' },
  { codigo: 'SOC-COMUNICACION', nombre: 'Comunicación', area: 'SOCIALES', puerta: PUERTA_SOCIALES, aulas: '101|1|6|10|2;102|1|6|10;201|2|6|10;202|2|6|10;301|3|6|10;302|3|6|10|2;401|4|6|10;402|4|6|10;501|5|6|10;502|5|6|10' },
  { codigo: 'SOC-SERVICIOS-MULTIPLES', nombre: 'Servicios Múltiples', area: 'SOCIALES', puerta: PUERTA_SOCIALES, aulas: '104|1|6|8|2;105|1|6|8;112|1|6|8;113|1|6|8;210|2|6|8;304|3|6|8;305|3|6|8|2;306|3|6|8;307|3|6|8;309|3|6|8;310|3|6|8' },
  { codigo: 'SOC-PSICOLOGIA', nombre: 'Psicología', area: 'SOCIALES', puerta: PUERTA_SOCIALES, aulas: '201|2|5|8|2;202|2|5|8;203|2|5|8;204|2|5|8;301|3|5|8;302|3|5|8;303|3|5|8|2;304|3|5|8;401|4|8|8;402|4|8|8;403|4|5|8;404|4|5|8' },
  { codigo: 'SOC-RELACIONES-INDUSTRIALES', nombre: 'Relaciones Industriales', area: 'SOCIALES', puerta: PUERTA_SOCIALES, aulas: '201|2|5|8|2;202|2|5|8;203|2|8|8;301|3|5|8;302|3|5|8|2;401|4|5|8;402|4|5|8;CEN|SOTANO|7|8' },
  { codigo: 'SOC-EDUCACION-ANTIGUO', nombre: 'Educación Antiguo', area: 'SOCIALES', puerta: PUERTA_SOCIALES, aulas: '102|1|8|8|2;104|1|5|8;105|1|5|8;204|2|7|8;207|2|5|8;208|2|5|8;209|2|7|8|2;303|3|7|8;304|3|7|8;305|3|5|8;306|3|5|8;307|3|5|8;308|3|7|8' },
  { codigo: 'SOC-EDUCACION-NUEVO', nombre: 'Educación Nuevo', area: 'SOCIALES', puerta: PUERTA_SOCIALES, aulas: '201|2|6|8|2;202|2|6|8;203|2|6|8;301|3|6|8;303|3|6|8;MAESTRIA|3|6|8' },
];

const INGENIERIAS: PabellonSeed[] = [
  { codigo: 'ING-ARQUITECTURA-ANTIGUO', nombre: 'Arquitectura Antiguo', area: 'INGENIERIAS', puerta: PUERTA_INDEPENDENCIA, aulas: '105|1|8|5|2;106|1|8|5;107|1|8|5;108|1|8|5;203|2|5|8;204|2|5|8|2;205|2|5|8;206|2|5|8;202|2|12|7;302|3|8|6' },
  { codigo: 'ING-ARQUITECTURA-AUDITORIO', nombre: 'Auditorio Arquitectura Nuevo', area: 'INGENIERIAS', puerta: PUERTA_INDEPENDENCIA, aulas: '101|AUDIT|2|14|2;102|AUDIT|2|14;103|AUDIT|2|14;104|AUDIT|2|14;105|AUDIT|2|14;106|AUDIT|2|14;107|AUDIT|2|14|2;108|AUDIT|2|14;109|AUDIT|2|14;110|AUDIT|2|14;111|AUDIT|2|14;112|AUDIT|8|5' },
  { codigo: 'ING-ADMINISTRACION', nombre: 'Administración', area: 'INGENIERIAS', puerta: PUERTA_INDEPENDENCIA, aulas: '101|1|6|8|2;102|1|6|8;103|1|6|8;104|1|6|8;201|2|6|8;202|2|6|8|2;203|2|6|8;204|2|6|8;301|3|6|8;302|3|6|8;303|3|6|8|2;304|3|6|8;101 B|1|6|8;201 B|2|6|8;301 B|3|6|8' },
  { codigo: 'ING-MATERIALES', nombre: 'Ingeniería de Materiales', area: 'INGENIERIAS', puerta: PUERTA_INDEPENDENCIA, aulas: '201|2|5|8|2;301|3|5|8;302|3|5|8;303|3|5|8;304|3|5|8' },
  { codigo: 'ING-AMBIENTAL', nombre: 'Ingeniería Ambiental', area: 'INGENIERIAS', puerta: PUERTA_INDEPENDENCIA, aulas: '1|1|5|8|2;2|2|5|8;3|2|5|8;4|3|5|8;5|3|5|8;D01|4|5|8;D02|4|5|8' },
  { codigo: 'ING-TELECOMUNICACIONES', nombre: 'Ingeniería de Telecomunicaciones', area: 'INGENIERIAS', puerta: PUERTA_INDEPENDENCIA, aulas: '101|1|5|8|2;201|2|5|8;202|2|5|8;301|3|5|8;302|3|5|8' },
  { codigo: 'ING-SISTEMAS', nombre: 'Ingeniería de Sistemas', area: 'INGENIERIAS', puerta: PUERTA_INDEPENDENCIA, aulas: '1|1|6|8|2;2|1|6|8;3|1|6|8;4|1|6|8;5|1|6|8;6|1|6|8' },
  { codigo: 'ING-CIENCIAS-COMPUTACION', nombre: 'Ciencias de la Computación', area: 'INGENIERIAS', puerta: PUERTA_INDEPENDENCIA, aulas: '1|1|5|8|2;2|1|5|8;3|1|5|8;4|1|5|8' },
  { codigo: 'ING-INDUSTRIAL', nombre: 'Ingeniería Industrial', area: 'INGENIERIAS', puerta: PUERTA_PAUCARPATA, aulas: '208|2|5|8|2;303|3|5|8;304|3|5|8;305|3|5|8;308|3|5|8;309|3|5|8;310|3|5|8|2;402|4|5|8;403|4|5|8;404|4|5|8;407|4|5|8;408|4|5|8;409|4|5|8' },
  { codigo: 'ING-FISICA', nombre: 'Física', area: 'INGENIERIAS', puerta: PUERTA_PAUCARPATA, aulas: '201|2|4|10|2;202|2|4|10;301|3|4|10;302|3|4|10;303|3|4|10' },
  { codigo: 'ING-MATEMATICAS', nombre: 'Matemáticas', area: 'INGENIERIAS', puerta: PUERTA_PAUCARPATA, aulas: '201|2|5|8|2;202|2|5|8;203|2|5|8;301|3|5|8;302|3|5|8;303|3|5|8' },
  { codigo: 'ING-CIVIL', nombre: 'Ingeniería Civil', area: 'INGENIERIAS', puerta: PUERTA_PAUCARPATA, aulas: '203|2|8|9|2;204|2|5|8;205|2|5|8;206|2|5|8;207|2|7|8;208|2|5|8;303|3|9|8|2;304|3|5|8;305|3|8|9;306|3|7|8;SUM|1|8|9' },
  { codigo: 'ING-ELECTRICA', nombre: 'Ingeniería Eléctrica', area: 'INGENIERIAS', puerta: PUERTA_PAUCARPATA, aulas: '201|2|5|6|2;202|2|5|6;204|2|5|6;203|2|5|8;302|3|5|6|2;303|3|5|6;304|3|5|8;301|3|5|8' },
  { codigo: 'ING-GEOLOGICA', nombre: 'Ing. Geológica - William Jenks', area: 'INGENIERIAS', puerta: PUERTA_PAUCARPATA, aulas: '203-A|2|6|8|2;203-B|2|6|8;201|2|6|8;202|2|6|8;203|2|6|8;301|3|6|8;302|3|6|8' },
  { codigo: 'ING-PEDRO-PAULET', nombre: 'Pedro Paulet', area: 'INGENIERIAS', puerta: PUERTA_PAUCARPATA, aulas: '101|1|6|8|3;209|2|6|8;304|3|6|8;308|3|6|8;310|3|6|8;408|4|6|8;409|4|6|8' },
  { codigo: 'ING-QUIMICA-INGENIERIA', nombre: 'Ingeniería Química', area: 'INGENIERIAS', puerta: PUERTA_PAUCARPATA, aulas: '201|2|6|8|2;202|2|6|8;203|2|6|8;301|3|6|8;302|3|6|8;303|3|6|8;304|3|6|8' },
  { codigo: 'ING-METALURGICA', nombre: 'Ingeniería Metalúrgica', area: 'INGENIERIAS', puerta: PUERTA_PAUCARPATA, aulas: '102|1|6|8|2;301|3|6|8;302|3|6|8;303|3|6|8;304|3|6|8' },
  { codigo: 'ING-QUIMICA', nombre: 'Química', area: 'INGENIERIAS', puerta: PUERTA_PAUCARPATA, aulas: '210|2|6|8|2;211|2|9|6;212|2|7|12;213|2|7|12;214|2|5|14|2;302|3|7|9;303|3|6|8' },
  { codigo: 'ING-MECANICA-NUEVO', nombre: 'Ingeniería Mecánica Nuevo', area: 'INGENIERIAS', puerta: PUERTA_PAUCARPATA, aulas: '201|2|5|8|1;301|3|5|8;302|3|5|8' },
  { codigo: 'ING-MECANICA', nombre: 'Ingeniería Mecánica', area: 'INGENIERIAS', puerta: PUERTA_PAUCARPATA, aulas: '202|2|5|8|2;203|2|5|8;204|2|5|8;302|3|5|8;303|3|5|8' },
  { codigo: 'ING-INDUSTRIAS-ALIMENTARIAS', nombre: 'Ingeniería de Industrias Alimentarias', area: 'INGENIERIAS', puerta: PUERTA_PAUCARPATA, aulas: '201|2|9|8|2;202|2|6|8;301|3|6|8;302|3|9|8;303|3|6|8' },
];

function parseAulas(definicion: string): AulaSeed[] {
  return definicion.split(';').map((entrada) => {
    const [codigo, piso, filas, columnas, asistentes = '0'] = entrada.split('|');
    return {
      codigo,
      piso,
      filas: Number(filas),
      columnas: Number(columnas),
      asistentesAdministrativos: Number(asistentes),
    };
  });
}

function pisoNumero(piso: string): number {
  if (piso === 'SOTANO') return 0;
  if (piso === 'AUDIT') return 99;
  return Number(piso);
}

function pisoNombre(piso: string): string {
  if (piso === 'SOTANO') return 'Sótano';
  if (piso === 'AUDIT') return 'Auditorio';
  return `Piso ${piso}`;
}

async function seedPabellon(definicion: PabellonSeed) {
  const pabellon = await prisma.pabellon.upsert({
    where: { codigo: definicion.codigo },
    update: { nombre: definicion.nombre, area: definicion.area, puerta: definicion.puerta },
    create: {
      codigo: definicion.codigo,
      nombre: definicion.nombre,
      area: definicion.area,
      puerta: definicion.puerta,
    },
  });

  const porPiso = new Map<string, AulaSeed[]>();
  for (const aula of parseAulas(definicion.aulas)) {
    const lista = porPiso.get(aula.piso) ?? [];
    lista.push(aula);
    porPiso.set(aula.piso, lista);
  }

  for (const [piso, aulas] of porPiso) {
    const pisoActual = await prisma.piso.upsert({
      where: { pabellonId_numero: { pabellonId: pabellon.id, numero: pisoNumero(piso) } },
      update: { nombre: pisoNombre(piso) },
      create: {
        pabellonId: pabellon.id,
        numero: pisoNumero(piso),
        nombre: pisoNombre(piso),
      },
    });
    for (const aula of aulas) {
      await prisma.aula.upsert({
        where: { pisoId_codigo: { pisoId: pisoActual.id, codigo: aula.codigo } },
        update: {
          filas: aula.filas,
          columnas: aula.columnas,
          disponible: true,
          asistentesAdministrativos: aula.asistentesAdministrativos,
        },
        create: {
          pisoId: pisoActual.id,
          codigo: aula.codigo,
          filas: aula.filas,
          columnas: aula.columnas,
          disponible: true,
          asistentesAdministrativos: aula.asistentesAdministrativos,
        },
      });
    }
  }
}

async function main() {
  const pabellones = [...SOCIALES, ...INGENIERIAS];
  for (const pabellon of pabellones) {
    await seedPabellon(pabellon);
  }
  const codigosOficiales = pabellones.map((pabellon) => pabellon.codigo);
  if (new Set(codigosOficiales).size !== codigosOficiales.length) {
    throw new Error('El seed contiene códigos de pabellón repetidos.');
  }
  const eliminados = await prisma.pabellon.deleteMany({
    where: { codigo: { notIn: codigosOficiales } },
  });
  const aulas = pabellones.flatMap((pabellon) => parseAulas(pabellon.aulas));
  const aforo = aulas.reduce((total, aula) => total + aula.filas * aula.columnas, 0);
  const asistentes = aulas.reduce((total, aula) => total + aula.asistentesAdministrativos, 0);
  console.log(
    `Seed de pabellones listo: ${SOCIALES.length} sociales, ${INGENIERIAS.length} ingenierías, ` +
    `${aulas.length} aulas, aforo ${aforo}, ${asistentes} asistentes administrativos base. ` +
    `Se eliminaron ${eliminados.count} pabellones fuera del Excel.`,
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
