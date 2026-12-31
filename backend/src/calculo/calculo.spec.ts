import { autoSeleccion, construirGrupos, metricas, PabellonD, tecnicosPara, totales } from './calculo';

const aulas = (n: number, filas = 6, columnas = 5, base = 0) =>
  Array.from({ length: n }, (_, i) => ({ id: base + i + 1, codigo: `Aula ${base + i + 101}`, filas, columnas, disponible: true }));

const pab = (id: number, codigo: string, area: PabellonD['area'], nAulas: number, sel = true, over: number | null = null): PabellonD => ({
  id, codigo, nombre: `Pab ${codigo}`, area, puerta: 'P1', seleccionado: sel, tecnicosOverride: over,
  pisos: [{ numero: 1, nombre: 'Piso 1', aulas: aulas(nAulas, 6, 5, id * 100) }],
});

const admin = { garret: 14, arcos: 8, orientadoresExternos: 12, orientadoresInternos: 16, detectorFacial: 1, imagenTv: 3 };

describe('cálculo de aforo y personal', () => {
  it('aforo = filas × columnas solo de aulas disponibles', () => {
    const p = pab(1, 'ING-01', 'INGENIERIAS', 18);
    p.pisos[0].aulas[0].disponible = false;
    const m = metricas(p);
    expect(m.aulasDisponibles).toBe(17);
    expect(m.aforoTotal).toBe(17 * 30);
  });

  it('Biomédicas no aporta aforo', () => {
    expect(metricas(pab(9, 'BIO-01', 'BIOMEDICAS', 10)).aforoTotal).toBe(0);
  });

  it('aulas desde 72 puestos cuentan como 2 controladores', () => {
    const p = pab(1, 'ING-01', 'INGENIERIAS', 3);
    p.pisos[0].aulas[0].filas = 9;
    p.pisos[0].aulas[0].columnas = 8;
    p.pisos[0].aulas[1].filas = 7;
    p.pisos[0].aulas[1].columnas = 12;
    expect(totales([p], 200, admin).totalControladores).toBe(5);
  });

  it('1 técnico por cada 7 unidades operativas (mínimo 1) y respeta el ajuste manual', () => {
    expect(tecnicosPara(pab(1, 'A', 'SOCIALES', 18), 18)).toBe(3);
    expect(tecnicosPara(pab(1, 'A', 'SOCIALES', 3), 3)).toBe(1);
    expect(tecnicosPara(pab(1, 'A', 'SOCIALES', 18, true, 6), 18)).toBe(6);
    expect(tecnicosPara(pab(1, 'A', 'SOCIALES', 0), 0)).toBe(0);
  });

  it('totales: faltantes, sobrantes y personal', () => {
    const pabs = [pab(1, 'ING-01', 'INGENIERIAS', 18), pab(2, 'SOC-01', 'SOCIALES', 15, false)];
    const t = totales(pabs, 1000, admin);
    expect(t.aforoSeleccionado).toBe(540);
    expect(t.faltantes).toBe(460);
    expect(t.aforoTotalDisponible).toBe(540 + 450);
    expect(t.totalControladores).toBe(18);
    expect(t.totalTecnicos).toBe(3);
    expect(t.granTotalPersonal).toBe(18 + 3 + 3 + 51 + 3);
    expect(totales(pabs, 100, admin).sobrantes).toBe(20);
  });

  it('suma asistentes administrativos solo de aulas con postulantes y los incluye en el total general', () => {
    const p = pab(1, 'SOC-01', 'SOCIALES', 3);
    p.pisos[0].aulas[0].asistentesAdministrativos = 2;
    p.pisos[0].aulas[1].asistentesAdministrativos = 3;
    p.pisos[0].aulas[2].asistentesAdministrativos = 4;

    const t = totales([p], 40, admin);

    expect(t.totalAsistentesAdministrativos).toBe(5);
    expect(t.pabellones[0].asistentesAdministrativos).toBe(5);
    expect(t.granTotalPersonal).toBe(63);
  });

  it('suma asistentes administrativos únicamente en aulas ocupadas en distribución por programa', () => {
    const p = pab(1, 'SOC-01', 'SOCIALES', 3);
    p.pisos[0].aulas[0].asistentesAdministrativos = 2;
    p.pisos[0].aulas[1].asistentesAdministrativos = 3;
    p.pisos[0].aulas[2].asistentesAdministrativos = 4;

    const t = totales([p], 30, admin, new Map([[p.pisos[0].aulas[1].id, 30]]));

    expect(t.totalAsistentesAdministrativos).toBe(3);
    expect(t.pabellones[0].asistentesAdministrativos).toBe(3);
  });

  it('permite usar parcialmente la última aula para llegar exacto a la meta', () => {
    const t = totales([pab(1, 'ING-01', 'INGENIERIAS', 1)], 21, admin);
    expect(t.aforoSeleccionado).toBe(21);
    expect(t.faltantes).toBe(0);
    expect(t.sobrantes).toBe(9);
    expect(t.aulasSeleccionadas).toBe(1);
    expect(t.pabellones[0].aulas[0]).toMatchObject({
      aforo: 30,
      aforoAsignado: 21,
      aforoLibre: 9,
    });
  });

  it('autoselección marca pabellones hasta cubrir el objetivo', () => {
    const pabs = [pab(1, 'A', 'INGENIERIAS', 10), pab(2, 'B', 'INGENIERIAS', 10), pab(3, 'C', 'SOCIALES', 10), pab(4, 'BIO', 'BIOMEDICAS', 10)];
    expect(autoSeleccion(pabs, 500)).toEqual([1, 2]);
    expect(autoSeleccion(pabs, 0)).toEqual([]);
  });

  it('grupos: reparte aulas entre técnicos y usa nombres editados', () => {
    const pabs = [pab(1, 'ING-01', 'INGENIERIAS', 18)];
    const g = construirGrupos(pabs, ['T1', 'T2', 'T3'], ['C1', 'C2'], { 'TEC|ING-01|2': 'Nombre editado' });
    expect(g.map((x) => x.aulas.length)).toEqual([6, 6, 6]);
    expect(g[1].tecnico).toBe('Nombre editado');
    expect(g.map((x) => x.coordinacionPabellonId)).toEqual([1, 1, 1]);
    expect(g.map((x) => x.coordinacionPabellon)).toEqual(['Pab ING-01', 'Pab ING-01', 'Pab ING-01']);
    expect(g[0].aulas[0].controlador).toBe('C1');
    expect(g.flatMap((x) => x.aulas).length).toBe(18);
  });

  it('no reutiliza candidatos cuando el banco es menor que el personal requerido', () => {
    const g = construirGrupos([pab(1, 'ING-01', 'INGENIERIAS', 6)], ['T1'], ['C1'], {});
    expect(g.map((grupo) => grupo.tecnico)).toEqual(['T1']);
    expect(g.flatMap((grupo) => grupo.aulas).filter((aula) => aula.controlador === 'C1')).toHaveLength(1);
  });
});
