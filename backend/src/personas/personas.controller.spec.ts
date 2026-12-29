import { PrismaService } from '../prisma/prisma.service';
import { ProcesosService } from '../procesos/procesos.service';
import { PersonasController } from './personas.controller';

describe('PersonasController.listar', () => {
  const makeController = () => {
    const prisma = {
      persona: {
        count: jest.fn().mockResolvedValue(51),
        findMany: jest.fn().mockResolvedValue([{ id: 26 }]),
      },
    } as unknown as PrismaService;
    const procesos = {} as ProcesosService;
    return { controller: new PersonasController(prisma, procesos), prisma };
  };

  it('applies filters and database pagination, returning page metadata', async () => {
    const { controller, prisma } = makeController();

    const result = await controller.listar(7, {
      page: 2,
      pageSize: 25,
      tipo: 'TECNICO',
      search: '  García  ',
    });

    expect(prisma.persona.count).toHaveBeenCalledWith({
      where: {
        procesoId: 7,
        activo: true,
        tipo: 'TECNICO',
        OR: [
          { apellidos: { contains: 'García', mode: 'insensitive' } },
          { nombres: { contains: 'García', mode: 'insensitive' } },
          { dni: { contains: 'García' } },
        ],
      },
    });
    expect(prisma.persona.findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip: 25,
      take: 25,
      orderBy: [{ apellidos: 'asc' }, { nombres: 'asc' }, { id: 'asc' }],
    }));
    expect(result).toEqual({ data: [{ id: 26 }], total: 51, page: 2, pageSize: 25, totalPages: 3 });
  });

  it('keeps the existing array response when pagination is not requested', async () => {
    const { controller, prisma } = makeController();

    const result = await controller.listar(7, {});

    expect(prisma.persona.count).not.toHaveBeenCalled();
    expect(result).toEqual([{ id: 26 }]);
  });
});
