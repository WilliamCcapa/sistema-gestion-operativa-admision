import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Proceso, TipoPersona } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  construirGrupos, metricas, PabellonD, ParamsAdmin, tecnicosPara, totales,
} from '../calculo/calculo';

export interface DatosProceso {
  nombre?: string;
  postulantes?: number;
  fechaExamen?: string | null;
  turno?: string;
  garret?: number;
  arcos?: number;
  orientadoresExternos?: number;
  orientadoresInternos?: number;
  detectorFacial?: number;
  imagenTv?: number;
}

@Injectable()
export class ProcesosService {
  constructor(private prisma: PrismaService) {}

  listar() {
    return this.prisma.proceso.findMany({ orderBy: { id: 'desc' } });
  }

  async activo() {
    const p = (await this.prisma.proceso.findFirst({ where: { activo: true } })) ?? (await this.prisma.proceso.findFirst({ orderBy: { id: 'desc' } }));
    if (!p) throw new NotFoundException('No hay procesos registrados');
    return p;
  }

  async obtener(id: number) {
    const p = await this.prisma.proceso.findUnique({ where: { id } });
    if (!p) throw new NotFoundException('Proceso no encontrado');
    return p;
  }

  async crear(datos: DatosProceso & { nombre: string }) {
    const nombre = datos.nombre.trim();
    if (nombre.length < 3) throw new BadRequestException('El nombre del proceso debe tener al menos 3 caracteres');
    const duplicado = await this.prisma.proceso.findFirst({
      where: { nombre: { equals: nombre, mode: 'insensitive' } },
    });
    if (duplicado) throw new ConflictException('Ya existe un proceso con ese nombre');
    const hayActivo = (await this.prisma.proceso.count({ where: { activo: true } })) > 0;
    const fechaExamen = datos.fechaExamen ? new Date(`${datos.fechaExamen}T12:00:00`) : null;
    if (datos.fechaExamen && Number.isNaN(fechaExamen?.getTime())) {
      throw new BadRequestException('La fecha del examen no es válida');
    }
    return this.prisma.proceso.create({
      data: {
        nombre,
        postulantes: datos.postulantes,
        fechaExamen,
        turno: datos.turno?.trim().toUpperCase() || 'MAÑANA',
        activo: !hayActivo,
      },
    });
  }

  async actualizar(id: number, datos: DatosProceso) {
    const actual = await this.obtener(id);
    const nombre = datos.nombre?.trim();
    if (datos.nombre !== undefined && (!nombre || nombre.length < 3)) {
      throw new BadRequestException('El nombre del proceso debe tener al menos 3 caracteres');
    }
    if (nombre) {
      const duplicado = await this.prisma.proceso.findFirst({
        where: { id: { not: id }, nombre: { equals: nombre, mode: 'insensitive' } },
      });
      if (duplicado) throw new ConflictException('Ya existe un proceso con ese nombre');
    }
    let fechaExamen: Date | null | undefined;
    if (datos.fechaExamen !== undefined) {
      fechaExamen = datos.fechaExamen ? new Date(`${datos.fechaExamen}T12:00:00`) : null;
      if (datos.fechaExamen && Number.isNaN(fechaExamen?.getTime())) {
        throw new BadRequestException('La fecha del examen no es válida');
      }
    }
    await this.prisma.proceso.update({
      where: { id },
      data: {
        ...(datos.nombre !== undefined ? { nombre } : {}),
        ...(datos.postulantes !== undefined ? { postulantes: datos.postulantes } : {}),
        ...(datos.garret !== undefined ? { garret: datos.garret } : {}),
        ...(datos.arcos !== undefined ? { arcos: datos.arcos } : {}),
        ...(datos.orientadoresExternos !== undefined ? { orientadoresExternos: datos.orientadoresExternos } : {}),
        ...(datos.orientadoresInternos !== undefined ? { orientadoresInternos: datos.orientadoresInternos } : {}),
        ...(datos.detectorFacial !== undefined ? { detectorFacial: datos.detectorFacial } : {}),
        ...(datos.imagenTv !== undefined ? { imagenTv: datos.imagenTv } : {}),
        ...(fechaExamen !== undefined ? { fechaExamen } : {}),
        ...(datos.turno !== undefined ? { turno: datos.turno.trim().toUpperCase() } : {}),
      },
    });
    const tiposAfectados: TipoPersona[] = [];
    if (datos.postulantes !== undefined && datos.postulantes !== actual.postulantes) {
      tiposAfectados.push('CONTROLADOR', 'TECNICO', 'GUARDERO');
    }
    if (datos.garret !== undefined && datos.garret !== actual.garret) tiposAfectados.push('GARRET');
    if (datos.arcos !== undefined && datos.arcos !== actual.arcos) tiposAfectados.push('ARCOS');
    if (datos.orientadoresExternos !== undefined && datos.orientadoresExternos !== actual.orientadoresExternos) tiposAfectados.push('ORIENTADOR_EXTERNO');
    if (datos.orientadoresInternos !== undefined && datos.orientadoresInternos !== actual.orientadoresInternos) tiposAfectados.push('ORIENTADOR_INTERNO');
    if (datos.detectorFacial !== undefined && datos.detectorFacial !== actual.detectorFacial) tiposAfectados.push('DETECTOR_FACIAL');
    if (datos.imagenTv !== undefined && datos.imagenTv !== actual.imagenTv) tiposAfectados.push('IMAGEN_TV');
    if (tiposAfectados.length) {
      await this.prisma.persona.updateMany({
        where: { procesoId: id, tipo: { in: tiposAfectados } },
        data: { seleccionado: false, ordenSorteo: null },
      });
    }
    if (datos.postulantes !== undefined) await this.autoseleccionar(id);
    return this.obtener(id);
  }

