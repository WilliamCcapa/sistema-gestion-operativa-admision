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
    <section className="tab-content space-y-5">
      {puede('PROCESOS', 'crear') && (
        <form onSubmit={crear} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <h2 className="text-sm font-bold text-slate-900">Crear un proceso</h2>
          <p className="text-xs text-slate-500 mt-1">Cada proceso conserva su propia selección de aulas y su propio banco de personal.</p>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-[1fr_150px_170px_150px_auto] gap-3 items-end">
            <label className="text-[11px] font-semibold text-slate-600">Nombre
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} minLength={3} maxLength={120} required placeholder="Ej. Ordinario II Fase 2027" className="mt-1 w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm" />
            </label>
            <label className="text-[11px] font-semibold text-slate-600">Postulantes
              <input type="number" min={0} max={200000} value={postulantes} onChange={(e) => setPostulantes(Number(e.target.value) || 0)} className="mt-1 w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm" />
            </label>
            <label className="text-[11px] font-semibold text-slate-600">Fecha del examen
              <input type="date" value={fechaExamen} onChange={(e) => setFechaExamen(e.target.value)} className="mt-1 w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm" />
            </label>
            <label className="text-[11px] font-semibold text-slate-600">Turno
              <select value={turno} onChange={(e) => setTurno(e.target.value)} className="mt-1 w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm">
                <option value="MAÑANA">Mañana</option>
                <option value="TARDE">Tarde</option>
              </select>
            </label>
            <button disabled={guardando} className="px-4 py-2.5 bg-unsa-guinda text-white rounded-lg text-xs font-bold disabled:opacity-50">Crear proceso</button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900">Procesos registrados</h2>
          <p className="text-xs text-slate-500 mt-1">El proceso vigente aparece en el menú lateral. Cambiarlo no modifica la información de los demás procesos.</p>
        </div>
        {procesos.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500">No hay procesos registrados.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {procesos.map((item) => (
              <div key={item.id} className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center gap-3">
                {editando === item.id ? (
                  <>
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <label className="text-[10px] font-semibold text-slate-500">Nombre
                        <input value={nombreEditado} onChange={(e) => setNombreEditado(e.target.value)} minLength={3} maxLength={120} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs" />
                      </label>
                      <label className="text-[10px] font-semibold text-slate-500">Postulantes
                        <input type="number" min={0} max={200000} value={postulantesEditados} onChange={(e) => setPostulantesEditados(Number(e.target.value) || 0)} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs" />
                      </label>
                      <label className="text-[10px] font-semibold text-slate-500">Fecha del examen
                        <input type="date" value={fechaEditada} onChange={(e) => setFechaEditada(e.target.value)} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs" />
                      </label>
                      <label className="text-[10px] font-semibold text-slate-500">Turno
                        <select value={turnoEditado} onChange={(e) => setTurnoEditado(e.target.value)} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs">
                          <option value="MAÑANA">Mañana</option>
                          <option value="TARDE">Tarde</option>
                        </select>
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setEditando(null)} className="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">Cancelar</button>
                      <button disabled={guardando || nombreEditado.trim().length < 3} onClick={() => guardarEdicion(item.id)} className="px-3 py-2 rounded-lg bg-unsa-guinda text-white text-xs font-semibold disabled:opacity-50">Guardar</button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{item.nombre}</span>
                        {item.activo && <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">Vigente</span>}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {fmt(item.postulantes)} postulantes · proceso #{item.id}
                        {item.fechaExamen ? ` · ${new Date(item.fechaExamen.length === 10 ? `${item.fechaExamen}T12:00:00` : item.fechaExamen).toLocaleDateString('es-PE')}` : ' · Fecha por definir'}
                        {` · Turno ${item.turno || 'MAÑANA'}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {!item.activo && puede('PROCESOS', 'editar') && <button disabled={guardando} onClick={() => cambiarProceso(item.id)} className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Activar</button>}
                      {puede('PROCESOS', 'editar') && <button disabled={guardando} onClick={() => {
                        setEditando(item.id);
                        setNombreEditado(item.nombre);
                        setPostulantesEditados(item.postulantes);
                        setFechaEditada(item.fechaExamen ? item.fechaExamen.slice(0, 10) : '');
                        setTurnoEditado(item.turno || 'MAÑANA');
                      }} className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Editar</button>}
                      {puede('PROCESOS', 'borrar') && <button disabled={guardando || procesos.length < 2} onClick={() => borrar(item.id, item.nombre)} className="px-3 py-2 rounded-lg border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40">Eliminar</button>}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {proceso && <p className="text-[11px] text-slate-500">Proceso actualmente seleccionado: <strong className="text-slate-700">{proceso.nombre}</strong>.</p>}
    </section>
  );
}
