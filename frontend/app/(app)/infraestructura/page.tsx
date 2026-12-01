'use client';
import { useState } from 'react';
import { Ban, Building2, CheckCircle2, ChevronDown, ChevronRight, DoorOpen, Layers, Pencil, Plus, Search, Trash2, Users, X } from 'lucide-react';
import { useAforo } from '@/context/AforoContext';
import { Modal } from '@/components/Modal';
import { fmt } from '@/lib/api';
import { AREA_LABEL, type Area, type PabellonT } from '@/lib/types';

const aforoPab = (p: PabellonT) => (p.area === 'BIOMEDICAS' ? 0 : p.pisos.reduce((s, pi) => s + pi.aulas.reduce((a, au) => a + (au.disponible ? au.filas * au.columnas : 0), 0), 0));
const aulasPab = (p: PabellonT) => p.pisos.flatMap((pi) => pi.aulas);
// Normaliza para buscar sin importar mayúsculas ni tildes
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

type Confirmar = { tipo: 'aula' | 'piso' | 'pabellon'; id: number; titulo: string; detalle: string } | null;
 
export default function Infraestructura() {
const { pabellones, actualizarAula, agregarPiso, agregarAula, crearPabellon, eliminarAula, eliminarPiso, eliminarPabellon, puede } = useAforo();
const puedeCrear = puede('INFRAESTRUCTURA', 'crear');
const puedeEditar = puede('INFRAESTRUCTURA', 'editar');
const puedeBorrar = puede('INFRAESTRUCTURA', 'borrar');
const [filtro, setFiltro] = useState<'TODAS' | Area>('TODAS');
const [busqueda, setBusqueda] = useState('');
const [selId, setSelId] = useState<number | null>(null);
const [pisoId, setPisoId] = useState<number | null>(null);
const [abiertos, setAbiertos] = useState<Record<number, boolean>>({});
const [modal, setModal] = useState(false);
const [confirmar, setConfirmar] = useState<Confirmar>(null);
const [eliminando, setEliminando] = useState(false);
const [f, setF] = useState({ area: 'INGENIERIAS', nombre: '', pisos: 3, aulasPorPiso: 5, filas: 6, columnas: 5 });

  const q = norm(busqueda.trim());
  const lista = pabellones
    .filter((p) => (filtro === 'TODAS' ? p.area !== 'BIOMEDICAS' : p.area === filtro))
    .filter((p) => !q || norm(`${p.nombre} ${p.codigo ?? ''} ${p.puerta ?? ''}`).includes(q));
  const pab = pabellones.find((p) => p.id === selId) ?? lista[0] ?? (q ? undefined : pabellones[0]);
  const piso = pab?.pisos.find((pi) => pi.id === pisoId) ?? pab?.pisos[0];
  const estaAbierto = (p: PabellonT) => abiertos[p.id] ?? p.id === pab?.id;
  const badge = (a: Area) => (a === 'INGENIERIAS' ? 'bg-blue-50 text-blue-800 border-blue-200' : a === 'SOCIALES' ? 'bg-rose-50 text-unsa-guinda border-rose-200' : 'bg-slate-200 text-slate-700 border-slate-300');

  const elegirPab = (p: PabellonT) => {
    setSelId(p.id);
    setPisoId(null);
    setAbiertos((a) => ({ ...a, [p.id]: p.id === pab?.id ? !estaAbierto(p) : true }));
  };
  const elegirPiso = (p: PabellonT, piId: number) => { setSelId(p.id); setPisoId(piId); };

  const pedirEliminarPabellon = (p: PabellonT) =>
    setConfirmar({ tipo: 'pabellon', id: p.id, titulo: 'Eliminar pabellón', detalle: `Se eliminará "${p.nombre}" junto con todos sus pisos y aulas. Esta acción no se puede deshacer.` });

  const confirmarEliminar = async () => {
    if (!confirmar) return;
    setEliminando(true);
    if (confirmar.tipo === 'aula') await eliminarAula(confirmar.id);
    else if (confirmar.tipo === 'piso') await eliminarPiso(confirmar.id);
    else { await eliminarPabellon(confirmar.id); setSelId(null); setPisoId(null); }
    setEliminando(false);
    setConfirmar(null);
  };

  const aulasDe = pab ? aulasPab(pab) : [];
  const dispDe = aulasDe.filter((a) => a.disponible).length;

  return (
    <section className="tab-content space-y-6">
      {/* Encabezado */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Infraestructura</h2>
          <p className="text-xs text-slate-500">Explora y administra la jerarquía <strong>Pabellón → Pisos → Aulas</strong>. El aforo de cada aula es <strong>Filas × Columnas</strong>.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select value={filtro} onChange={(e) => setFiltro(e.target.value as 'TODAS' | Area)} aria-label="Filtrar por área" className="bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-unsa-guinda">
            <option value="TODAS">Áreas Habilitadas (Ingenierías y Sociales)</option>
            <option value="INGENIERIAS">Solo Área de Ingenierías</option>
            <option value="SOCIALES">Solo Área de Sociales</option>
            <option value="BIOMEDICAS">Ver Biomédicas (No usada)</option>
          </select>
          {puedeCrear && (
            <button onClick={() => setModal(true)} className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-unsa-guinda hover:bg-unsa-guindaDark text-white text-xs font-semibold rounded-xl shadow-xs transition-colors">
              <Plus className="w-4 h-4 text-unsa-doradoLight" /><span>Nuevo Pabellón</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ÁRBOL */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar pabellón…"
                aria-label="Buscar pabellón"
                className="w-full pl-9 pr-9 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-unsa-guinda [&::-webkit-search-cancel-button]:hidden"
              />
              {busqueda && (
                <button type="button" onClick={() => setBusqueda('')} aria-label="Limpiar búsqueda" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded-lg">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
          <div className="p-2 space-y-1 max-h-[640px] overflow-y-auto">
            {lista.length === 0 && (
              <p className="p-6 text-center text-xs text-slate-500">{q ? `No se encontraron pabellones para "${busqueda.trim()}".` : 'No hay pabellones en esta área.'}</p>
            )}
            {lista.map((p) => {
              const bio = p.area === 'BIOMEDICAS';
              const abierto = estaAbierto(p);
              const activo = pab?.id === p.id;
              return (
                <div key={p.id}>
                  <button
                    onClick={() => elegirPab(p)}
                    aria-expanded={abierto}
                    className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-left transition-colors ${activo ? 'bg-rose-50 text-unsa-guinda' : 'text-slate-800 hover:bg-slate-50'}`}
                  >
                    {abierto ? <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" /> : <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" />}
                    <Building2 className="w-4 h-4 shrink-0 text-unsa-guinda" />
                    <span className="flex-1 min-w-0 truncate text-xs font-bold">{p.nombre}</span>
                    <span className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${badge(p.area)}`}>{bio ? 'No usada' : p.pisos.length}</span>
                  </button>
                  {abierto && (
                    <div className="ml-5 pl-3 border-l border-slate-200 mt-0.5 mb-1 space-y-0.5">
                      {p.pisos.length === 0 && <p className="px-2.5 py-1.5 text-[11px] text-slate-400">Sin pisos</p>}
                      {p.pisos.map((pi) => {
                        const sel = activo && piso?.id === pi.id;
                        return (
                          <button
                            key={pi.id}
                            onClick={() => elegirPiso(p, pi.id)}
                            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors ${sel ? 'bg-unsa-crema font-bold text-unsa-guinda' : 'text-slate-600 hover:bg-slate-50'}`}
                          >
                            <Layers className="w-3.5 h-3.5 shrink-0" />
                            <span className="flex-1 min-w-0 truncate">{pi.nombre}</span>
                            <span className="shrink-0 text-[11px] text-slate-400">({pi.aulas.length} aulas)</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 text-[11px] font-semibold text-slate-500">{lista.length} pabellones</div>
        </div>

        {/* DETALLE */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          {!pab ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-8 text-center text-xs text-slate-500">Selecciona un pabellón del árbol para ver sus pisos y aulas.</div>
          ) : pab.area === 'BIOMEDICAS' ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 mx-auto flex items-center justify-center"><Ban className="w-6 h-6" /></div>
              <h3 className="text-base font-bold text-slate-900">{pab.nombre}</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">Por disposición institucional de la Dirección de Admisión, el <strong>Área de Biomédicas no se utiliza</strong> para la aplicación del examen. Solo se habilitan Ingenierías y Sociales.</p>
              {puedeBorrar && (
                <button onClick={() => pedirEliminarPabellon(pab)} className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-xl border border-rose-200 transition-colors">
                  <Trash2 className="w-4 h-4" /><span>Eliminar pabellón</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Ficha del pabellón */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-16 h-16 shrink-0 rounded-2xl bg-unsa-crema text-unsa-guinda flex items-center justify-center"><Building2 className="w-8 h-8" /></div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{pab.nombre}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${dispDe > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{dispDe > 0 ? 'Activo' : 'Sin aulas disponibles'}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>Puerta: <strong className="text-slate-700">{pab.puerta}</strong></span>
                        <span className="text-slate-300">|</span>
                        <span className="inline-flex items-center gap-1">Área: <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badge(pab.area)}`}>{AREA_LABEL[pab.area]}</span></span>
                      </p>
                    </div>
                  </div>
                  {(puedeCrear || puedeBorrar) && (
                    <div className="flex items-center gap-2">
                      {puedeCrear && <button onClick={() => agregarPiso(pab.id)} className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-xl border border-slate-200 transition-colors">
                        <Plus className="w-4 h-4" /><span>Agregar Piso</span>
                      </button>}
                      {puedeBorrar && <button onClick={() => pedirEliminarPabellon(pab)} aria-label={`Eliminar ${pab.nombre}`} className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl border border-rose-200 transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>}
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <Stat icon={<Layers className="w-5 h-5" />} valor={pab.pisos.length} etiqueta="Pisos" tono="bg-amber-50 text-amber-700" />
                  <Stat icon={<DoorOpen className="w-5 h-5" />} valor={aulasDe.length} etiqueta="Aulas totales" tono="bg-blue-50 text-blue-700" />
                  <Stat icon={<CheckCircle2 className="w-5 h-5" />} valor={dispDe} etiqueta="Disponibles" tono="bg-emerald-50 text-emerald-700" />
                  <Stat icon={<Users className="w-5 h-5" />} valor={fmt(aforoPab(pab))} etiqueta="Aforo (postulantes)" tono="bg-rose-50 text-unsa-guinda" />
                </div>
              </div>

              {/* Aulas del piso */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                {!piso ? (
                  <p className="p-8 text-center text-xs text-slate-500">Este pabellón aún no tiene pisos.{puedeCrear && ' Usa "Agregar Piso" para crear el primero.'}</p>
                ) : (
                  <>
                    <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">Aulas del {piso.nombre}</h4>
                        <p className="text-[11px] text-slate-500">{piso.aulas.length} aulas • Aforo del piso: <strong>{piso.aulas.reduce((s, a) => s + (a.disponible ? a.filas * a.columnas : 0), 0)}</strong></p>
                      </div>
                      {(puedeCrear || puedeBorrar) && (
                        <div className="flex items-center gap-2">
                          {puedeCrear && <button onClick={() => agregarAula(piso.id)} className="inline-flex items-center gap-1.5 px-3 py-2 bg-unsa-guinda hover:bg-unsa-guindaDark text-white text-xs font-semibold rounded-xl transition-colors">
                            <Plus className="w-4 h-4" /><span>Agregar Aula</span>
                          </button>}
                          {puedeBorrar && <button
                            onClick={() => setConfirmar({ tipo: 'piso', id: piso.id, titulo: 'Eliminar piso', detalle: `Se eliminará "${piso.nombre}" de ${pab.nombre} junto con sus ${piso.aulas.length} aulas. Esta acción no se puede deshacer.` })}
                            aria-label={`Eliminar ${piso.nombre}`}
                            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl border border-slate-200 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>}
                        </div>
                      )}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[560px] text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase">
                            <th className="py-2.5 px-4">Aula</th>
                            <th className="py-2.5 px-3 text-center">Filas × Columnas</th>
                            <th className="py-2.5 px-3 text-right">Aforo</th>
                            <th className="py-2.5 px-3">Estado</th>
                            <th className="py-2.5 px-4 text-center">Acciones</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {piso.aulas.length === 0 && (
                            <tr><td colSpan={5} className="py-8 text-center text-slate-500">Este piso no tiene aulas.</td></tr>
                          )}
                          {piso.aulas.map((a) => (
                            <tr key={a.id} className={a.disponible ? 'bg-white' : 'bg-slate-50'}>
                              <td className="py-2 px-4">
                                <input
                                  id={`aula-${a.id}`}
                                  key={`${a.id}-codigo-${a.codigo}`}
                                  type="text"
                                  maxLength={30}
                                  defaultValue={a.codigo}
                                  disabled={!puedeEditar}
                                  aria-label={`Nombre del aula ${a.codigo}`}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') e.currentTarget.blur();
                                    if (e.key === 'Escape') { e.currentTarget.value = a.codigo; e.currentTarget.blur(); }
                                  }}
                                  onBlur={async (e) => {
                                    const el = e.target;
                                    const v = el.value.trim();
                                    if (!v || v === a.codigo) { el.value = a.codigo; return; }
                                    await actualizarAula(a.id, { codigo: v });
                                    el.value = a.codigo; // si falló (p. ej. nombre repetido) vuelve al valor anterior
                                  }}
                                  className="w-28 px-2 py-1 border border-transparent hover:border-slate-200 rounded-lg font-bold text-slate-900 bg-transparent focus:bg-white focus:outline-none focus:ring-2 focus:ring-unsa-guinda disabled:hover:border-transparent"
                                />
                              </td>
                              <td className="py-2 px-3 text-center">
                                <div className="inline-flex items-center gap-1.5">
                                  {(['filas', 'columnas'] as const).map((campo, i) => (
                                    <span key={campo} className="inline-flex items-center gap-1.5">
                                      {i === 1 && <span className="text-slate-400">×</span>}
                                      <input
                                        key={`${a.id}-${campo}-${a[campo]}`}
                                        type="number" min={1} max={15} defaultValue={a[campo]} disabled={!puedeEditar} aria-label={`${campo} de ${a.codigo}`}
                                        onBlur={(e) => { const v = Math.max(1, Math.min(15, parseInt(e.target.value) || 1)); if (v !== a[campo]) actualizarAula(a.id, { [campo]: v }); }}
                                        className="w-14 px-2 py-1 border border-slate-200 rounded-lg text-center font-bold text-slate-800 disabled:bg-slate-50"
                                      />
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td className={`py-2 px-3 text-right font-extrabold ${a.disponible ? 'text-unsa-guinda' : 'text-slate-400 line-through'}`}>{a.filas * a.columnas}</td>
                              <td className="py-2 px-3">
                                <button disabled={!puedeEditar} onClick={() => actualizarAula(a.id, { disponible: !a.disponible })} className={`inline-flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap ${a.disponible ? 'text-emerald-800' : 'text-rose-800'}`}>
                                  <span className={`w-2 h-2 rounded-full ${a.disponible ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                  {a.disponible ? 'Disponible' : 'No disponible'}
                                </button>
                              </td>
                              <td className="py-2 px-4 text-center">
                                {(puedeEditar || puedeBorrar) && (
                                  <div className="inline-flex items-center gap-1">
                                    {puedeEditar && <button onClick={() => document.getElementById(`aula-${a.id}`)?.focus()} aria-label={`Renombrar aula ${a.codigo}`} className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors">
                                      <Pencil className="w-4 h-4" />
                                    </button>}
                                    {puedeBorrar && <button
                                      onClick={() => setConfirmar({ tipo: 'aula', id: a.id, titulo: 'Eliminar aula', detalle: `Se eliminará el aula ${a.codigo} de ${piso.nombre}. Esta acción no se puede deshacer.` })}
                                      aria-label={`Eliminar aula ${a.codigo}`}
                                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>}
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {modal && (
        <Modal titulo="Registrar Nuevo Pabellón UNSA" onClose={() => setModal(false)}>
          <form className="p-6 space-y-4 text-xs" onSubmit={async (e) => {
            e.preventDefault();
            const nuevo = await crearPabellon({ ...f, nombre: f.nombre.trim() });
            if (nuevo) { setSelId(nuevo.id); setPisoId(null); setAbiertos((a) => ({ ...a, [nuevo.id]: true })); setModal(false); setF({ ...f, nombre: '' }); }
          }}>
            <div>
              <label className="block font-bold text-slate-700 mb-1" htmlFor="np-area">Área Académica (Solo habilitadas para examen)</label>
              <select id="np-area" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold">
                <option value="INGENIERIAS">Área de Ingenierías</option><option value="SOCIALES">Área de Sociales</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1" htmlFor="np-nombre">Nombre del Pabellón</label>
              <input id="np-nombre" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} required minLength={3} placeholder="Ej. Pab. Ingeniería Electrónica" className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Num label="N° Pisos" v={f.pisos} min={1} max={6} on={(v) => setF({ ...f, pisos: v })} />
              <Num label="Aulas / Piso" v={f.aulasPorPiso} min={1} max={12} on={(v) => setF({ ...f, aulasPorPiso: v })} />
              <div>
                <label className="block font-bold text-slate-700 mb-1">Filas × Col</label>
                <div className="flex items-center space-x-1">
                  <input type="number" min={1} max={15} value={f.filas} aria-label="Filas" onChange={(e) => setF({ ...f, filas: Number(e.target.value) || 1 })} className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-center" />
                  <span>×</span>
                  <input type="number" min={1} max={15} value={f.columnas} aria-label="Columnas" onChange={(e) => setF({ ...f, columnas: Number(e.target.value) || 1 })} className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-center" />
                </div>
              </div>
            </div>
            <div className="pt-3 flex justify-end space-x-2 border-t border-slate-100">
              <button type="button" onClick={() => setModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 font-semibold rounded-xl">Cancelar</button>
              <button type="submit" className="px-5 py-2 bg-unsa-guinda text-white font-semibold rounded-xl">Guardar Pabellón</button>
            </div>
          </form>
        </Modal>
      )}

      {confirmar && (
        <Modal titulo={confirmar.titulo} onClose={() => { if (!eliminando) setConfirmar(null); }}>
          <div className="p-6 space-y-4 text-xs">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 shrink-0 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center"><Trash2 className="w-5 h-5" /></div>
              <p className="text-slate-600 leading-relaxed pt-1">{confirmar.detalle}</p>
            </div>
            <div className="pt-3 flex justify-end space-x-2 border-t border-slate-100">
              <button type="button" disabled={eliminando} onClick={() => setConfirmar(null)} className="px-4 py-2 bg-slate-100 text-slate-700 font-semibold rounded-xl disabled:opacity-60">Cancelar</button>
              <button type="button" disabled={eliminando} onClick={confirmarEliminar} className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl disabled:opacity-60">{eliminando ? 'Eliminando…' : 'Sí, eliminar'}</button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}

function Stat({ icon, valor, etiqueta, tono }: { icon: React.ReactNode; valor: number | string; etiqueta: string; tono: string }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 bg-slate-50/60">
      <div className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${tono}`}>{icon}</div>
      <div className="min-w-0">
        <div className="text-lg font-extrabold text-slate-900 leading-none">{valor}</div>
        <div className="text-[11px] text-slate-500 mt-1 truncate">{etiqueta}</div>
      </div>
    </div>
  );
}

function Num({ label, v, min, max, on }: { label: string; v: number; min: number; max: number; on: (v: number) => void }) {
  return (
    <div>
      <label className="block font-bold text-slate-700 mb-1">{label}</label>
      <input type="number" min={min} max={max} value={v} required onChange={(e) => on(Number(e.target.value) || min)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold" />
    </div>
  );
}