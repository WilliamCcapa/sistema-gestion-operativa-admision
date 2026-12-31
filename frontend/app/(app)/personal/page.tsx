'use client';

import { useState } from 'react';
import * as XLSX from 'xlsx';
import Link from 'next/link';
import {
  ArrowRight,
  Camera,
  DoorOpen,
  Download,
  ShieldCheck,
  Users,
  UserRoundCheck,
} from 'lucide-react';
import { useAforo } from '@/context/AforoContext';

type Vista = 'operativo' | 'complementario';
type AreaPersonal = 'TODAS' | 'INGENIERIAS' | 'SOCIALES';

const GRUPOS_ADMIN = [
  {
    titulo: 'Control de accesos',
    detalle: 'Personal para puertas y equipos de revisión.',
    Icon: ShieldCheck,
    items: [
      ['garret', 'Encargados de Garret', 'Detectores manuales en puertas'],
      ['arcos', 'Encargados de arcos', 'Control de arcos detectores'],
      ['detectorFacial', 'Encargado del detector facial', 'Personal administrativo a cargo del reconocimiento facial'],
    ],
  },
  {
    titulo: 'Orientación',
    detalle: 'Apoyo para el ingreso y circulación en el campus.',
    Icon: DoorOpen,
    items: [
      ['orientadoresExternos', 'Orientadores externos', 'Perímetro y filas de ingreso'],
      ['orientadoresInternos', 'Orientadores internos', 'Guía dentro del campus'],
    ],
  },
] as const;