  async eliminar(id: number) {
    const proceso = await this.obtener(id);
    const restantes = await this.prisma.proceso.findMany({ where: { id: { not: id } }, orderBy: { id: 'desc' } });
    if (!restantes.length) throw new BadRequestException('No se puede eliminar el único proceso registrado');
    const reemplazo = restantes[0];
    await this.prisma.$transaction(async (tx) => {
      if (proceso.activo) {
        await tx.proceso.updateMany({ data: { activo: false } });
        await tx.proceso.update({ where: { id: reemplazo.id }, data: { activo: true } });
      }
      await tx.proceso.delete({ where: { id } });
    });
    return { eliminado: id, procesoActivoId: proceso.activo ? reemplazo.id : undefined };
  }

  async activar(id: number) {
    await this.obtener(id);
    await this.prisma.$transaction([
      this.prisma.proceso.updateMany({ data: { activo: false } }),
      this.prisma.proceso.update({ where: { id }, data: { activo: true } }),
    ]);
    return this.obtener(id);
  }

  /** Pabellones con la selección propia del proceso, en el formato que usa el cálculo. */
  async cargarPabellones(procesoId: number, postulantes: number): Promise<PabellonD[]> {
    const [pabs, sel, selAulas] = await Promise.all([
      this.prisma.pabellon.findMany({
        orderBy: { id: 'asc' },
        include: { pisos: { orderBy: { numero: 'asc' }, include: { aulas: { orderBy: { id: 'asc' } } } } },
      }),
      this.prisma.procesoPabellon.findMany({ where: { procesoId } }),
      this.prisma.procesoAula.findMany({ where: { procesoId } }),
    ]);
    const porPab = new Map(sel.map((s) => [s.pabellonId, s]));
    const porAula = new Map(selAulas.map((s) => [s.aulaId, s.seleccionado]));
    const resultado = pabs.map((p) => ({
      id: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      area: p.area,
      puerta: p.puerta,
      seleccionPabellon: porPab.get(p.id)?.seleccionado ?? false,
      seleccionado: porPab.get(p.id)?.seleccionado ?? false,
      tecnicosOverride: porPab.get(p.id)?.tecnicosOverride ?? null,
      pisos: p.pisos.map((pi) => ({
        numero: pi.numero,
        nombre: pi.nombre,
        aulas: pi.aulas.map((a) => {
          return {
            id: a.id,
            codigo: a.codigo,
            filas: a.filas,
            columnas: a.columnas,
            disponible: a.disponible,
            seleccionada: porAula.has(a.id)
              ? porAula.get(a.id) === true
              : (porPab.get(p.id)?.seleccionado ?? false),
          };
        }),
      })),
    }));
    let restantes = postulantes;
    for (const pabellon of resultado) {
      for (const piso of pabellon.pisos) {
        for (const aula of piso.aulas) {
          if (!aula.disponible || !aula.seleccionada) continue;
          if (restantes <= 0) aula.seleccionada = false;
          else restantes = Math.max(0, restantes - aula.filas * aula.columnas);
        }
      }
      pabellon.seleccionado = pabellon.pisos.some((piso) =>
        piso.aulas.some((aula) => aula.seleccionada),
      );
    }
    return resultado;
  }

  private paramsAdmin(p: Proceso): ParamsAdmin {
    return { garret: p.garret, arcos: p.arcos, orientadoresExternos: p.orientadoresExternos, orientadoresInternos: p.orientadoresInternos, detectorFacial: p.detectorFacial, imagenTv: p.imagenTv };
  }

  async resumen(id: number) {
    const proceso = await this.obtener(id);
    const pabs = await this.cargarPabellones(id, proceso.postulantes);
    return { proceso, ...totales(pabs, proceso.postulantes, this.paramsAdmin(proceso)) };
  }

