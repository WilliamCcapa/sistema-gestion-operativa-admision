'use client';

import { useEffect, useState } from 'react';
import { BadgeCheck, ChevronLeft, ChevronRight, Pencil, Search, Users, X } from 'lucide-react';
import { Modal } from '@/components/Modal';
import { useAforo } from '@/context/AforoContext';
import { useToast } from '@/context/ToastContext';
import { api, ApiError } from '@/lib/api';
import type { PersonaT, TipoPersonal } from '@/lib/types';

const TIPOS: { value: TipoPersonal; label: string }[] = [
  { value: 'CONTROLADOR', label: 'Controlador' },
  { value: 'TECNICO', label: 'Técnico' },
  { value: 'GUARDERO', label: 'Guardero' },
  { value: 'GARRET', label: 'Encargado de Garret' },
  { value: 'ARCOS', label: 'Encargado de arcos' },
  { value: 'ORIENTADOR_EXTERNO', label: 'Orientador externo' },
  { value: 'ORIENTADOR_INTERNO', label: 'Orientador interno' },
  { value: 'DETECTOR_FACIAL', label: 'Encargado del detector facial' },
  { value: 'IMAGEN_TV', label: 'Personal de Imagen y TV' },
];

const tipoLabel = (tipo: TipoPersonal) => TIPOS.find((item) => item.value === tipo)?.label ?? tipo;
const TAMANO_PAGINA_INICIAL = 25;