export default function Personal() {
  const { resumen, proceso, d, editarProceso, ajustarTecnicos, puede } = useAforo();
  const puedeEditarPersonal = puede('PERSONAL', 'editar');
  const puedeEditarProceso = puede('PROCESOS', 'editar');
  const [vista, setVista] = useState<Vista>('operativo');
  const [area, setArea] = useState<AreaPersonal>('TODAS');
  if (!proceso) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        No hay un proceso activo para calcular el personal.
      </section>
    );
  }
  if (!resumen) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        Cargando el resumen del proceso…
      </section>
    );
  }
  const r = resumen;
  const p = proceso;
  const filas = r.pabellones.filter((x) => x.controladores > 0);
  const filasVisibles = area === 'TODAS' ? filas : filas.filter((x) => x.area === area);
  const areas = [
    { id: 'TODAS' as const, nombre: 'Todas las áreas', pabellones: filas.length, aulas: r.aulasSeleccionadas, controladores: r.totalControladores, tecnicos: r.totalTecnicos },
    ...(['INGENIERIAS', 'SOCIALES'] as const).map((id) => {
      const lista = filas.filter((x) => x.area === id);
      return {
        id,
        nombre: id === 'INGENIERIAS' ? 'Ingenierías' : 'Sociales',
        pabellones: lista.length,
        aulas: lista.reduce((total, item) => total + item.controladores, 0),
        controladores: lista.reduce((total, item) => total + item.controladores, 0),
        tecnicos: lista.reduce((total, item) => total + item.tecnicos, 0),
      };
    }),
  ];

  const resumenes = [
    { titulo: 'Aulas habilitadas', valor: r.aulasSeleccionadas, icon: DoorOpen, color: 'text-unsa-guinda', fondo: 'bg-rose-50' },
    { titulo: 'Controladores', valor: r.totalControladores, icon: UserRoundCheck, color: 'text-blue-700', fondo: 'bg-blue-50' },
    { titulo: 'Técnicos + guarderos', valor: `${r.totalTecnicos} + ${r.totalGuarderos}`, icon: Users, color: 'text-emerald-700', fondo: 'bg-emerald-50' },
    { titulo: 'Asistentes administrativos', valor: r.totalAsistentesAdministrativos, icon: Users, color: 'text-violet-700', fondo: 'bg-violet-50' },
    { titulo: 'Personal total', valor: d.granTotalPersonal, icon: Users, color: 'text-amber-700', fondo: 'bg-amber-50' },
  ] as const;

  function descargarPersonalNecesario() {
    const libro = XLSX.utils.book_new();

    const areasHoja = [
      { id: 'SOCIALES' as const, titulo: 'AREA DE SOCIALES', nombre: 'SOCIALES' },
      { id: 'INGENIERIAS' as const, titulo: 'AREA DE INGENIERIAS', nombre: 'INGEN' },
      { id: 'BIOMEDICAS' as const, titulo: 'AREA DE BIOMEDICAS', nombre: 'BIOME' },
    ];

    for (const area of areasHoja) {
      const pabellonesArea = filas.filter((item) => item.area === area.id);
      const matriz: (string | number)[][] = [[area.titulo]];
      let aforoTotalArea = 0;
      let controladoresTotales = 0;
      let tecnicosTotales = 0;
      let guarderosTotales = 0;
      let asistentesTotales = 0;

      if (pabellonesArea.length === 0) {
        matriz.push([], ['No hay pabellones habilitados en esta área']);
      }

      for (const pabellon of pabellonesArea) {
        const aulas = pabellon.aulas.filter((aula) => aula.disponible && aula.aforoAsignado > 0);
        matriz.push([]);
        matriz.push([pabellon.nombre]);
        matriz.push(['Pabellón', 'Aula', 'Piso', 'Filas', 'Cols.', 'aforo', 'CONTROLADOR', 'TECNICOS', 'GUARDEROS', 'ASISTENTE ADM']);

        const filasTecnico = new Set<number>();
        const cantidadTecnicos = pabellon.tecnicos;
        if (aulas.length > 0 && cantidadTecnicos > 0) {
          for (let i = 0; i < cantidadTecnicos; i++) {
            filasTecnico.add(Math.floor((i * aulas.length) / cantidadTecnicos));
          }
        }

        let aforoPabellon = 0;
        let controladoresPabellon = 0;
        let asistentesPabellon = 0;
        aulas.forEach((aula, indice) => {
          const controladoresAula = aula.aforo >= 72 ? 2 : 1;
          const tieneTecnico = filasTecnico.has(indice);
          const asistentesAula = indice === 0 ? pabellon.asistentesAdministrativos : 0;
          aforoPabellon += aula.aforoAsignado;
          controladoresPabellon += controladoresAula;
          asistentesPabellon += asistentesAula;
          matriz.push([
            pabellon.nombre,
            aula.codigo,
            aula.pisoNombre,
            aula.filas,
            aula.columnas,
            aula.aforoAsignado,
            controladoresAula,
            tieneTecnico ? 1 : '',
            tieneTecnico ? 1 : '',
            asistentesAula || '',
          ]);
        });

        matriz.push([
          '',
          '',
          '',
          '',
          '',
          aforoPabellon,
          controladoresPabellon,
          pabellon.tecnicos,
          pabellon.guarderos,
          asistentesPabellon,
        ]);

        aforoTotalArea += aforoPabellon;
        controladoresTotales += controladoresPabellon;
        tecnicosTotales += pabellon.tecnicos;
        guarderosTotales += pabellon.guarderos;
        asistentesTotales += asistentesPabellon;
        matriz.push([]);
      }

      matriz.push([]);
      matriz.push(['', '', '', '', 'AFOROS', 'POSTULANTES', 'CONTROLADOR', 'TECNICOS', 'GUARDEROS', 'ASISTENTE ADM']);
      matriz.push(['', '', '', '', '', aforoTotalArea, controladoresTotales, tecnicosTotales, guarderosTotales, asistentesTotales]);

      const hoja = XLSX.utils.aoa_to_sheet(matriz);
      hoja['!cols'] = [
        { wch: 34 }, { wch: 12 }, { wch: 12 }, { wch: 8 }, { wch: 8 },
        { wch: 14 }, { wch: 15 }, { wch: 12 }, { wch: 12 }, { wch: 18 },
      ];
      hoja['!merges'] = [];
      matriz.forEach((fila, indice) => {
        if (fila.length === 1 && (fila[0] === area.titulo || (pabellonesArea.some((p) => p.nombre === fila[0]) && fila[0]))) {
          hoja['!merges']!.push({ s: { r: indice, c: 0 }, e: { r: indice, c: 9 } });
        }
      });
      const rangoFilas = matriz.length;
      hoja['!rows'] = Array.from({ length: rangoFilas }, () => ({ hpt: 20 }));
      for (let r = 0; r < rangoFilas; r++) {
        const fila = matriz[r];
        for (let c = 0; c < 10; c++) {
          const direccion = XLSX.utils.encode_cell({ r, c });
          if (!hoja[direccion]) continue;
          const esTitulo = c === 0 && (
            fila[0] === area.titulo ||
            pabellonesArea.some((p) => p.nombre === fila[0])
          );
          const esCabecera = fila[0] === 'Pabellón' && fila[6] === 'CONTROLADOR';
          const esResumen = fila[4] === 'AFOROS';
          hoja[direccion].s = {
            border: {
              top: { style: 'thin', color: { rgb: '94A3B8' } },
              bottom: { style: 'thin', color: { rgb: '94A3B8' } },
              left: { style: 'thin', color: { rgb: '94A3B8' } },
              right: { style: 'thin', color: { rgb: '94A3B8' } },
            },
            fill: esTitulo
              ? { patternType: 'solid', fgColor: { rgb: '690B1D' } }
              : esCabecera
                ? { patternType: 'solid', fgColor: { rgb: 'F1F5F9' } }
                : esResumen
                  ? { patternType: 'solid', fgColor: { rgb: 'FEE2E2' } }
                  : undefined,
            font: esTitulo
              ? { bold: true, color: { rgb: 'FFFFFF' } }
              : esCabecera
                ? { bold: true, color: { rgb: '334155' } }
                : { color: { rgb: '1E293B' } },
            alignment: {
              horizontal: c >= 6 && c <= 9 ? 'center' : c === 5 ? 'right' : 'left',
              vertical: 'center',
            },
          };
        }
      }
      XLSX.utils.book_append_sheet(libro, hoja, area.nombre);
    }

    const complementario = [
      ['PERSONAL COMPLEMENTARIO'],
      ['Cargo', 'Cantidad'],
      ['Encargados de Garret', p.garret],
      ['Encargados de arcos', p.arcos],
      ['Orientadores externos', p.orientadoresExternos],
      ['Orientadores internos', p.orientadoresInternos],
      ['Encargado del detector facial', p.detectorFacial],
      ['Personal de Imagen Institucional y UNSA TV', p.imagenTv],
      ['Asistentes administrativos', r.totalAsistentesAdministrativos],
      [],
      ['TOTAL GENERAL', d.granTotalPersonal],
    ];
    const hojaComplementario = XLSX.utils.aoa_to_sheet(complementario);
    hojaComplementario['!cols'] = [{ wch: 48 }, { wch: 12 }];
    hojaComplementario['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } }];
    XLSX.utils.book_append_sheet(libro, hojaComplementario, 'COMPLEMENTARIO');

    XLSX.writeFile(libro, `personal_necesario_proceso_${p.id}.xlsx`);
  }

  return (
    <section className="tab-content space-y-5">
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold text-unsa-guinda uppercase tracking-widest">Paso 4 • Dotación de recursos humanos</span>
          <h2 className="text-lg font-bold text-slate-900 mt-1">Cálculo de personal</h2>
          <p className="text-xs text-slate-500 mt-1">Revisa el equipo que requiere cada aula y ajusta el personal de apoyo.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={descargarPersonalNecesario}
            disabled={r.aulasSeleccionadas === 0}
            className="inline-flex items-center justify-center gap-2 shrink-0 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            Descargar personal necesario
          </button>
          <Link
            href="/asignacion"
            className="px-4 py-2.5 bg-unsa-guinda hover:bg-unsa-guindaDark text-white text-xs font-semibold rounded-xl shadow-xs transition-colors inline-flex items-center justify-center gap-2 shrink-0"
          >
            <span>Asignar nombres</span><ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {resumenes.map(({ titulo, valor, icon: Icon, color, fondo }) => (
          <div key={titulo} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${fondo} ${color}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-slate-500 uppercase block truncate">{titulo}</span>
              <span className={`text-xl font-extrabold leading-tight block ${color}`}>{valor}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div role="tablist" aria-label="Secciones del cálculo de personal" className="flex border-b border-slate-200 px-3 sm:px-5 overflow-x-auto">
          <button
            type="button"
            role="tab"
            id="tab-operativo"
            aria-selected={vista === 'operativo'}
            aria-controls="panel-operativo"
            onClick={() => setVista('operativo')}
            className={`px-4 py-3.5 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${vista === 'operativo' ? 'border-unsa-guinda text-unsa-guinda' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
          >
            Por pabellón <span className="ml-1.5 text-[10px] opacity-70">{r.aulasSeleccionadas} aulas</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-complementario"
            aria-selected={vista === 'complementario'}
            aria-controls="panel-complementario"
            onClick={() => setVista('complementario')}
            className={`px-4 py-3.5 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${vista === 'complementario' ? 'border-unsa-guinda text-unsa-guinda' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
          >
            Personal administrativo <span className="ml-1.5 text-[10px] opacity-70">{d.totalAdministrativos + r.totalAsistentesAdministrativos + p.imagenTv} personas</span>
          </button>
        </div>

        {vista === 'operativo' ? (
          <div role="tabpanel" id="panel-operativo" aria-labelledby="tab-operativo">
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Equipo asignado por pabellón</h3>
                <p className="text-[11px] text-slate-500 mt-1">Filtra por área para revisar y ajustar los equipos por separado.</p>
              </div>
              <Link href="/seleccion" className="text-[11px] font-semibold text-unsa-guinda hover:underline shrink-0">
                Modificar aulas habilitadas
              </Link>
            </div>

            <div className="px-5 pb-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {areas.map((item) => {
                const activa = area === item.id;
                const color = item.id === 'INGENIERIAS'
                  ? 'text-blue-800 bg-blue-50'
                  : item.id === 'SOCIALES'
                    ? 'text-unsa-guinda bg-rose-50'
                    : 'text-slate-700 bg-slate-100';
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={activa}
                    onClick={() => setArea(item.id)}
                    className={`rounded-xl border p-3.5 text-left transition-all ${activa ? 'border-unsa-guinda ring-2 ring-unsa-guinda/10 shadow-sm' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-bold px-2 py-1 rounded-lg ${color}`}>{item.nombre}</span>
                      <span className="text-[10px] text-slate-500">{item.pabellones} pabellones</span>
                    </span>
                    <span className="mt-3 flex items-end justify-between gap-2">
                      <span>
                        <span className="block text-lg leading-tight font-extrabold text-slate-900">{item.aulas}</span>
                        <span className="block text-[10px] text-slate-500">aulas habilitadas</span>
                      </span>
                      <span className="text-right text-[10px] text-slate-500">
                        {item.controladores} controladores
                        <br />
                        {item.tecnicos} técnicos
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {filasVisibles.length === 0 ? (
              <div className="mx-5 mb-5 p-8 rounded-xl border border-dashed border-slate-300 text-center">
                <DoorOpen className="w-7 h-7 mx-auto text-slate-300" />
                <p className="text-sm font-semibold text-slate-700 mt-2">
                  {filas.length === 0 ? 'Aún no hay aulas habilitadas' : `No hay aulas habilitadas en ${area === 'INGENIERIAS' ? 'Ingenierías' : 'Sociales'}`}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {filas.length === 0 ? 'Selecciona aulas disponibles para calcular el personal necesario.' : 'Elige otra área o habilita aulas desde la selección.'}
                </p>
                <Link href="/seleccion" className="inline-flex mt-4 px-3.5 py-2 rounded-lg bg-unsa-guinda text-white text-xs font-semibold hover:bg-unsa-guindaDark">
                  Ir a selección de aulas
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto border-t border-slate-100">
                <table className="w-full min-w-[700px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                      <th className="py-3 px-5">Pabellón · {area === 'TODAS' ? 'todas las áreas' : area === 'INGENIERIAS' ? 'Ingenierías' : 'Sociales'}</th>
                      <th className="py-3 px-3 text-center">Aulas habilitadas</th>
                      <th className="py-3 px-3 text-center">Controladores</th>
                      <th className="py-3 px-3 text-center">Técnicos</th>
                      <th className="py-3 px-5 text-center">Guarderos</th>
                      <th className="py-3 px-5 text-center">Asistentes administrativos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filasVisibles.map((x) => (
                      <tr key={x.id} className="hover:bg-slate-50/80">
                        <td className="py-3.5 px-5">
                          <span className="font-bold text-slate-900 block">{x.nombre}</span>
                          <span className="text-[10px] text-slate-500">{x.area === 'INGENIERIAS' ? 'Ingenierías' : 'Sociales'} • {x.puerta}</span>
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-slate-700">{x.controladores}</td>
                        <td className="py-3 px-3 text-center font-extrabold text-unsa-guinda">{x.controladores}</td>
                        <td className="py-3 px-3 text-center">
                          <div className="inline-flex items-center gap-1 bg-blue-50 border border-blue-200 rounded-lg p-1">
                            <button
                              disabled={!puedeEditarPersonal}
                              onClick={() => ajustarTecnicos(x.id, -1)}
                              aria-label={`Quitar técnico a ${x.nombre}`}
                              className="w-6 h-6 rounded bg-white text-blue-800 font-bold hover:bg-blue-100 disabled:opacity-40"
                            >
                              −
                            </button>
                            <span className="min-w-7 text-center font-extrabold text-blue-900">{x.tecnicos}</span>
                            <button
                              disabled={!puedeEditarPersonal}
                              onClick={() => ajustarTecnicos(x.id, 1)}
                              aria-label={`Agregar técnico a ${x.nombre}`}
                              className="w-6 h-6 rounded bg-white text-blue-800 font-bold hover:bg-blue-100 disabled:opacity-40"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-5 text-center font-extrabold text-emerald-700">{x.guarderos}</td>
                        <td className="py-3 px-5 text-center font-extrabold text-violet-700">{x.asistentesAdministrativos}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div role="tabpanel" id="panel-complementario" aria-labelledby="tab-complementario" className="p-5 sm:p-6 space-y-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Personal de apoyo</h3>
              <p className="text-[11px] text-slate-500 mt-1">Ajusta las cantidades según las puertas habilitadas y el flujo de postulantes.</p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {GRUPOS_ADMIN.map(({ titulo, detalle, Icon, items }) => (
                <div key={titulo} className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-unsa-guinda flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">{titulo}</h4>
                      <p className="text-[10px] text-slate-500">{detalle}</p>
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100 px-4">
                    {items.map(([campo, nombre, descripcion]) => (
                      <label key={campo} className="py-3 flex items-center justify-between gap-3">
                        <span>
                          <span className="block text-xs font-semibold text-slate-800">{nombre}</span>
                          <span className="block text-[10px] text-slate-500 mt-0.5">{descripcion}</span>
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={500}
                          step={1}
                          value={p[campo]}
                          disabled={!puedeEditarProceso}
                          aria-label={nombre}
                          onChange={(e) => editarProceso({ [campo]: Math.max(0, Math.min(500, parseInt(e.target.value) || 0)) })}
                          className="w-[72px] px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-center font-bold text-slate-900 disabled:bg-slate-100"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ))}

              <div className="xl:col-span-2 rounded-xl border border-amber-200 bg-amber-50/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-amber-200 text-amber-700 flex items-center justify-center">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div className="xl:col-span-2 rounded-xl border border-violet-200 bg-violet-50/60 p-4 flex items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs font-bold text-violet-950">Asistentes administrativos en aulas habilitadas</h4>
                      <p className="text-[10px] text-violet-800 mt-0.5">Suma el personal registrado para las aulas con postulantes asignados.</p>
                    </div>
                    <strong className="text-xl text-violet-900">{r.totalAsistentesAdministrativos}</strong>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-amber-950">Imagen institucional y UNSA TV</h4>
                    <p className="text-[10px] text-amber-800 mt-0.5">Equipo para la cobertura oficial del examen.</p>
                  </div>
                </div>
                <select
                  value={p.imagenTv}
                  disabled={!puedeEditarProceso}
                  aria-label="Personal de Imagen Institucional y UNSA TV"
                  onChange={(e) => editarProceso({ imagenTv: Number(e.target.value) })}
                  className="px-3 py-2 bg-white border border-amber-300 rounded-lg text-xs font-bold text-slate-900 disabled:bg-amber-100"
                >
                  <option value={2}>2 personas</option>
                  <option value={3}>3 personas</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl bg-unsa-guinda px-4 py-3 text-white">
              <span className="text-xs font-semibold">Total general de personal para el examen</span>
              <span className="text-lg font-extrabold">{d.granTotalPersonal} personas</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
