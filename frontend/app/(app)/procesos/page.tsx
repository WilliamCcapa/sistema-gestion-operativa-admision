'use client';

import { useState } from 'react';
import { useAforo } from '@/context/AforoContext';
import { fmt } from '@/lib/api';

export default function Procesos() {
  const { procesos, proceso, puede, crearProceso, actualizarProceso, eliminarProceso, cambiarProceso } = useAforo();
  const [nombre, setNombre] = useState('');
  const [postulantes, setPostulantes] = useState(0);
  const [fechaExamen, setFechaExamen] = useState('');
  const [turno, setTurno] = useState('MAÑANA');
  const [editando, setEditando] = useState<number | null>(null);
  const [nombreEditado, setNombreEditado] = useState('');
  const [postulantesEditados, setPostulantesEditados] = useState(0);
  const [fechaEditada, setFechaEditada] = useState('');
  const [turnoEditado, setTurnoEditado] = useState('MAÑANA');
  const [guardando, setGuardando] = useState(false);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      if (await crearProceso(nombre.trim(), postulantes, fechaExamen || undefined, turno)) {
        setNombre('');
        setPostulantes(0);
        setFechaExamen('');
        setTurno('MAÑANA');
      }
    } finally {
      setGuardando(false);
    }
  }

  async function guardarEdicion(id: number) {
    setGuardando(true);
    try {
      if (await actualizarProceso(id, { nombre: nombreEditado.trim(), postulantes: postulantesEditados, fechaExamen: fechaEditada || null, turno: turnoEditado })) {
        setEditando(null);
      }
    } finally {
      setGuardando(false);
    }
  }

  async function borrar(id: number, nombreProceso: string) {
    if (!window.confirm(`¿Eliminar "${nombreProceso}"? También se eliminarán sus selecciones y registros de personal.`)) return;
    setGuardando(true);
    try {
      await eliminarProceso(id);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className="tab-content space-y-6">
      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs md:flex-row md:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Procesos de admisión</h2>
          <p className="text-xs text-slate-500">Crea, actualiza o activa un proceso. Cada uno conserva sus propias aulas y registros de personal.</p>
        </div>
        {proceso && (
          <div className="rounded-xl bg-unsa-crema px-3 py-2 md:max-w-xs">
            <span className="block text-[10px] font-bold text-unsa-guinda">Proceso vigente</span>
            <span className="block truncate text-xs font-bold text-slate-900">{proceso.nombre}</span>
          </div>
        )}
      </header>

      {puede('PROCESOS', 'crear') && (
        <form onSubmit={crear} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-sm font-bold text-slate-900">Crear un proceso</h2>
          <div className="mt-4 grid grid-cols-1 items-end gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_150px_170px_150px_auto]">
            <label className="text-xs font-semibold text-slate-600">Nombre
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} minLength={3} maxLength={120} required placeholder="Ej. Ordinario II Fase 2027" className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-unsa-guinda" />
            </label>
            <label className="text-xs font-semibold text-slate-600">Postulantes
              <input type="number" min={0} max={200000} value={postulantes} onChange={(e) => setPostulantes(Number(e.target.value) || 0)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-unsa-guinda" />
            </label>
            <label className="text-xs font-semibold text-slate-600">Fecha del examen
              <input type="date" value={fechaExamen} onChange={(e) => setFechaExamen(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-unsa-guinda" />
            </label>
            <label className="text-xs font-semibold text-slate-600">Turno
              <select value={turno} onChange={(e) => setTurno(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-unsa-guinda">
                <option value="MAÑANA">Mañana</option>
                <option value="TARDE">Tarde</option>
              </select>
            </label>
            <button disabled={guardando} className="rounded-xl bg-unsa-guinda px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-unsa-guindaDark disabled:opacity-50">Crear proceso</button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-100 p-5">
          <h2 className="text-sm font-bold text-slate-900">Procesos registrados</h2>
          <p className="mt-1 text-xs text-slate-500">Activa el proceso que vas a gestionar. La información de los demás procesos se conserva.</p>
        </div>
        {procesos.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500">No hay procesos registrados.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {procesos.map((item) => (
              <div key={item.id} className="flex flex-col gap-3 p-4 sm:px-5 lg:flex-row lg:items-center">
                {editando === item.id ? (
                  <>
                    <div className="grid flex-1 grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                      <label className="text-xs font-semibold text-slate-600">Nombre
                        <input value={nombreEditado} onChange={(e) => setNombreEditado(e.target.value)} minLength={3} maxLength={120} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-unsa-guinda" />
                      </label>
                      <label className="text-xs font-semibold text-slate-600">Postulantes
                        <input type="number" min={0} max={200000} value={postulantesEditados} onChange={(e) => setPostulantesEditados(Number(e.target.value) || 0)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-unsa-guinda" />
                      </label>
                      <label className="text-xs font-semibold text-slate-600">Fecha del examen
                        <input type="date" value={fechaEditada} onChange={(e) => setFechaEditada(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-unsa-guinda" />
                      </label>
                      <label className="text-xs font-semibold text-slate-600">Turno
                        <select value={turnoEditado} onChange={(e) => setTurnoEditado(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-unsa-guinda">
                          <option value="MAÑANA">Mañana</option>
                          <option value="TARDE">Tarde</option>
                        </select>
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setEditando(null)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50">Cancelar</button>
                      <button disabled={guardando || nombreEditado.trim().length < 3} onClick={() => guardarEdicion(item.id)} className="rounded-xl bg-unsa-guinda px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-unsa-guindaDark disabled:opacity-50">Guardar</button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{item.nombre}</span>
                        {item.activo && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Vigente</span>}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {fmt(item.postulantes)} postulantes · proceso #{item.id}
                        {item.fechaExamen ? ` · ${new Date(item.fechaExamen.length === 10 ? `${item.fechaExamen}T12:00:00` : item.fechaExamen).toLocaleDateString('es-PE')}` : ' · Fecha por definir'}
                        {` · Turno ${item.turno || 'MAÑANA'}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {!item.activo && puede('PROCESOS', 'editar') && <button disabled={guardando} onClick={() => cambiarProceso(item.id)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50">Activar</button>}
                      {puede('PROCESOS', 'editar') && <button disabled={guardando} onClick={() => {
                        setEditando(item.id);
                        setNombreEditado(item.nombre);
                        setPostulantesEditados(item.postulantes);
                        setFechaEditada(item.fechaExamen ? item.fechaExamen.slice(0, 10) : '');
                        setTurnoEditado(item.turno || 'MAÑANA');
                      }} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50">Editar</button>}
                      {puede('PROCESOS', 'borrar') && <button disabled={guardando || procesos.length < 2} onClick={() => borrar(item.id, item.nombre)} className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-40">Eliminar</button>}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
