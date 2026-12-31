import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PROGRAMAS_ESTUDIO } from '../programas/programas';
import { AulaProgramaInput, ConteoProgramaInput, DestinosProgramaInput, ProcesosService } from './procesos.service';

type DistribucionPersistida = AulaProgramaInput & { pabellonId: number };
type DestinoPersistido = { procesoId: number; programaCodigo: string; pabellonId: number; orden: number };

@Injectable()
export class PostulantesService {
  constructor(private prisma: PrismaService, private procesos: ProcesosService) {}

  async catalogo() {
    const guardados = await this.prisma.programaEstudio.findMany({ orderBy: { codigo: 'asc' } });
    if (guardados.length === 0) {
      await this.prisma.programaEstudio.createMany({
        data: PROGRAMAS_ESTUDIO.map((programa) => ({
          codigo: programa.codigo,
          nombre: programa.nombre,
          area: programa.area,
        })),
      });
      return this.prisma.programaEstudio.findMany({ orderBy: { codigo: 'asc' } });
    }
    return guardados;
  }

  async actualizarCatalogo(codigo: string, nombre: string, area: 'INGENIERIAS' | 'SOCIALES' | 'BIOMEDICAS') {
    const actual = await this.prisma.programaEstudio.findUnique({ where: { codigo } });
    if (!actual) throw new NotFoundException('Programa no encontrado');
    if (!nombre.trim()) throw new BadRequestException('El nombre del programa es obligatorio');
    return this.prisma.programaEstudio.update({
      where: { codigo },
      data: { nombre: nombre.trim(), area },
    });
  }