  private async exigirPabellonUsable(pabellonId: number) {
    const pab = await this.prisma.pabellon.findUnique({ where: { id: pabellonId } });
    if (!pab) throw new NotFoundException('Pabellón no encontrado');
    if (pab.area === 'BIOMEDICAS') throw new BadRequestException('Biomédicas no se usa para el examen');
    return pab;
  }

  async seleccionar(procesoId: number, pabellonId: number, seleccionado: boolean) {
    const proceso = await this.obtener(procesoId);
    await this.exigirPabellonUsable(pabellonId);
    const aulas = await this.prisma.aula.findMany({
      where: { piso: { pabellonId } },
      select: { id: true, disponible: true },
    });
    if (seleccionado) {
      if (!aulas.some((aula) => aula.disponible)) {
        throw new BadRequestException('El pabellón no tiene aulas disponibles');
      }
      const actual = await this.prisma.procesoPabellon.findUnique({
        where: { procesoId_pabellonId: { procesoId, pabellonId } },
      });
      if (!actual?.seleccionado) {
        const resumen = await this.resumen(procesoId);
        if (resumen.aforoSeleccionado >= proceso.postulantes) {
          throw new BadRequestException(
            `La meta de ${proceso.postulantes} postulantes ya está cubierta.`,
          );
        }
      }
    }
    await this.prisma.$transaction([
      this.prisma.procesoAula.deleteMany({
        where: { procesoId, aulaId: { in: aulas.map((aula) => aula.id) } },
      }),
      this.prisma.procesoPabellon.upsert({
        where: { procesoId_pabellonId: { procesoId, pabellonId } },
        update: { seleccionado },
        create: { procesoId, pabellonId, seleccionado },
      }),
    ]);
    return this.resumen(procesoId);
  }

  async seleccionarAula(procesoId: number, aulaId: number, seleccionado: boolean) {
    const proceso = await this.obtener(procesoId);
    const aula = await this.prisma.aula.findUnique({
      where: { id: aulaId },
      include: { piso: { include: { pabellon: true } } },
    });
    if (!aula) throw new NotFoundException('Aula no encontrada');
    if (!aula.disponible) throw new BadRequestException('Esta aula no está disponible');
    if (aula.piso.pabellon.area === 'BIOMEDICAS') throw new BadRequestException('Biomédicas no se usa para el examen');

    if (seleccionado) {
      const resumen = await this.resumen(procesoId);
      const actual = await this.prisma.procesoAula.findUnique({
        where: { procesoId_aulaId: { procesoId, aulaId } },
      });
      if (actual?.seleccionado) return resumen;
      if (resumen.aforoSeleccionado >= proceso.postulantes) {
        throw new BadRequestException(
          `La meta de ${proceso.postulantes} postulantes ya está cubierta.`,
        );
      }
    }

    await this.prisma.procesoAula.upsert({
      where: { procesoId_aulaId: { procesoId, aulaId } },
      update: { seleccionado },
      create: { procesoId, aulaId, seleccionado },
    });
    return this.resumen(procesoId);
  }

  async seleccionarTodos(procesoId: number, seleccionado: boolean) {
    if (seleccionado) return this.autoseleccionar(procesoId);
    await this.obtener(procesoId);
    await this.prisma.procesoAula.deleteMany({ where: { procesoId } });
    await this.prisma.procesoPabellon.updateMany({ where: { procesoId }, data: { seleccionado: false } });
    return this.resumen(procesoId);
  }

  async autoseleccionar(procesoId: number) {
    const proceso = await this.obtener(procesoId);
    const pabs = await this.cargarPabellones(procesoId, proceso.postulantes);
    const elegidos = new Set<number>();
    let acumulado = 0;
    for (const pab of pabs) {
      if (pab.area === 'BIOMEDICAS') continue;
      for (const piso of pab.pisos) {
        for (const aula of piso.aulas) {
          if (!aula.disponible) continue;
          const aforo = aula.filas * aula.columnas;
          if (acumulado >= proceso.postulantes) break;
          elegidos.add(aula.id);
          acumulado += aforo;
        }
        if (acumulado >= proceso.postulantes) break;
      }
      if (acumulado >= proceso.postulantes) break;
    }
    const todasAulas = await this.prisma.aula.findMany({
      where: { disponible: true, piso: { pabellon: { area: { not: 'BIOMEDICAS' } } } },
      select: { id: true },
    });
    await this.prisma.$transaction(
      [
        ...todasAulas.map((aula) =>
          this.prisma.procesoAula.upsert({
            where: { procesoId_aulaId: { procesoId, aulaId: aula.id } },
            update: { seleccionado: elegidos.has(aula.id) },
            create: { procesoId, aulaId: aula.id, seleccionado: elegidos.has(aula.id) },
          }),
        ),
        this.prisma.procesoPabellon.updateMany({ where: { procesoId }, data: { seleccionado: false } }),
      ],
    );
    return this.resumen(procesoId);
  }

