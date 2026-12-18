import { PrismaService } from '../prisma/prisma.service';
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
});
