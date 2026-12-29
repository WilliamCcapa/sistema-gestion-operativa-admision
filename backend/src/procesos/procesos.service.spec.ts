import { PrismaService } from '../prisma/prisma.service';
import { Proceso } from '@prisma/client';
import { PabellonD } from '../calculo/calculo';
import { PROGRAMAS_ESTUDIO } from '../programas/programas';
import { ProcesosService } from './procesos.service';

describe('ProcesosService selection loading', () => {
  it('combines pavilion defaults with explicit classroom selections', async () => {
    const prisma = {
      pabellon: {
        findMany: jest.fn().mockResolvedValue([{
          id: 1,
          codigo: 'ING-01',
          nombre: 'Pabellon 1',
          area: 'INGENIERIAS',
          puerta: 'P1',
          pisos: [{
            numero: 1,
            nombre: 'Piso 1',
            aulas: [
              { id: 11, codigo: 'Aula 1', filas: 6, columnas: 5, disponible: true },
              { id: 12, codigo: 'Aula 2', filas: 6, columnas: 5, disponible: true },
              { id: 13, codigo: 'Aula 3', filas: 6, columnas: 5, disponible: true },
            ],
          }],
        }]),
      },
      procesoPabellon: {
        findMany: jest.fn().mockResolvedValue([{ pabellonId: 1, seleccionado: true, tecnicosOverride: null }]),
      },
      procesoAula: {
        findMany: jest.fn().mockResolvedValue([{ aulaId: 11, seleccionado: false }]),
      },
    } as unknown as PrismaService;
    const service = new ProcesosService(prisma);

    const [pabellon] = await service.cargarPabellones(1, 30);

    expect(pabellon.seleccionPabellon).toBe(true);
    expect(pabellon.pisos[0].aulas.map((aula) => aula.seleccionada)).toEqual([false, true, false]);
  });

  it('returns the saved coordination pavilion for each technician group', async () => {
    const pabs: PabellonD[] = [
      {
        id: 1,
        codigo: 'ING-01',
        nombre: 'Ingenierías',
        area: 'INGENIERIAS',
        puerta: 'P1',
        seleccionado: true,
        tecnicosOverride: null,
        pisos: [{ numero: 1, nombre: 'Piso 1', aulas: [{ id: 11, codigo: 'Aula 1', filas: 1, columnas: 1, disponible: true, seleccionada: true }] }],
      },
      {
        id: 2,
        codigo: 'SOC-01',
        nombre: 'Coordinación Sociales',
        area: 'SOCIALES',
        puerta: 'P2',
        seleccionado: false,
        tecnicosOverride: null,
        pisos: [],
      },
    ];
    const prisma = {
      programaDemanda: { count: jest.fn().mockResolvedValue(0) },
      persona: { findMany: jest.fn().mockResolvedValue([]) },
      asignacion: { findMany: jest.fn().mockResolvedValue([]) },
      coordinacionGrupo: {
        findMany: jest.fn().mockResolvedValue([{ grupoClave: 'TEC|ING-01|1', pabellonId: 2 }]),
      },
    } as unknown as PrismaService;
    const service = new ProcesosService(prisma);
    jest.spyOn(service, 'obtener').mockResolvedValue({ id: 1, postulantes: 1 } as unknown as Proceso);
    jest.spyOn(service, 'cargarPabellones').mockResolvedValue(pabs);

    const resultado = await service.asignaciones(1);

    expect(resultado.grupos).toHaveLength(1);
    expect(resultado.grupos[0]).toMatchObject({
      coordinacionPabellonId: 2,
      coordinacionPabellon: 'Coordinación Sociales',
    });
  });

  describe('ProcesosService dashboard summary', () => {
    it('groups program demand by study area', async () => {
      const programas = ['INGENIERIAS', 'BIOMEDICAS', 'SOCIALES'].map((area) =>
        PROGRAMAS_ESTUDIO.find((programa) => programa.area === area)!,
      );
      const prisma = {
        programaDemanda: {
          findMany: jest.fn().mockResolvedValue(programas.map((programa, i) => ({
            programaCodigo: programa.codigo,
            cantidad: (i + 1) * 10,
          }))),
        },
        distribucionPrograma: { groupBy: jest.fn().mockResolvedValue([]) },
      } as unknown as PrismaService;
      const service = new ProcesosService(prisma);
      jest.spyOn(service, 'obtener').mockResolvedValue({
        id: 1,
        postulantes: 60,
        garret: 0,
        arcos: 0,
        orientadoresExternos: 0,
        orientadoresInternos: 0,
        detectorFacial: 0,
        imagenTv: 0,
      } as unknown as Proceso);
      jest.spyOn(service, 'cargarPabellones').mockResolvedValue([]);

      const resultado = await service.resumen(1);

      expect(resultado.postulantesPorArea).toEqual({
        INGENIERIAS: 10,
        BIOMEDICAS: 20,
        SOCIALES: 30,
      });
    });
  });
});
