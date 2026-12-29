'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Cpu, DoorOpen, Scale, Sparkles } from 'lucide-react';
import { useAforo } from '@/context/AforoContext';
import { fmt } from '@/lib/api';
import type { PabResumen } from '@/lib/types';

export default function Seleccion() {
  const { resumen, proceso, d, editarProceso, togglePab, toggleAula, seleccionarTodos, puede } = useAforo();
  const puedeEditarSeleccion = puede('SELECCION', 'editar');
  const puedeEditarProceso = puede('PROCESOS', 'editar');
  const [pabellonAbierto, setPabellonAbierto] = useState<number | null>(null);
  if (!proceso) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        No hay un proceso activo para seleccionar aulas.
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
  const ing = r.pabellones.filter((p) => p.area === 'INGENIERIAS');
  const soc = r.pabellones.filter((p) => p.area === 'SOCIALES');
  const falta = d.faltantes > 0;

  const Lista = ({ pabs }: { pabs: PabResumen[] }) => (
    <div className="divide-y divide-slate-100">
      {pabs.map((p) => {
        const abiertas = pabellonAbierto === p.id;
        const aulasSeleccionadas = p.aulas.filter((a) => a.disponible && a.seleccionada).length;
        const aulasDisponibles = p.aulas.filter((a) => a.disponible).length;
        return (
          <div key={p.id} className={aulasSeleccionadas > 0 ? 'bg-unsa-crema/35' : ''}>
            <div className="flex items-center gap-2 pr-3">
              <button
                type="button"
                onClick={() => setPabellonAbierto(abiertas ? null : p.id)}
                className="min-w-0 flex-1 p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
              >
                <span className="min-w-0">
                  <span className="text-xs sm:text-sm font-bold text-slate-900 block">{p.nombre}</span>
                  <span className="text-[11px] text-slate-500 block">{p.pisos} pisos • {aulasDisponibles} aulas disponibles • {p.puerta}</span>
                </span>
                <span className="text-right shrink-0">
                  <span className={`text-sm font-extrabold ${aulasSeleccionadas > 0 ? 'text-unsa-guinda' : 'text-slate-400'}`}>{aulasSeleccionadas}/{aulasDisponibles}</span>
                  <span className="text-[10px] text-slate-400 block">aulas tomadas</span>
                </span>
              </button>
              <label className={`shrink-0 flex items-center gap-1.5 text-[10px] font-semibold ${puedeEditarSeleccion && aulasDisponibles > 0 ? 'cursor-pointer text-slate-600' : 'cursor-not-allowed text-slate-400'}`}>
                <input
                  type="checkbox"
                  checked={p.seleccionPabellon}
                  disabled={!puedeEditarSeleccion || r.demandaProgramasCargada || aulasDisponibles === 0}
                  onChange={(e) => togglePab(p.id, e.target.checked)}
                  aria-label={`Seleccionar todo el pabellón ${p.nombre}`}
                  className="w-4 h-4 accent-[#800020]"
                />
                <span className="hidden sm:inline">Pabellón completo</span>
              </label>
            </div>

            {abiertas && (
              <div className="px-4 pb-4">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  {p.aulas.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">Este pabellón no tiene aulas registradas.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {p.aulas.map((aula) => {
                        const seleccionada = aula.disponible && aula.seleccionada === true;
                        const estilo = !aula.disponible
                          ? 'border-slate-200 bg-slate-100 text-slate-400'
                          : seleccionada
                            ? 'border-unsa-guinda bg-rose-50 text-unsa-guinda'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-800';
                        return (
                          <label key={aula.id} className={`rounded-lg border p-3 ${puedeEditarSeleccion && aula.disponible ? 'cursor-pointer' : 'cursor-not-allowed'} ${estilo}`}>
                            <span className="flex items-start justify-between gap-2">
                              <span className="flex items-start gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={seleccionada}
                                  disabled={!puedeEditarSeleccion || r.demandaProgramasCargada || !aula.disponible}
                                  onChange={() => toggleAula(aula.id, !seleccionada)}
                                  className="mt-0.5 w-4 h-4 accent-[#800020]"
                                />
                                <span className="min-w-0">
                                  <span className="text-xs font-extrabold block truncate">{aula.codigo}</span>
                                  <span className="mt-1 text-[10px] block">{aula.pisoNombre} • {aula.filas}×{aula.columnas}</span>
                                </span>
                              </span>
                              <DoorOpen className="w-4 h-4 shrink-0" />
                            </span>
                            <span className="mt-2 text-[10px] font-bold block">
                              {!aula.disponible
                                ? 'No disponible'
                                : seleccionada
                                  ? aula.aforoLibre > 0
                                    ? `${aula.aforoAsignado} usados • sobran ${aula.aforoLibre}`
                                    : `${aula.aforoAsignado} usados • completa`
                                  : `${aula.aforo} cupos • Libre`}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <section className="tab-content space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <span className="text-[10px] font-bold text-unsa-guinda uppercase tracking-widest">
              {r.demandaProgramasCargada ? 'Resultado de distribución' : 'Cobertura de demanda'}
            </span>
            <h2 className="text-lg font-bold text-slate-900">{r.demandaProgramasCargada ? 'Aulas y pabellones asignados' : 'Selección de Aulas y Pabellones'}</h2>
            <p className="text-xs text-slate-500">
              {r.demandaProgramasCargada
                ? <>Consulta las aulas ocupadas o <Link href="/postulantes" className="font-semibold text-unsa-guinda underline">edita la distribución por programa</Link>.</>
                : 'Puedes marcar aulas individuales o pabellones completos. Al llegar a la meta, las demás aulas quedan libres y no se pueden exceder los postulantes.'}
            </p>
          </div>
          {puedeEditarSeleccion && !r.demandaProgramasCargada && (
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => seleccionarTodos(true)} className="px-3.5 py-2 bg-unsa-guinda hover:bg-unsa-guindaDark text-white text-xs font-semibold rounded-xl shadow-xs flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-unsa-doradoLight" /><span>Seleccionar hasta la meta</span>
              </button>
              <button onClick={() => seleccionarTodos(false)} className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl">Limpiar selección</button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-unsa-crema p-4 rounded-xl border border-amber-300/80">
            <span className="block text-[11px] font-bold text-unsa-guinda uppercase mb-1">Total Postulantes Inscritos</span>
            {r.demandaProgramasCargada ? (
              <p className="w-full px-3 py-2 text-xl font-extrabold text-slate-900">{fmt(proceso.postulantes)}</p>
            ) : (
              <input id="post" type="number" min={0} step={1} value={proceso?.postulantes ?? 0} disabled={!puedeEditarProceso} onChange={(e) => editarProceso({ postulantes: Math.max(0, parseInt(e.target.value) || 0) })} className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl text-xl font-extrabold text-slate-900 focus:outline-none focus:ring-2 focus:ring-unsa-guinda disabled:bg-slate-100" />
            )}
          </div>
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">{r.demandaProgramasCargada ? 'Aulas en uso' : 'Aulas tomadas'}</span>
            <span className="text-2xl font-extrabold text-slate-900 mt-1 block">{r.aulasSeleccionadas} aulas</span>
            <span className="text-[11px] text-slate-500">{fmt(d.aforoSeleccionado)} puestos asignados</span>
          </div>
          <div className={`p-4 rounded-xl border ${falta ? 'bg-amber-50 border-amber-300' : 'bg-emerald-50 border-emerald-300'}`}>
            <span className={`text-[11px] font-bold uppercase block ${falta ? 'text-amber-800' : 'text-emerald-800'}`}>{falta ? r.demandaProgramasCargada ? 'Postulantes pendientes' : 'Postulantes sin aula' : 'Meta alcanzada'}</span>
            <span className={`text-2xl font-extrabold mt-1 block ${falta ? 'text-amber-900' : 'text-emerald-900'}`}>{falta ? `-${fmt(d.faltantes)}` : `+${fmt(d.sobrantes)} libres`}</span>
            <span className={`text-[11px] ${falta ? 'text-amber-800' : 'text-emerald-700'}`}>{falta ? r.demandaProgramasCargada ? 'Revisa la distribución y el aforo disponible' : 'Marca aulas o pabellones disponibles hasta cubrirlos' : 'Las aulas restantes quedan libres'}</span>
          </div>
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">Personal Estimado</span>
            <span className="text-2xl font-extrabold text-unsa-guinda mt-1 block">{r.totalControladores} ctrl / {r.totalTecnicos} tec</span>
            <span className="text-[11px] text-slate-500">Solo cuenta aulas tomadas</span>
          </div>

        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 bg-blue-950 text-white flex items-center justify-between">
            <div className="flex items-center space-x-2"><Cpu className="w-4 h-4 text-blue-300" /><h3 className="text-sm font-bold">Área de Ingenierías</h3></div>
          </div>
          <Lista pabs={ing} />
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 bg-unsa-guindaDark text-white flex items-center justify-between">
            <div className="flex items-center space-x-2"><Scale className="w-4 h-4 text-unsa-doradoLight" /><h3 className="text-sm font-bold">Área de Sociales</h3></div>
          </div>
          <Lista pabs={soc} />
        </div>
      </div>
    </section>
  );
}
