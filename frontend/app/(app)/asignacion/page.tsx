'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, DoorOpen, FileText, UserRoundCheck } from 'lucide-react';
import { useAforo } from '@/context/AforoContext';
import { AREA_LABEL } from '@/lib/types';

export default function Asignacion() {
  const { grupos, renombrar, puede, d } = useAforo();
  const puedeEditar = puede('ASIGNACION', 'editar');
  const [abiertos, setAbiertos] = useState<number[]>([]);
  const ingenierias = grupos.filter((grupo) => grupo.area === 'INGENIERIAS');
  const sociales = grupos.filter((grupo) => grupo.area === 'SOCIALES');
  const listaPabellones = (items: typeof grupos) => [...new Map(items.map((grupo) => [grupo.pabellonId, grupo])).values()];

  function alternar(pabellonId: number) {
    setAbiertos((actuales) => actuales.includes(pabellonId)
      ? actuales.filter((id) => id !== pabellonId)
      : [...actuales, pabellonId]);
  }

  const Area = ({ items, nombre, tono }: { items: typeof grupos; nombre: string; tono: string }) => (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
      <div className={`px-5 py-3.5 text-white ${tono}`}>
        <h3 className="text-sm font-bold">{nombre}</h3>
        <p className="text-[10px] text-white/75 mt-1">{listaPabellones(items).length} pabellones · {items.reduce((total, grupo) => total + grupo.aulas.length, 0)} aulas</p>
      </div>
      {items.length === 0 ? (
        <p className="p-6 text-center text-xs text-slate-400">No hay aulas asignadas en esta área.</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {listaPabellones(items).map((pabellon) => {
            const gruposPabellon = items.filter((grupo) => grupo.pabellonId === pabellon.pabellonId);
            const abierto = abiertos.includes(pabellon.pabellonId);
            const totalAulas = gruposPabellon.reduce((total, grupo) => total + grupo.aulas.length, 0);
            return (
              <div key={pabellon.pabellonId}>
                <button type="button" onClick={() => alternar(pabellon.pabellonId)} aria-expanded={abierto}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50">
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900">{pabellon.pabellon}</span>
                    <span className="block text-[10px] text-slate-500 mt-1">{AREA_LABEL[pabellon.area]} · {totalAulas} aulas · {gruposPabellon.length} técnicos</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0 text-[10px] font-semibold text-slate-500">
                    Ver asignación <ChevronDown className={`w-4 h-4 transition-transform ${abierto ? 'rotate-180' : ''}`} />
                  </span>
                </button>
                {abierto && (
                  <div className="px-4 pb-4 space-y-3">
                    {gruposPabellon.map((grupo) => (
                      <div key={grupo.clave} className="rounded-xl border border-slate-200 overflow-hidden">
                        <div className="p-3 bg-rose-50 border-b border-rose-100">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-[10px] font-bold text-unsa-guinda uppercase">Técnico #{grupo.numero} · {grupo.aulas.length} aulas</span>
                            <UserRoundCheck className="w-4 h-4 text-unsa-guinda" />
                          </div>
                          <label className="text-[10px] font-semibold text-slate-600">Técnico encargado
                            <input key={`${grupo.clave}-${grupo.tecnico}`} defaultValue={grupo.tecnico} disabled={!puedeEditar} maxLength={120}
                              onBlur={(e) => { if (e.target.value.trim() !== grupo.tecnico) renombrar(grupo.clave, e.target.value); }}
                              className="mt-1 w-full px-3 py-2 rounded-lg bg-white border border-rose-200 text-xs font-semibold text-slate-800 disabled:bg-slate-100" />
                          </label>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {grupo.aulas.map((aula) => (
                            <div key={aula.id} className="px-3 py-2.5 grid grid-cols-[minmax(100px,1fr)_minmax(150px,1.3fr)] gap-3 items-center">
                              <span className="text-[11px]">
                                <span className="block font-bold text-slate-900"><DoorOpen className="w-3 h-3 inline mr-1 text-slate-400" />{aula.codigo}</span>
                                <span className="block text-[10px] text-slate-500 mt-0.5">{aula.pisoNombre} · {aula.aforo} postulantes</span>
                              </span>
                              <label className="text-[9px] text-slate-500">Controlador
                                <input key={`${aula.ctrlClave}-${aula.controlador}`} defaultValue={aula.controlador} disabled={!puedeEditar} maxLength={120} aria-label={`Controlador de ${aula.codigo}`}
                                  onBlur={(e) => { if (e.target.value.trim() !== aula.controlador) renombrar(aula.ctrlClave, e.target.value); }}
                                  className="mt-1 w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-medium text-slate-800 disabled:bg-slate-100" />
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <section className="tab-content space-y-5">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold text-unsa-guinda uppercase tracking-widest">Paso 6 • Asignación por proceso</span>
          <h2 className="text-lg font-bold text-slate-900">Técnicos y controladores por aula</h2>
          <p className="text-xs text-slate-500">Abre cada pabellón para revisar y editar el equipo, igual que en la selección de aulas.</p>
        </div>
        {d.faltantes === 0 && (
          <Link href="/refrigerio" className="px-4 py-2.5 bg-unsa-guinda hover:bg-unsa-guindaDark text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center space-x-2 shrink-0">
            <FileText className="w-4 h-4 text-unsa-doradoLight" /><span>Generar Lista de Refrigerio</span>
          </Link>
        )}
      </div>

      {d.faltantes > 0 ? (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6">
          <h3 className="text-sm font-bold text-amber-950">Aún no se puede registrar la asignación</h3>
          <p className="text-xs text-amber-900 mt-1">Faltan {d.faltantes.toLocaleString('es-PE')} cupos para cubrir a todos los postulantes. Completa la selección de pabellones y aulas primero.</p>
          <Link href="/seleccion" className="inline-flex mt-4 px-4 py-2 rounded-lg bg-unsa-guinda text-white text-xs font-semibold">Ir a Selección de Aulas</Link>
        </div>
      ) : grupos.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center">
          <p className="text-sm font-semibold text-slate-800">No hay aulas seleccionadas para asignar</p>
          <p className="text-xs text-slate-500 mt-1">Selecciona las aulas necesarias para el proceso y vuelve aquí.</p>
          <Link href="/seleccion" className="inline-flex mt-4 px-4 py-2 rounded-lg bg-unsa-guinda text-white text-xs font-semibold">Seleccionar aulas</Link>
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-blue-950">Personal seleccionado mediante sorteo</p>
              <p className="text-[11px] text-blue-800 mt-1">Registra la lista amplia de candidatos y realiza el sorteo en Registro de Personal. Los resultados se asignan una sola vez.</p>
            </div>
            <Link href="/personas" className="px-3.5 py-2 rounded-lg bg-white border border-blue-200 text-blue-900 text-xs font-bold whitespace-nowrap">Ir al sorteo de personal</Link>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Area items={ingenierias} nombre="Área de Ingenierías" tono="bg-blue-950" />
            <Area items={sociales} nombre="Área de Sociales" tono="bg-unsa-guindaDark" />
          </div>
        </>
      )}
    </section>
  );
}
