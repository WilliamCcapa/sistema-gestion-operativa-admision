/**
 * Reglas de negocio (funciones puras, sin base de datos).
 *  - Aforo de un aula = filas × columnas (solo si el aula está disponible).
 *  - 1 controlador por aula abierta.
 *  - 1 controlador por aula normal; aulas desde 72 puestos cuentan como 2.
 *  - Técnicos y guarderos por unidades efectivas de pabellón (≈7 aulas normales por técnico).
 *  - Biomédicas no se usa para el examen.
 */
export type AreaT = 'INGENIERIAS' | 'SOCIALES' | 'BIOMEDICAS';

export interface AulaD {
  id: number;
  codigo: string;
  filas: number;
  columnas: number;
  disponible: boolean;
  seleccionada?: boolean;
  asistentesAdministrativos?: number;
}
export interface PisoD { numero: number; nombre: string; aulas: AulaD[] }
export interface PabellonD {
  id: number;
  codigo: string;
  nombre: string;
  area: AreaT;
  puerta: string;
  seleccionado: boolean;
  seleccionPabellon?: boolean;
  tecnicosOverride: number | null;
  pisos: PisoD[];
}
export interface ParamsAdmin { garret: number; arcos: number; orientadoresExternos: number; orientadoresInternos: number; detectorFacial: number; imagenTv: number }

export const AULAS_POR_TECNICO = 7;

export const aforoAula = (a: AulaD) => a.filas * a.columnas;

export const controladoresAula = (a: AulaD) => aforoAula(a) >= 72 ? 2 : 1;

export function unidadesOperativasAulas(aulas: readonly AulaD[]): number {
  return aulas.reduce((total, aula) => total + controladoresAula(aula), 0);
}

export function metricas(p: PabellonD) {
  const aulas: (AulaD & { pisoNombre: string; aforo: number })[] = [];
  const todasAulas: (AulaD & { pisoNombre: string; aforo: number })[] = [];
  let totalAulas = 0;
  let aforoTotal = 0;
  if (p.area !== 'BIOMEDICAS') {
    for (const piso of p.pisos) {
      for (const a of piso.aulas) {
        totalAulas++;
        if (a.disponible || a.disponible === false) {
          todasAulas.push({ ...a, pisoNombre: piso.nombre, aforo: aforoAula(a) });
        }
        if (a.disponible && (a.seleccionada === undefined || a.seleccionada)) {
          const aforo = aforoAula(a);
          aforoTotal += aforo;
          aulas.push({ ...a, pisoNombre: piso.nombre, aforo });
        }
      }
    }
  }
  return {
    totalAulas,
    aulasDisponibles: aulas.length,
    aulasDisponiblesTotales: todasAulas.filter((a) => a.disponible).length,
    aforoTotal,
    aulas,
    todasAulas,
  };
}

export function tecnicosPara(p: PabellonD, aulasDisponibles: number): number {
  if (aulasDisponibles === 0) return 0;
  if (p.tecnicosOverride !== null && p.tecnicosOverride >= 1) return Math.min(p.tecnicosOverride, aulasDisponibles);
  const aulasActivas = p.pisos.flatMap((piso) => piso.aulas).filter((aula) =>
    aula.disponible && (aula.seleccionada === undefined || aula.seleccionada));
  const unidades = unidadesOperativasAulas(aulasActivas);
  return Math.max(1, Math.min(aulasDisponibles, Math.ceil((unidades || aulasDisponibles) / AULAS_POR_TECNICO)));
}

export function resumenPabellones(pabs: PabellonD[]) {
  return pabs.map((p) => {
    const m = metricas(p);
    const activo = p.seleccionado && p.area !== 'BIOMEDICAS' && m.aulasDisponibles > 0;
    const tecnicos = activo ? tecnicosPara(p, m.aulasDisponibles) : 0;
    const controladores = activo
      ? m.aulas.reduce((total, aula) => total + controladoresAula(aula), 0)
      : 0;
    return {
      id: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      area: p.area,
      puerta: p.puerta,
      seleccionado: p.seleccionado,
      seleccionPabellon: p.seleccionPabellon ?? false,
      pisos: p.pisos.length,
      totalAulas: m.totalAulas,
      aulasDisponibles: m.aulasDisponiblesTotales,
      aforo: m.aforoTotal,
      controladores,
      tecnicos,
      guarderos: tecnicos,
      asistentesAdministrativos: 0,
      aulas: m.todasAulas.map((a) => ({
        ...a,
        seleccionada: a.seleccionada ?? p.seleccionado,
        aforoAsignado: 0,
        aforoLibre: 0,
      })),
    };
  });
}