  async ajustarTecnicos(procesoId: number, pabellonId: number, delta: number) {
    const proceso = await this.obtener(procesoId);
    const pab = (await this.cargarPabellones(procesoId, proceso.postulantes)).find((p) => p.id === pabellonId);
    if (!pab) throw new NotFoundException('Pabellón no encontrado');
    const m = metricas(pab);
    if (m.aulasDisponibles === 0) throw new BadRequestException('El pabellón no tiene aulas disponibles');
    const nuevo = Math.max(1, Math.min(m.aulasDisponibles, tecnicosPara(pab, m.aulasDisponibles) + delta));
    await this.prisma.procesoPabellon.upsert({
      where: { procesoId_pabellonId: { procesoId, pabellonId } },
      update: { tecnicosOverride: nuevo },
      create: { procesoId, pabellonId, tecnicosOverride: nuevo },
    });
    return this.resumen(procesoId);
  }

  async asignaciones(procesoId: number) {
  const proceso = await this.obtener(procesoId);
  const [pabs, personas, editados] = await Promise.all([
    this.cargarPabellones(procesoId, proceso.postulantes),
    this.prisma.persona.findMany({ where: { activo: true, seleccionado: true, procesoId }, orderBy: [{ ordenSorteo: 'asc' }, { id: 'asc' }] }),
    this.prisma.asignacion.findMany({ where: { procesoId } }),
  ]);
  const overrides = Object.fromEntries(editados.map((e) => [e.clave, e.nombre]));
  const nombreCompleto = (p: { apellidos: string; nombres: string }) => `${p.apellidos}, ${p.nombres}`;
  const grupos = construirGrupos(
    pabs,
    personas.filter((p) => p.tipo === 'TECNICO').map(nombreCompleto),
    personas.filter((p) => p.tipo === 'CONTROLADOR').map(nombreCompleto),
    overrides,
  );
  return { grupos, totalRaciones: grupos.reduce((s, g) => s + 1 + g.aulas.length, 0) };
  }

  async sortearPersonal(procesoId: number, tipo: TipoPersona, personaIds: number[]) {
    const proceso = await this.obtener(procesoId);
    const resumen = await this.resumen(procesoId);
    const requeridos: Partial<Record<TipoPersona, number>> = {
      CONTROLADOR: resumen.totalControladores,
      TECNICO: resumen.totalTecnicos,
      GUARDERO: resumen.totalGuarderos,
      GARRET: proceso.garret,
      ARCOS: proceso.arcos,
      ORIENTADOR_EXTERNO: proceso.orientadoresExternos,
      ORIENTADOR_INTERNO: proceso.orientadoresInternos,
      DETECTOR_FACIAL: proceso.detectorFacial,
      IMAGEN_TV: proceso.imagenTv,
    };
    const cantidad = requeridos[tipo] ?? 0;
    if (resumen.faltantes > 0) throw new BadRequestException('Completa la selección de aulas antes de sortear personal');
    if (personaIds.length !== cantidad) {
      throw new BadRequestException(`Debes sortear exactamente ${cantidad} personas para este tipo`);
    }
    if (new Set(personaIds).size !== personaIds.length) {
      throw new BadRequestException('El resultado del sorteo contiene personas repetidas');
    }
    const candidatos = await this.prisma.persona.findMany({
      where: { procesoId, tipo, activo: true, id: { in: personaIds } },
      select: { id: true },
    });
    if (candidatos.length !== personaIds.length) {
      throw new BadRequestException('Todos los seleccionados deben ser candidatos activos de este proceso y tipo');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.persona.updateMany({
        where: { procesoId, tipo },
        data: { seleccionado: false, ordenSorteo: null },
      });
      for (const [index, personaId] of personaIds.entries()) {
        await tx.persona.update({
          where: { id: personaId, procesoId },
          data: { seleccionado: true, ordenSorteo: index + 1 },
        });
      }
    });
    return this.prisma.persona.findMany({
      where: { procesoId, tipo, seleccionado: true },
      orderBy: { ordenSorteo: 'asc' },
    });
  }

  async renombrar(procesoId: number, clave: string, nombre: string) {
    await this.obtener(procesoId);
    const resumen = await this.resumen(procesoId);
    if (resumen.faltantes > 0) throw new BadRequestException('Completa la selección de aulas antes de asignar personal');
    const limpio = nombre.trim();
    if (!limpio) {
      await this.prisma.asignacion.deleteMany({ where: { procesoId, clave } });
    } else {
      await this.prisma.asignacion.upsert({
        where: { procesoId_clave: { procesoId, clave } },
        update: { nombre: limpio },
        create: { procesoId, clave, nombre: limpio },
      });
    }
    return this.asignaciones(procesoId);
  }
}