  async listar(procesoId: number) {
    const proceso = await this.procesos.obtener(procesoId);
    const catalogoProgramas = await this.catalogo();
    const [demandas, destinos, distribuciones, pabellones] = await Promise.all([
      this.prisma.programaDemanda.findMany({ where: { procesoId } }),
      this.prisma.programaDestino.findMany({ where: { procesoId }, orderBy: { orden: 'asc' } }),
      this.prisma.distribucionPrograma.findMany({
        where: { procesoId, cantidad: { gt: 0 } },
        include: { aula: { include: { piso: { include: { pabellon: true } } } } },
      }),
      this.procesos.cargarPabellones(procesoId, proceso.postulantes, false),
    ]);

    const demandaPorCodigo = new Map(demandas.map((item) => [item.programaCodigo, item.cantidad]));
    const destinosPorCodigo = new Map<string, number[]>();
    for (const destino of destinos) {
      const lista = destinosPorCodigo.get(destino.programaCodigo) ?? [];
      lista.push(destino.pabellonId);
      destinosPorCodigo.set(destino.programaCodigo, lista);
    }

    const asignadosPorCodigo = new Map<string, number>();
    const pabellonesAsignadosPorCodigo = new Map<string, Set<number>>();
    const ocupacionPorAula = new Map<number, number>();
    for (const item of distribuciones) {
      ocupacionPorAula.set(item.aulaId, (ocupacionPorAula.get(item.aulaId) ?? 0) + item.cantidad);
    }
    const orden = new Map<string, number>(catalogoProgramas.map((programa, index) => [programa.codigo, index]));
    const catalogo = new Map(catalogoProgramas.map((programa) => [programa.codigo, programa]));
    const distribucion = distribuciones
      .map((item) => {
        const programa = catalogo.get(item.programaCodigo);
        if (!programa) return null;
        asignadosPorCodigo.set(item.programaCodigo, (asignadosPorCodigo.get(item.programaCodigo) ?? 0) + item.cantidad);
        const pabellonesAsignados = pabellonesAsignadosPorCodigo.get(item.programaCodigo) ?? new Set<number>();
        pabellonesAsignados.add(item.aula.piso.pabellon.id);
        pabellonesAsignadosPorCodigo.set(item.programaCodigo, pabellonesAsignados);
        return {
          programaCodigo: item.programaCodigo,
          programa: programa.nombre,
          area: programa.area,
          aulaId: item.aulaId,
          aula: item.aula.codigo,
          piso: item.aula.piso.nombre,
          pabellonId: item.aula.piso.pabellon.id,
          pabellon: item.aula.piso.pabellon.nombre,
          cantidad: item.cantidad,
          capacidadAula: item.aula.filas * item.aula.columnas,
          ocupacionAula: ocupacionPorAula.get(item.aulaId) ?? 0,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) =>
        (orden.get(a.programaCodigo) ?? 0) - (orden.get(b.programaCodigo) ?? 0) ||
        a.pabellon.localeCompare(b.pabellon, 'es') ||
        a.piso.localeCompare(b.piso, 'es') ||
        a.aula.localeCompare(b.aula, 'es'),
      );

    const desglosado = demandas.length > 0;
    const programas = catalogoProgramas.map((programa) => {
      const postulantes = demandaPorCodigo.get(programa.codigo) ?? 0;
      const asignados = asignadosPorCodigo.get(programa.codigo) ?? 0;
      return {
        ...programa,
        postulantes,
        destinosPabellonIds: destinosPorCodigo.get(programa.codigo) ?? [],
        pabellonesAsignadosIds: [...(pabellonesAsignadosPorCodigo.get(programa.codigo) ?? [])],
        asignados,
        pendientes: Math.max(0, postulantes - asignados),
      };
    });
    const asignados = distribucion.reduce((total, item) => total + item.cantidad, 0);
    const sinDesglose = desglosado ? 0 : proceso.postulantes;
    const capacidadDisponible = pabellones
      .filter((pabellon) => pabellon.area !== 'BIOMEDICAS')
      .flatMap((pabellon) => pabellon.pisos.flatMap((piso) => piso.aulas))
      .filter((aula) => aula.disponible)
      .reduce((total, aula) => total + aula.filas * aula.columnas, 0);
    return {
      desglosado,
      totalPostulantes: proceso.postulantes,
      capacidadDisponible,
      deficitCapacidad: Math.max(0, proceso.postulantes - capacidadDisponible),
      sinDesglose,
      asignados,
      pendientes: desglosado
        ? programas.reduce((total, programa) => total + programa.pendientes, 0)
        : sinDesglose,
      programas,
      distribucion,
    };
  }

  async importar(procesoId: number, entradas: ConteoProgramaInput[]) {
    await this.procesos.obtener(procesoId);
    const catalogo = await this.catalogo();
    const validos = new Set<string>(catalogo.map((programa) => programa.codigo));
    const porCodigo = new Map<string, number>();
    for (const entrada of entradas) {
      if (!validos.has(entrada.codigo)) throw new BadRequestException(`Programa no reconocido: ${entrada.codigo}`);
      if (porCodigo.has(entrada.codigo)) throw new BadRequestException(`Programa repetido: ${entrada.codigo}`);
      if (!Number.isInteger(entrada.postulantes) || entrada.postulantes < 0) {
        throw new BadRequestException(`Cantidad no válida para ${entrada.codigo}`);
      }
      porCodigo.set(entrada.codigo, entrada.postulantes);
    }
    if (porCodigo.size !== catalogo.length) {
      throw new BadRequestException('El archivo debe incluir una fila para cada programa del formato');
    }
    const total = [...porCodigo.values()].reduce((suma, cantidad) => suma + cantidad, 0);
    if (total > 200000) throw new BadRequestException('El total de postulantes no puede superar 200,000');

    await this.prisma.$transaction(async (tx) => {
      for (const programa of catalogo) {
        const cantidad = porCodigo.get(programa.codigo)!;
        await tx.programaDemanda.upsert({
          where: { procesoId_programaCodigo: { procesoId, programaCodigo: programa.codigo } },
          update: { cantidad },
          create: { procesoId, programaCodigo: programa.codigo, cantidad },
        });
      }
      await tx.distribucionPrograma.deleteMany({ where: { procesoId } });
      await tx.proceso.update({ where: { id: procesoId }, data: { postulantes: total } });
      await tx.procesoAula.updateMany({ where: { procesoId }, data: { seleccionado: false } });
      await tx.procesoPabellon.updateMany({ where: { procesoId }, data: { seleccionado: false } });
    });
    return this.listar(procesoId);
  }

  async distribuir(procesoId: number, entradas: DestinosProgramaInput[]) {
    const proceso = await this.procesos.obtener(procesoId);
    const catalogo = await this.catalogo();
    const demandas = await this.prisma.programaDemanda.findMany({ where: { procesoId } });
    if (demandas.length !== catalogo.length) {
      throw new BadRequestException('Primero carga el total de postulantes por programa');
    }
    const codigos = new Set(demandas.map((item) => item.programaCodigo));
    const destinoPorCodigo = new Map<string, number[]>();
    for (const destino of entradas) {
      if (!codigos.has(destino.codigo)) throw new BadRequestException(`Programa no reconocido: ${destino.codigo}`);
      if (destinoPorCodigo.has(destino.codigo)) throw new BadRequestException(`Programa repetido: ${destino.codigo}`);
      if (new Set(destino.pabellonIds).size !== destino.pabellonIds.length) {
        throw new BadRequestException(`Hay pabellones repetidos en ${destino.codigo}`);
      }
      destinoPorCodigo.set(destino.codigo, destino.pabellonIds);
    }
    if (destinoPorCodigo.size !== demandas.length) {
      throw new BadRequestException('Se requiere indicar los destinos de todos los programas');
    }

    const pabs = await this.procesos.cargarPabellones(procesoId, proceso.postulantes, false);
    const pabellonPorId = new Map(pabs.map((pabellon) => [pabellon.id, pabellon]));
    const programaPorCodigo = new Map(catalogo.map((programa) => [programa.codigo, programa]));
    const areasDestinoPorGrupo = new Map<string, Set<string>>();
    for (const [codigo, ids] of destinoPorCodigo) {
      const programa = programaPorCodigo.get(codigo)!;
      const areasDestino = new Set<string>();
      for (const id of ids) {
        const pabellon = pabellonPorId.get(id);
        if (!pabellon || pabellon.area === 'BIOMEDICAS') {
          throw new BadRequestException('Elige pabellones disponibles para el examen');
        }
        areasDestino.add(pabellon.area);
      }
      if (areasDestino.size > 1) {
        throw new BadRequestException(`${programa.nombre} solo puede ubicarse en un área de pabellones`);
      }
      const areasGrupo = areasDestinoPorGrupo.get(programa.area) ?? new Set<string>();
      for (const area of areasDestino) areasGrupo.add(area);
      areasDestinoPorGrupo.set(programa.area, areasGrupo);
    }
    for (const [areaPrograma, areasDestino] of areasDestinoPorGrupo) {
      if (areasDestino.size > 1) {
        throw new BadRequestException(`Todos los programas de ${areaPrograma} deben ubicarse en una sola área de pabellones`);
      }
    }

    const indicePrograma = new Map<string, number>(
      catalogo.map((programa, index) => [programa.codigo, index]),
    );
    const pabellonesDisponibles = pabs
      .filter((pabellon) => pabellon.area !== 'BIOMEDICAS')
      .filter((pabellon) => pabellon.pisos.some((piso) => piso.aulas.some((aula) => aula.disponible)));
    const demandaPorOrden = [...demandas].sort((a, b) =>
      (indicePrograma.get(a.programaCodigo) ?? 0) - (indicePrograma.get(b.programaCodigo) ?? 0),
    );
    const ocupacion = new Map<number, number>();
    const items: DistribucionPersistida[] = [];
    const asignarEnPabellones = (codigo: string, cantidadInicial: number, pabellonIds: number[]) => {
      let pendientes = cantidadInicial;
      for (const pabellonId of pabellonIds) {
        const pabellon = pabellonPorId.get(pabellonId)!;
        for (const piso of pabellon.pisos) {
          for (const aula of piso.aulas) {
            if (!aula.disponible || pendientes === 0) continue;
            const capacidad = aula.filas * aula.columnas;
            const disponible = capacidad - (ocupacion.get(aula.id) ?? 0);
            if (disponible <= 0) continue;
            const cantidad = Math.min(pendientes, disponible);
            items.push({ codigo, aulaId: aula.id, postulantes: cantidad, pabellonId });
            ocupacion.set(aula.id, (ocupacion.get(aula.id) ?? 0) + cantidad);
            pendientes -= cantidad;
          }
          if (pendientes === 0) break;
        }
        if (pendientes === 0) break;
      }
      return pendientes;
    };
    const pabellonesPorArea = (area: string) =>
      pabellonesDisponibles.filter((pabellon) => pabellon.area === area);
    const capacidadLibre = (area: string) => pabellonesPorArea(area)
      .flatMap((pabellon) => pabellon.pisos.flatMap((piso) => piso.aulas))
      .filter((aula) => aula.disponible)
      .reduce((total, aula) => total + aula.filas * aula.columnas - (ocupacion.get(aula.id) ?? 0), 0);
    const asignarEnArea = (codigo: string, cantidad: number, area: string, preferidos: number[]) => {
      const enArea = new Set(pabellonesPorArea(area).map((pabellon) => pabellon.id));
      const preferidosValidos = preferidos.filter((id) => enArea.has(id));
      const pendientes = asignarEnPabellones(codigo, cantidad, preferidosValidos);
      return asignarEnPabellones(
        codigo,
        pendientes,
        pabellonesPorArea(area).map((pabellon) => pabellon.id).filter((id) => !preferidosValidos.includes(id)),
      );
    };

    for (const areaPrograma of ['BIOMEDICAS', 'INGENIERIAS', 'SOCIALES']) {
      const programasGrupo = demandaPorOrden.filter(
        (demanda) => programaPorCodigo.get(demanda.programaCodigo)!.area === areaPrograma,
      );
      const primeraPreferencia = areaPrograma === 'BIOMEDICAS'
        ? destinoPorCodigo.get('BIO_MEDICINA')?.[0] ?? programasGrupo
          .map((demanda) => destinoPorCodigo.get(demanda.programaCodigo)?.[0])
          .find((id): id is number => id !== undefined)
        : programasGrupo
          .map((demanda) => destinoPorCodigo.get(demanda.programaCodigo)?.[0])
          .find((id): id is number => id !== undefined);
      const areaDestino = primeraPreferencia
        ? pabellonPorId.get(primeraPreferencia)!.area
        : capacidadLibre('INGENIERIAS') >= capacidadLibre('SOCIALES') ? 'INGENIERIAS' : 'SOCIALES';
      for (const demanda of programasGrupo) {
        asignarEnArea(
          demanda.programaCodigo,
          demanda.cantidad,
          areaDestino,
          destinoPorCodigo.get(demanda.programaCodigo) ?? [],
        );
      }
    }

    const destinos: DestinoPersistido[] = [...destinoPorCodigo.entries()].flatMap(([codigo, pabellonIds]) =>
      pabellonIds.map((pabellonId, orden) => ({ procesoId, programaCodigo: codigo, pabellonId, orden })),
    );
    await this.persistirDistribucion(procesoId, items, destinos);
    return this.listar(procesoId);
  }

  async guardarDistribucion(procesoId: number, entradas: AulaProgramaInput[]) {
    await this.procesos.obtener(procesoId);
    const catalogo = await this.catalogo();
    const demandas = await this.prisma.programaDemanda.findMany({ where: { procesoId } });
    if (demandas.length !== catalogo.length) {
      throw new BadRequestException('Primero carga el total de postulantes por programa');
    }
    const demandaPorCodigo = new Map(demandas.map((item) => [item.programaCodigo, item.cantidad]));
    const aulaPorId = new Map<number, {
      pabellonId: number;
      areaPabellon: string;
      capacidad: number;
      disponible: boolean;
    }>();
    const aulaIds = [...new Set(entradas.map((item) => item.aulaId))];
    if (aulaIds.length) {
      const aulas = await this.prisma.aula.findMany({
        where: { id: { in: aulaIds } },
        select: {
          id: true,
          filas: true,
          columnas: true,
          disponible: true,
          piso: { select: { pabellonId: true, pabellon: { select: { area: true } } } },
        },
      });
      for (const aula of aulas) {
        aulaPorId.set(aula.id, {
          pabellonId: aula.piso.pabellonId,
          areaPabellon: aula.piso.pabellon.area,
          capacidad: aula.filas * aula.columnas,
          disponible: aula.disponible,
        });
      }
    }

    const vistos = new Set<string>();
    const porPrograma = new Map<string, number>();
    const porAula = new Map<number, number>();
    const areaPorGrupo = new Map<string, string>();
    const programaPorCodigo = new Map(catalogo.map((programa) => [programa.codigo, programa]));
    const items: DistribucionPersistida[] = [];
    for (const entrada of entradas) {
      const programa = programaPorCodigo.get(entrada.codigo);
      if (!demandaPorCodigo.has(entrada.codigo) || !programa) throw new BadRequestException(`Programa no reconocido: ${entrada.codigo}`);
      if (!Number.isInteger(entrada.postulantes) || entrada.postulantes < 0) {
        throw new BadRequestException(`Cantidad no válida para ${entrada.codigo}`);
      }
      const clave = `${entrada.codigo}|${entrada.aulaId}`;
      if (vistos.has(clave)) throw new BadRequestException('Hay aulas repetidas en la distribución');
      vistos.add(clave);
      if (entrada.postulantes === 0) continue;
      const aula = aulaPorId.get(entrada.aulaId);
      if (!aula || !aula.disponible || aula.areaPabellon === 'BIOMEDICAS') {
        throw new BadRequestException('La distribución incluye un aula no disponible para el examen');
      }
      const areaAsignada = areaPorGrupo.get(programa.area);
      if (areaAsignada && areaAsignada !== aula.areaPabellon) {
        throw new BadRequestException(`Todos los programas de ${programa.area} deben ubicarse en una sola área de pabellones`);
      }
      const sumaPrograma = (porPrograma.get(entrada.codigo) ?? 0) + entrada.postulantes;
      if (sumaPrograma > demandaPorCodigo.get(entrada.codigo)!) {
        throw new BadRequestException(`La distribución supera el total de ${entrada.codigo}`);
      }
      const sumaAula = (porAula.get(entrada.aulaId) ?? 0) + entrada.postulantes;
      if (sumaAula > aula.capacidad) throw new BadRequestException(`Se supera el aforo del aula ${entrada.aulaId}`);
      areaPorGrupo.set(programa.area, aula.areaPabellon);
      porPrograma.set(entrada.codigo, sumaPrograma);
      porAula.set(entrada.aulaId, sumaAula);
      items.push({ ...entrada, pabellonId: aula.pabellonId });
    }

    await this.persistirDistribucion(procesoId, items);
    return this.listar(procesoId);
  }

  async limpiarDistribucion(procesoId: number) {
    await this.procesos.obtener(procesoId);
    await this.prisma.$transaction(async (tx) => {
      await tx.distribucionPrograma.deleteMany({ where: { procesoId } });
      await tx.programaDestino.deleteMany({ where: { procesoId } });
      await tx.procesoAula.updateMany({ where: { procesoId }, data: { seleccionado: false } });
      await tx.procesoPabellon.updateMany({ where: { procesoId }, data: { seleccionado: false } });
    });
    return this.listar(procesoId);
  }

  private async persistirDistribucion(
    procesoId: number,
    items: DistribucionPersistida[],
    destinos?: DestinoPersistido[],
  ) {
    const aulaIds = [...new Set(items.map((item) => item.aulaId))];
    const pabellonIds = [...new Set(items.map((item) => item.pabellonId))];
    await this.prisma.$transaction(async (tx) => {
      if (destinos) {
        await tx.programaDestino.deleteMany({ where: { procesoId } });
        if (destinos.length) await tx.programaDestino.createMany({ data: destinos });
      }
      await tx.distribucionPrograma.deleteMany({ where: { procesoId } });
      if (items.length) {
        await tx.distribucionPrograma.createMany({
          data: items.map(({ codigo, aulaId, postulantes }) => ({
            procesoId,
            programaCodigo: codigo,
            aulaId,
            cantidad: postulantes,
          })),
        });
      }
      await tx.procesoAula.updateMany({ where: { procesoId }, data: { seleccionado: false } });
      for (const aulaId of aulaIds) {
        await tx.procesoAula.upsert({
          where: { procesoId_aulaId: { procesoId, aulaId } },
          update: { seleccionado: true },
          create: { procesoId, aulaId, seleccionado: true },
        });
      }
      await tx.procesoPabellon.updateMany({ where: { procesoId }, data: { seleccionado: false } });
      for (const pabellonId of pabellonIds) {
        await tx.procesoPabellon.upsert({
          where: { procesoId_pabellonId: { procesoId, pabellonId } },
          update: { seleccionado: true },
          create: { procesoId, pabellonId, seleccionado: true },
        });
      }
    });
  }
}