export function totales(
  pabs: PabellonD[],
  postulantes: number,
  admin: ParamsAdmin,
  aforoPorAula?: ReadonlyMap<number, number>,
) {
  const filas = resumenPabellones(pabs);
  let aforoIng = 0, aforoSoc = 0, aforoSel = 0, sobrantes = 0, aulasSel = 0, ctrl = 0, tec = 0;
  let asistentesAdministrativos = 0;
  let restantes = postulantes;
  for (const f of filas) {
    let aulasActivas = 0;
    let controladoresPabellon = 0;
    f.aulas = f.aulas.map((a) => {
      if (!a.disponible) return { ...a, aforoAsignado: 0, aforoLibre: 0 };
      if (f.area === 'INGENIERIAS') aforoIng += a.aforo;
      if (f.area === 'SOCIALES') aforoSoc += a.aforo;
      if (!aforoPorAula && !a.seleccionada) return { ...a, aforoAsignado: 0, aforoLibre: 0 };

      const aforoAsignado = aforoPorAula
        ? aforoPorAula.get(a.id) ?? 0
        : Math.min(a.aforo, restantes);
      if (!aforoPorAula) restantes -= aforoAsignado;
      const aforoLibre = a.aforo - aforoAsignado;
      if (aforoAsignado > 0) {
        aulasActivas++;
        aulasSel++;
        aforoSel += aforoAsignado;
        sobrantes += aforoLibre;
        asistentesAdministrativos += a.asistentesAdministrativos ?? 0;
        controladoresPabellon += controladoresAula(a);
      }
      return { ...a, aforoAsignado, aforoLibre };
    });
    f.aforo = f.aulas.reduce((s, aula) => s + aula.aforoAsignado, 0);
    f.controladores = controladoresPabellon;
    f.asistentesAdministrativos = f.aulas.reduce(
      (total, aula) => total + (aula.aforoAsignado > 0 ? aula.asistentesAdministrativos ?? 0 : 0),
      0,
    );
    f.seleccionado = aulasActivas > 0;
    const pabellon = pabs.find((p) => p.id === f.id);
    f.tecnicos = pabellon ? tecnicosPara(pabellon, aulasActivas) : 0;
    f.guarderos = f.tecnicos;
    if (aulasActivas > 0) {
      ctrl += f.controladores;
      tec += f.tecnicos;
    }
  }
  const administrativos = admin.garret + admin.arcos + admin.orientadoresExternos + admin.orientadoresInternos + admin.detectorFacial;
  return {
    aforoDisponibleIng: aforoIng,
    aforoDisponibleSoc: aforoSoc,
    aforoTotalDisponible: aforoIng + aforoSoc,
    totalPostulantes: postulantes,
    aforoSeleccionado: aforoSel,
    faltantes: Math.max(0, postulantes - aforoSel),
    sobrantes,
    aulasSeleccionadas: aulasSel,
    totalControladores: ctrl,
    totalTecnicos: tec,
    totalGuarderos: tec,
    totalAsistentesAdministrativos: asistentesAdministrativos,
    totalAdministrativos: administrativos,
    imagenTv: admin.imagenTv,
    granTotalPersonal: ctrl + tec + tec + administrativos + asistentesAdministrativos + admin.imagenTv,
    pabellones: filas,
  };
}

/** Marca pabellones en orden hasta cubrir el objetivo de postulantes. Devuelve los ids seleccionados. */
export function autoSeleccion(pabs: PabellonD[], objetivo: number): number[] {
  let acumulado = 0;
  const ids: number[] = [];
  for (const p of pabs) {
    if (p.area === 'BIOMEDICAS') continue;
    const aforo = metricas(p).aforoTotal;
    if (acumulado < objetivo && aforo > 0) {
      ids.push(p.id);
      acumulado += aforo;
    }
  }
  return ids;
}

export const claveTecnico = (codigo: string, n: number) => `TEC|${codigo}|${n}`;
export const claveControlador = (codigo: string, aulaId: number) => `CTRL|${codigo}|${aulaId}`;

export interface GrupoAula { id: number; codigo: string; pisoNombre: string; aforo: number; ctrlClave: string; controlador: string }
export interface GrupoTecnico {
  clave: string;
  numero: number;
  pabellonId: number;
  pabellon: string;
  coordinacionPabellonId: number;
  coordinacionPabellon: string;
  area: AreaT;
  puerta: string;
  tecnico: string;
  aulas: GrupoAula[];
}

/**
 * Reparte las aulas abiertas de cada pabellón seleccionado entre sus técnicos (≈5 por técnico)
 * y asigna los nombres sorteados; los nombres editados (overrides) tienen prioridad.
 */
export function construirGrupos(
  pabs: PabellonD[],
  bancoTecnicos: string[],
  bancoControladores: string[],
  overrides: Record<string, string>,
): GrupoTecnico[] {
  const grupos: GrupoTecnico[] = [];
  let tIdx = 0;
  let cIdx = 0;
  const pick = (banco: string[], i: number, vacio: string) => banco[i] ?? vacio;

  for (const p of pabs) {
    const m = metricas(p);
    if (!p.seleccionado || p.area === 'BIOMEDICAS' || m.aulasDisponibles === 0) continue;
    const nTec = tecnicosPara(p, m.aulasDisponibles);
    const base = Math.floor(m.aulas.length / nTec);
    const resto = m.aulas.length % nTec;
    let cursor = 0;
    for (let t = 0; t < nTec; t++) {
      const cantidad = base + (t < resto ? 1 : 0);
      const slice = m.aulas.slice(cursor, cursor + cantidad);
      cursor += cantidad;
      const clave = claveTecnico(p.codigo, t + 1);
      const tecnico = overrides[clave] ?? pick(bancoTecnicos, tIdx, 'Técnico pendiente de sorteo');
      tIdx++;
      grupos.push({
        clave,
        numero: tIdx,
        pabellonId: p.id,
        pabellon: p.nombre,
        coordinacionPabellonId: p.id,
        coordinacionPabellon: p.nombre,
        area: p.area,
        puerta: p.puerta,
        tecnico,
        aulas: slice.map((a) => {
          const ctrlClave = claveControlador(p.codigo, a.id);
          const controlador = overrides[ctrlClave] ?? pick(bancoControladores, cIdx, 'Controlador pendiente de sorteo');
          cIdx++;
          return { id: a.id, codigo: a.codigo, pisoNombre: a.pisoNombre, aforo: a.aforo, ctrlClave, controlador };
        }),
      });
    }
  }
  return grupos;
}
