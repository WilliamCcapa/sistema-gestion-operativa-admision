import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PROGRAMAS_ESTUDIO } from '../programas/programas';
import { PostulantesService } from './postulantes.service';
import { ProcesosService } from './procesos.service';

describe('PostulantesService', () => {
  const primerCodigo = PROGRAMAS_ESTUDIO[0].codigo;
  const demandas = PROGRAMAS_ESTUDIO.map((programa) => ({
    programaCodigo: programa.codigo,
    cantidad: programa.codigo === primerCodigo ? 7 : 0,
  }));
  const pabellon = {
    id: 1,
    codigo: 'ING-01',
    nombre: 'Ingenierías',
    area: 'INGENIERIAS' as const,
    puerta: 'Principal',
    seleccionado: false,
    tecnicosOverride: null,
    pisos: [{
      numero: 1,
      nombre: 'Piso 1',
      aulas: [
        { id: 11, codigo: 'A1', filas: 1, columnas: 3, disponible: true },
        { id: 12, codigo: 'A2', filas: 1, columnas: 2, disponible: true },
      ],
    }],
  };

  function crearServicio() {
    const tx = {
      programaDestino: { deleteMany: jest.fn(), createMany: jest.fn() },
      distribucionPrograma: { deleteMany: jest.fn(), createMany: jest.fn() },
      procesoAula: { updateMany: jest.fn(), upsert: jest.fn() },
      procesoPabellon: { updateMany: jest.fn(), upsert: jest.fn() },
    };
    const prisma = {
      programaDemanda: { findMany: jest.fn().mockResolvedValue(demandas) },
      programaDestino: { findMany: jest.fn().mockResolvedValue([]) },
      distribucionPrograma: { findMany: jest.fn().mockResolvedValue([]) },
      aula: { findMany: jest.fn() },
      $transaction: jest.fn((callback: (transaction: typeof tx) => Promise<void>) => callback(tx)),
    };
    const procesos = {
      obtener: jest.fn().mockResolvedValue({ id: 5, postulantes: 7 }),
      cargarPabellones: jest.fn().mockResolvedValue([pabellon]),
    };
    return {
      servicio: new PostulantesService(
        prisma as unknown as PrismaService,
        procesos as unknown as ProcesosService,
      ),
      procesos,
      prisma,
      tx,
    };
  }

  it('distribuye en orden sin superar la capacidad de las aulas', async () => {
    const { servicio, tx } = crearServicio();
    const destinos = PROGRAMAS_ESTUDIO.map((programa) => ({
      codigo: programa.codigo,
      pabellonIds: programa.area === 'SOCIALES' ? [] : [1],
    }));

    await servicio.distribuir(5, destinos);

    expect(tx.distribucionPrograma.createMany).toHaveBeenCalledWith({
      data: [
        { procesoId: 5, programaCodigo: primerCodigo, aulaId: 11, cantidad: 3 },
        { procesoId: 5, programaCodigo: primerCodigo, aulaId: 12, cantidad: 2 },
      ],
    });
  });

  it('allows different programs to share a pavilion and its remaining classroom capacity', async () => {
    const { servicio, prisma, procesos, tx } = crearServicio();
    const segundoCodigo = PROGRAMAS_ESTUDIO[1].codigo;
    prisma.programaDemanda.findMany.mockResolvedValue(demandas.map((demanda) => ({
      ...demanda,
      cantidad: demanda.programaCodigo === primerCodigo || demanda.programaCodigo === segundoCodigo ? 4 : 0,
    })));
    procesos.obtener.mockResolvedValue({ id: 5, postulantes: 8 });
    const destinos = PROGRAMAS_ESTUDIO.map((programa) => ({
      codigo: programa.codigo,
      pabellonIds: programa.area === 'SOCIALES' ? [] : [1],
    }));

    await servicio.distribuir(5, destinos);

    expect(tx.distribucionPrograma.createMany).toHaveBeenCalledWith({
      data: [
        { procesoId: 5, programaCodigo: primerCodigo, aulaId: 11, cantidad: 3 },
        { procesoId: 5, programaCodigo: primerCodigo, aulaId: 12, cantidad: 1 },
        { procesoId: 5, programaCodigo: segundoCodigo, aulaId: 12, cantidad: 1 },
      ],
    });
  });

  it('uses other available pavilions for programs without a preferred destination', async () => {
    const { servicio, prisma, procesos, tx } = crearServicio();
    const segundoCodigo = PROGRAMAS_ESTUDIO[1].codigo;
    prisma.programaDemanda.findMany.mockResolvedValue(demandas.map((demanda) => ({
      ...demanda,
      cantidad: demanda.programaCodigo === primerCodigo ? 3 : demanda.programaCodigo === segundoCodigo ? 2 : 0,
    })));
    procesos.obtener.mockResolvedValue({ id: 5, postulantes: 5 });
    const destinos = PROGRAMAS_ESTUDIO.map((programa) => ({
      codigo: programa.codigo,
      pabellonIds: programa.codigo === primerCodigo ? [1] : [],
    }));

    await servicio.distribuir(5, destinos);

    expect(tx.distribucionPrograma.createMany).toHaveBeenCalledWith({
      data: [
        { procesoId: 5, programaCodigo: primerCodigo, aulaId: 11, cantidad: 3 },
        { procesoId: 5, programaCodigo: segundoCodigo, aulaId: 12, cantidad: 2 },
      ],
    });
  });

  it('uses the area preferred for medicine for every biomedical program', async () => {
    const { servicio, prisma, procesos, tx } = crearServicio();
    const segundoCodigo = PROGRAMAS_ESTUDIO[1].codigo;
    prisma.programaDemanda.findMany.mockResolvedValue(demandas.map((demanda) => ({
      ...demanda,
      cantidad: demanda.programaCodigo === primerCodigo || demanda.programaCodigo === segundoCodigo ? 2 : 0,
    })));
    procesos.obtener.mockResolvedValue({ id: 5, postulantes: 4 });
    procesos.cargarPabellones.mockResolvedValue([
      { ...pabellon, pisos: [{ ...pabellon.pisos[0], aulas: [{ ...pabellon.pisos[0].aulas[0], filas: 1, columnas: 1 }] }] },
      { ...pabellon, id: 2, codigo: 'SOC-01', area: 'SOCIALES', pisos: [{ ...pabellon.pisos[0], aulas: [{ id: 21, codigo: 'B1', filas: 1, columnas: 1, disponible: true }] }] },
      { ...pabellon, id: 3, codigo: 'SOC-02', area: 'SOCIALES', pisos: [{ ...pabellon.pisos[0], aulas: [{ id: 31, codigo: 'C1', filas: 1, columnas: 2, disponible: true }] }] },
    ]);
    const destinos = PROGRAMAS_ESTUDIO.map((programa) => ({
      codigo: programa.codigo,
      pabellonIds: programa.codigo === 'BIO_MEDICINA' ? [2] : [],
    }));

    await servicio.distribuir(5, destinos);

    expect(tx.distribucionPrograma.createMany).toHaveBeenCalledWith({
      data: [
        { procesoId: 5, programaCodigo: primerCodigo, aulaId: 21, cantidad: 1 },
        { procesoId: 5, programaCodigo: primerCodigo, aulaId: 31, cantidad: 1 },
        { procesoId: 5, programaCodigo: segundoCodigo, aulaId: 31, cantidad: 1 },
      ],
    });
  });

  it('allows engineering programs to be assigned to social pavilions without splitting', async () => {
    const { servicio, prisma, procesos, tx } = crearServicio();
    const codigoIngenieria = 'ING_ARQUITECTURA';
    prisma.programaDemanda.findMany.mockResolvedValue(demandas.map((demanda) => ({
      ...demanda,
      cantidad: demanda.programaCodigo === codigoIngenieria ? 3 : 0,
    })));
    procesos.obtener.mockResolvedValue({ id: 5, postulantes: 3 });
    procesos.cargarPabellones.mockResolvedValue([
      { ...pabellon, pisos: [{ ...pabellon.pisos[0], aulas: [{ ...pabellon.pisos[0].aulas[0], filas: 1, columnas: 1 }] }] },
      { ...pabellon, id: 2, codigo: 'SOC-01', area: 'SOCIALES', pisos: [{ ...pabellon.pisos[0], aulas: [{ id: 21, codigo: 'B1', filas: 1, columnas: 2, disponible: true }] }] },
    ]);
    const destinos = PROGRAMAS_ESTUDIO.map((programa) => ({
      codigo: programa.codigo,
      pabellonIds: programa.codigo === codigoIngenieria ? [2] : [],
    }));

    await servicio.distribuir(5, destinos);

    expect(tx.distribucionPrograma.createMany).toHaveBeenCalledWith({
      data: [{ procesoId: 5, programaCodigo: codigoIngenieria, aulaId: 21, cantidad: 2 }],
    });
  });

  it('uses one preferred pavilion area for every program in the same study area', async () => {
    const { servicio, prisma, procesos, tx } = crearServicio();
    const primerProgramaIngenieria = 'ING_ARQUITECTURA';
    const segundoProgramaIngenieria = 'ING_FISICA';
    prisma.programaDemanda.findMany.mockResolvedValue(demandas.map((demanda) => ({
      ...demanda,
      cantidad: demanda.programaCodigo === primerProgramaIngenieria || demanda.programaCodigo === segundoProgramaIngenieria ? 2 : 0,
    })));
    procesos.obtener.mockResolvedValue({ id: 5, postulantes: 4 });
    procesos.cargarPabellones.mockResolvedValue([
      pabellon,
      { ...pabellon, id: 2, codigo: 'SOC-01', area: 'SOCIALES', pisos: [{ ...pabellon.pisos[0], aulas: [{ id: 21, codigo: 'B1', filas: 1, columnas: 4, disponible: true }] }] },
    ]);
    const destinos = PROGRAMAS_ESTUDIO.map((programa) => ({
      codigo: programa.codigo,
      pabellonIds: programa.codigo === primerProgramaIngenieria ? [2] : [],
    }));

    await servicio.distribuir(5, destinos);

    expect(tx.distribucionPrograma.createMany).toHaveBeenCalledWith({
      data: [
        { procesoId: 5, programaCodigo: primerProgramaIngenieria, aulaId: 21, cantidad: 2 },
        { procesoId: 5, programaCodigo: segundoProgramaIngenieria, aulaId: 21, cantidad: 2 },
      ],
    });
  });

  it('rejects different preferred areas across programs in the same study area', async () => {
    const { servicio, procesos } = crearServicio();
    procesos.cargarPabellones.mockResolvedValue([
      pabellon,
      { ...pabellon, id: 2, codigo: 'SOC-01', area: 'SOCIALES' },
    ]);
    const destinos = PROGRAMAS_ESTUDIO.map((programa) => ({
      codigo: programa.codigo,
      pabellonIds: programa.codigo === 'ING_ARQUITECTURA' ? [1] : programa.codigo === 'ING_FISICA' ? [2] : [],
    }));

    await expect(servicio.distribuir(5, destinos)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects biomedical preferences that span both available areas', async () => {
    const { servicio, procesos } = crearServicio();
    procesos.cargarPabellones.mockResolvedValue([
      pabellon,
      { ...pabellon, id: 2, codigo: 'SOC-01', area: 'SOCIALES' },
    ]);
    const destinos = PROGRAMAS_ESTUDIO.map((programa) => ({
      codigo: programa.codigo,
      pabellonIds: programa.codigo === primerCodigo ? [1, 2] : [],
    }));

    await expect(servicio.distribuir(5, destinos)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects different area preferences across biomedical programs', async () => {
    const { servicio, procesos } = crearServicio();
    procesos.cargarPabellones.mockResolvedValue([
      pabellon,
      { ...pabellon, id: 2, codigo: 'SOC-01', area: 'SOCIALES' },
    ]);
    const destinos = PROGRAMAS_ESTUDIO.map((programa) => ({
      codigo: programa.codigo,
      pabellonIds: programa.codigo === primerCodigo ? [1] : programa.codigo === 'BIO_MEDICINA' ? [2] : [],
    }));

    await expect(servicio.distribuir(5, destinos)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('reports the exact shortage when physical capacity is below the program demand', async () => {
    const { servicio } = crearServicio();

    const resultado = await servicio.listar(5);

    expect(resultado).toMatchObject({
      capacidadDisponible: 5,
      deficitCapacidad: 2,
      pendientes: 7,
    });
  });

  it('allows manual adjustments in automatically chosen pavilions', async () => {
    const { servicio, prisma, tx } = crearServicio();
    prisma.aula.findMany.mockResolvedValue([{
      id: 11,
      filas: 1,
      columnas: 3,
      disponible: true,
      piso: { pabellonId: 1, pabellon: { area: 'INGENIERIAS' } },
    }]);

    await servicio.guardarDistribucion(5, [{
      codigo: primerCodigo,
      aulaId: 11,
      postulantes: 3,
    }]);

    expect(tx.distribucionPrograma.createMany).toHaveBeenCalledWith({
      data: [{ procesoId: 5, programaCodigo: primerCodigo, aulaId: 11, cantidad: 3 }],
    });
  });

  it('manually splits programs across chosen classrooms in the same pavilion', async () => {
    const { servicio, prisma, procesos, tx } = crearServicio();
    const medicina = 'BIO_MEDICINA';
    const biologia = 'BIO_BIOLOGIA';
    prisma.programaDemanda.findMany.mockResolvedValue(demandas.map((demanda) => ({
      ...demanda,
      cantidad: demanda.programaCodigo === medicina ? 7 : demanda.programaCodigo === biologia ? 2 : 0,
    })));
    procesos.obtener.mockResolvedValue({ id: 5, postulantes: 9 });
    prisma.aula.findMany.mockResolvedValue([
      { id: 11, filas: 1, columnas: 5, disponible: true, piso: { pabellonId: 1, pabellon: { area: 'INGENIERIAS' } } },
      { id: 12, filas: 1, columnas: 2, disponible: true, piso: { pabellonId: 1, pabellon: { area: 'INGENIERIAS' } } },
      { id: 13, filas: 1, columnas: 2, disponible: true, piso: { pabellonId: 1, pabellon: { area: 'INGENIERIAS' } } },
    ]);

    await servicio.guardarDistribucion(5, [
      { codigo: medicina, aulaId: 11, postulantes: 5 },
      { codigo: medicina, aulaId: 12, postulantes: 2 },
      { codigo: biologia, aulaId: 13, postulantes: 2 },
    ]);

    expect(tx.distribucionPrograma.createMany).toHaveBeenCalledWith({
      data: [
        { procesoId: 5, programaCodigo: medicina, aulaId: 11, cantidad: 5 },
        { procesoId: 5, programaCodigo: medicina, aulaId: 12, cantidad: 2 },
        { procesoId: 5, programaCodigo: biologia, aulaId: 13, cantidad: 2 },
      ],
    });
  });

  it('clears the current distribution, pavilion preferences and legacy room selections', async () => {
    const { servicio, tx } = crearServicio();

    await servicio.limpiarDistribucion(5);

    expect(tx.distribucionPrograma.deleteMany).toHaveBeenCalledWith({ where: { procesoId: 5 } });
    expect(tx.programaDestino.deleteMany).toHaveBeenCalledWith({ where: { procesoId: 5 } });
    expect(tx.procesoAula.updateMany).toHaveBeenCalledWith({
      where: { procesoId: 5 },
      data: { seleccionado: false },
    });
    expect(tx.procesoPabellon.updateMany).toHaveBeenCalledWith({
      where: { procesoId: 5 },
      data: { seleccionado: false },
    });
  });

  it('rechaza ajustes manuales que exceden el aforo del aula', async () => {
    const { servicio, prisma } = crearServicio();
    prisma.programaDestino.findMany.mockResolvedValue([{ programaCodigo: primerCodigo, pabellonId: 1 }]);
    prisma.aula.findMany.mockResolvedValue([{
      id: 11,
      filas: 1,
      columnas: 3,
      disponible: true,
      piso: { pabellonId: 1, pabellon: { area: 'INGENIERIAS' } },
    }]);

    await expect(servicio.guardarDistribucion(5, [{
      codigo: primerCodigo,
      aulaId: 11,
      postulantes: 4,
    }])).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects manual assignments of one program across different areas', async () => {
    const { servicio, prisma } = crearServicio();
    prisma.aula.findMany.mockResolvedValue([
      { id: 11, filas: 1, columnas: 3, disponible: true, piso: { pabellonId: 1, pabellon: { area: 'INGENIERIAS' } } },
      { id: 12, filas: 1, columnas: 3, disponible: true, piso: { pabellonId: 2, pabellon: { area: 'SOCIALES' } } },
    ]);

    await expect(servicio.guardarDistribucion(5, [
      { codigo: primerCodigo, aulaId: 11, postulantes: 2 },
      { codigo: primerCodigo, aulaId: 12, postulantes: 2 },
    ])).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects biomedical programs assigned to different areas', async () => {
    const { servicio, prisma } = crearServicio();
    prisma.aula.findMany.mockResolvedValue([
      { id: 11, filas: 1, columnas: 3, disponible: true, piso: { pabellonId: 1, pabellon: { area: 'INGENIERIAS' } } },
      { id: 12, filas: 1, columnas: 3, disponible: true, piso: { pabellonId: 2, pabellon: { area: 'SOCIALES' } } },
    ]);

    await expect(servicio.guardarDistribucion(5, [
      { codigo: 'BIO_MEDICINA', aulaId: 11, postulantes: 2 },
      { codigo: 'BIO_BIOLOGIA', aulaId: 12, postulantes: 2 },
    ])).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows engineering and social programs in either area when each stays together', async () => {
    const { servicio, prisma, tx } = crearServicio();
    const codigoIngenieria = 'ING_ARQUITECTURA';
    const codigoSociales = 'SOC_ADMINISTRACION';
    prisma.programaDemanda.findMany.mockResolvedValue(demandas.map((demanda) => ({
      ...demanda,
      cantidad: demanda.programaCodigo === codigoIngenieria || demanda.programaCodigo === codigoSociales ? 2 : 0,
    })));
    prisma.aula.findMany.mockResolvedValue([
      { id: 11, filas: 1, columnas: 2, disponible: true, piso: { pabellonId: 1, pabellon: { area: 'INGENIERIAS' } } },
      { id: 12, filas: 1, columnas: 2, disponible: true, piso: { pabellonId: 2, pabellon: { area: 'SOCIALES' } } },
    ]);

    await servicio.guardarDistribucion(5, [
      { codigo: codigoIngenieria, aulaId: 12, postulantes: 2 },
      { codigo: codigoSociales, aulaId: 11, postulantes: 2 },
    ]);

    expect(tx.distribucionPrograma.createMany).toHaveBeenCalledWith({
      data: [
        { procesoId: 5, programaCodigo: codigoIngenieria, aulaId: 12, cantidad: 2 },
        { procesoId: 5, programaCodigo: codigoSociales, aulaId: 11, cantidad: 2 },
      ],
    });
  });

  it('rejects programs in the same study area when their pavilion areas differ', async () => {
    const { servicio, prisma } = crearServicio();
    const primerProgramaIngenieria = 'ING_ARQUITECTURA';
    const segundoProgramaIngenieria = 'ING_FISICA';
    prisma.programaDemanda.findMany.mockResolvedValue(demandas.map((demanda) => ({
      ...demanda,
      cantidad: demanda.programaCodigo === primerProgramaIngenieria || demanda.programaCodigo === segundoProgramaIngenieria ? 2 : 0,
    })));
    prisma.aula.findMany.mockResolvedValue([
      { id: 11, filas: 1, columnas: 2, disponible: true, piso: { pabellonId: 1, pabellon: { area: 'INGENIERIAS' } } },
      { id: 12, filas: 1, columnas: 2, disponible: true, piso: { pabellonId: 2, pabellon: { area: 'SOCIALES' } } },
    ]);

    await expect(servicio.guardarDistribucion(5, [
      { codigo: primerProgramaIngenieria, aulaId: 11, postulantes: 2 },
      { codigo: segundoProgramaIngenieria, aulaId: 12, postulantes: 2 },
    ])).rejects.toBeInstanceOf(BadRequestException);
  });
});