interface PaginaPersonas {
  data: PersonaT[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export default function PersonalRegistrado() {
  const { proceso, d, puede, refrescarAsignaciones } = useAforo();
  const toast = useToast();
  const puedeEditar = puede('PERSONAS', 'editar');
  const edicionHabilitada = puedeEditar && d.faltantes === 0;
  const [personas, setPersonas] = useState<PersonaT[]>([]);
  const [total, setTotal] = useState(0);
  const [busqueda, setBusqueda] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState<'TODOS' | TipoPersonal>('TODOS');
  const [pagina, setPagina] = useState(1);
  const [tamanoPagina, setTamanoPagina] = useState(TAMANO_PAGINA_INICIAL);
  const [totalPaginas, setTotalPaginas] = useState(0);
  const [recarga, setRecarga] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [editando, setEditando] = useState<PersonaT | null>(null);
  const [nombres, setNombres] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [tipo, setTipo] = useState<TipoPersonal>('CONTROLADOR');
  const [guardando, setGuardando] = useState(false);

  const procesoId = proceso?.id;

  useEffect(() => {
    if (!procesoId) {
      setPersonas([]);
      setTotal(0);
      setTotalPaginas(0);
      setCargando(false);
      return undefined;
    }

    const controlador = new AbortController();
    const parametros = new URLSearchParams({
      procesoId: String(procesoId),
      page: String(pagina),
      pageSize: String(tamanoPagina),
    });
    const termino = busqueda.trim();
    if (termino) parametros.set('search', termino);
    if (tipoFiltro !== 'TODOS') parametros.set('tipo', tipoFiltro);

    setCargando(true);
    setErrorCarga('');
    const timer = window.setTimeout(async () => {
      try {
        const resultado = await api<PaginaPersonas>(`/personas?${parametros.toString()}`, { signal: controlador.signal });
        if (controlador.signal.aborted) return;
        setPersonas(resultado.data);
        setTotal(resultado.total);
        setTotalPaginas(resultado.totalPages);
        if (pagina !== resultado.page) setPagina(resultado.page);
      } catch (error) {
        if (controlador.signal.aborted || (error instanceof ApiError && error.status === 401)) return;
        const mensaje = error instanceof Error ? error.message : 'Error inesperado';
        setErrorCarga(mensaje);
        toast('No se pudo cargar el personal', mensaje, true);
      } finally {
        if (!controlador.signal.aborted) setCargando(false);
      }
    }, termino ? 250 : 0);

    return () => {
      window.clearTimeout(timer);
      controlador.abort();
    };
  }, [procesoId, pagina, tamanoPagina, busqueda, tipoFiltro, recarga, toast]);

  function abrirEdicion(persona: PersonaT) {
    setEditando(persona);
    setNombres(persona.nombres);
    setApellidos(persona.apellidos);
    setTipo(persona.tipo);
  }

  function cerrarEdicion() {
    if (guardando) return;
    setEditando(null);
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!procesoId || !editando) return;
    const datos = {
      nombres: nombres.trim().replace(/\s+/g, ' '),
      apellidos: apellidos.trim().replace(/\s+/g, ' '),
      tipo,
    };
    if (datos.nombres.length < 2 || datos.apellidos.length < 2) {
      toast('Revisa los datos', 'Nombres y apellidos deben tener al menos 2 caracteres.', true);
      return;
    }
    setGuardando(true);
    try {
      await api(`/personas/${editando.id}?procesoId=${procesoId}`, {
        method: 'PATCH',
        body: JSON.stringify(datos),
      });
      toast('Personal actualizado', `${datos.apellidos}, ${datos.nombres}`);
      setEditando(null);
      setRecarga((valor) => valor + 1);
      await refrescarAsignaciones();
    } catch (error) {
      toast('No se pudo actualizar', error instanceof Error ? error.message : 'Error inesperado', true);
    } finally {
      setGuardando(false);
    }
  }

  if (!proceso) {
    return <section className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">No hay un proceso activo.</section>;
  }

  return (
    <section className="space-y-5">
      <header className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <p className="text-[10px] font-bold uppercase tracking-widest text-unsa-guinda">Personal del proceso</p>
        <div className="mt-1 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Lista de personal registrado</h2>
            <p className="mt-1 text-xs text-slate-500">Consulta todos los registros del examen y corrige nombres o tipo de personal.</p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-unsa-guinda">
            <Users className="h-4 w-4" /> {total} personas
          </span>
        </div>
      </header>

      {puedeEditar && d.faltantes > 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          Puedes revisar la lista, pero para editar personal primero completa la selección de aulas del proceso.
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              aria-label="Buscar personal"
              value={busqueda}
              onChange={(e) => { setBusqueda(e.target.value); setPagina(1); }}
              maxLength={100}
              placeholder="Buscar por nombre o DNI…"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs"
            />
          </div>
          <select
            aria-label="Filtrar por tipo de personal"
            value={tipoFiltro}
            onChange={(e) => { setTipoFiltro(e.target.value as 'TODOS' | TipoPersonal); setPagina(1); }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="TODOS">Todos los tipos</option>
            {TIPOS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </div>

        {errorCarga ? (
          <div role="alert" className="m-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            No se pudo obtener la lista: {errorCarga}
            <button type="button" onClick={() => setRecarga((valor) => valor + 1)} className="ml-2 font-bold underline">Reintentar</button>
          </div>
        ) : cargando ? (
          <p className="p-8 text-center text-sm text-slate-500">Cargando personal…</p>
        ) : personas.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            {total === 0 ? 'Todavía no hay personal registrado en este proceso.' : 'No hay registros que coincidan con la búsqueda.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Apellidos y nombres</th>
                  <th className="px-4 py-3">DNI</th>
                  <th className="px-4 py-3">Tipo de personal</th>
                  <th className="px-4 py-3">Estado</th>
                  {puedeEditar && <th className="px-4 py-3 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {personas.map((persona) => (
                  <tr key={persona.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-800">{persona.apellidos}, {persona.nombres}</td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">{persona.dni}</td>
                    <td className="px-4 py-3 text-slate-700">{tipoLabel(persona.tipo)}</td>
                    <td className="px-4 py-3">
                      {persona.seleccionado
                        ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700"><BadgeCheck className="h-3 w-3" /> Seleccionado</span>
                        : <span className="text-[10px] text-slate-400">Candidato</span>}
                    </td>
                    {puedeEditar && (
                      <td className="px-4 py-3 text-right">
                        <button type="button" disabled={!edicionHabilitada || cargando} title={!edicionHabilitada ? 'Completa la selección de aulas para habilitar la edición' : undefined} onClick={() => abrirEdicion(persona)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700 hover:border-unsa-guinda hover:text-unsa-guinda disabled:cursor-not-allowed disabled:opacity-40">
                          <Pencil className="h-3.5 w-3.5" /> Editar
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!cargando && !errorCarga && total > 0 && (
          <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] text-slate-500">
              Mostrando {(pagina - 1) * tamanoPagina + 1}–{Math.min(pagina * tamanoPagina, total)} de {total} registros
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
              <label className="flex items-center gap-2 text-[11px] text-slate-600">
                Filas por página
                <select
                  value={tamanoPagina}
                  onChange={(e) => { setTamanoPagina(Number(e.target.value)); setPagina(1); }}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                >
                  {[25, 50, 100].map((cantidad) => <option key={cantidad} value={cantidad}>{cantidad}</option>)}
                </select>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Página anterior"
                  disabled={pagina <= 1 || cargando}
                  onClick={() => setPagina((actual) => Math.max(1, actual - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" /> Anterior
                </button>
                <span className="whitespace-nowrap text-[11px] text-slate-600">Página {pagina} de {totalPaginas}</span>
                <button
                  type="button"
                  aria-label="Página siguiente"
                  disabled={pagina >= totalPaginas || cargando}
                  onClick={() => setPagina((actual) => Math.min(totalPaginas, actual + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Siguiente <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {editando && (
        <Modal titulo="Editar personal registrado" onClose={cerrarEdicion}>
          <form onSubmit={guardar} className="space-y-4 p-5">
            <label className="block text-xs font-semibold text-slate-700">
              Nombres
              <input autoFocus required minLength={2} value={nombres} onChange={(e) => setNombres(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Apellidos
              <input required minLength={2} value={apellidos} onChange={(e) => setApellidos(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Tipo de personal
              <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoPersonal)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal">
                {TIPOS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            {tipo !== editando.tipo && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
                Cambiar el tipo quitará a esta persona del sorteo anterior; deberá volver a sortearse para quedar seleccionada en el nuevo tipo.
              </p>
            )}
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button type="button" disabled={guardando} onClick={cerrarEdicion} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">
                <X className="h-3.5 w-3.5" /> Cancelar
              </button>
              <button type="submit" disabled={guardando} className="rounded-lg bg-unsa-guinda px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                {guardando ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
