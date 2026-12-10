'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Mail, Pencil, Phone, Search, Shuffle, Trash2, Trophy, UserPlus, Users, X } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { useAforo } from '@/context/AforoContext';
import type { PersonaT, TipoPersonal } from '@/lib/types';
import TableroSorteo, { type PersonaSorteo, type ModoSorteo } from './TableroSorteo';

const TIPOS = [
  { value: 'CONTROLADOR', label: 'Controladores', singular: 'Controlador', color: 'rose' },
  { value: 'TECNICO', label: 'Técnicos', singular: 'Técnico', color: 'blue' },
  { value: 'GUARDERO', label: 'Guarderos', singular: 'Guardero', color: 'emerald' },
  { value: 'GARRET', label: 'Garret', singular: 'Encargado de Garret', color: 'slate' },
  { value: 'ARCOS', label: 'Arcos', singular: 'Encargado de Arcos', color: 'violet' },
  { value: 'ORIENTADOR_EXTERNO', label: 'Orient. externos', singular: 'Orientador externo', color: 'amber' },
  { value: 'ORIENTADOR_INTERNO', label: 'Orient. internos', singular: 'Orientador interno', color: 'cyan' },
  { value: 'DETECTOR_FACIAL', label: 'Detector facial', singular: 'Encargado del detector facial', color: 'pink' },
  { value: 'IMAGEN_TV', label: 'Imagen y UNSA TV', singular: 'Personal de imagen', color: 'orange' },
] as const;
type Tipo = TipoPersonal;

type Persona = PersonaT;
type Datos = { nombres: string; apellidos: string; dni: string; correo: string; celular: string };
type Fila = Datos & { tipo: Tipo; origen: number; error?: string };
type Bombo = { id: number; tipo: Tipo; modo: ModoSorteo; participantes: PersonaSorteo[]; ganadores: PersonaSorteo[] };

const VACIO: Datos = { nombres: '', apellidos: '', dni: '', correo: '', celular: '' };
const COLORES: Record<string, string> = {
  rose: 'bg-rose-50 text-rose-800 border-rose-200',
  blue: 'bg-blue-50 text-blue-800 border-blue-200',
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  slate: 'bg-slate-100 text-slate-800 border-slate-300',
  violet: 'bg-violet-50 text-violet-800 border-violet-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  cyan: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  pink: 'bg-pink-50 text-pink-800 border-pink-200',
  orange: 'bg-orange-50 text-orange-800 border-orange-200',
};

const sinTildes = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const limpiarTexto = (s: unknown) => String(s ?? '').trim().replace(/\s+/g, ' ');
const nombreTipo = (t: Tipo) => TIPOS.find((x) => x.value === t)!.singular;

function normalizarTipo(raw: unknown): Tipo | null {
  const t = sinTildes(String(raw ?? '')).toLowerCase().replace(/[\s_-]+/g, ' ').trim();
  if (t.startsWith('tecn')) return 'TECNICO';
  if (t.startsWith('control')) return 'CONTROLADOR';
  if (t.startsWith('guard')) return 'GUARDERO';
  if (t.startsWith('garret')) return 'GARRET';
  if (t.startsWith('arco')) return 'ARCOS';
  if (t.includes('orient') && t.includes('ext')) return 'ORIENTADOR_EXTERNO';
  if (t.includes('orient') && t.includes('int')) return 'ORIENTADOR_INTERNO';
  if (t.includes('detector') && t.includes('facial')) return 'DETECTOR_FACIAL';
  if (t.includes('imagen') || t.includes('tv')) return 'IMAGEN_TV';
  return null;
}

/** Devuelve el primer error de validación de una persona, o undefined si está bien. */
function validar(d: Datos): string | undefined {
  if (d.nombres.length < 2) return 'Nombres vacíos o muy cortos';
  if (d.apellidos.length < 2) return 'Apellidos vacíos o muy cortos';
  if (!/^\d{8}$/.test(d.dni)) return 'DNI debe tener 8 dígitos';
  if (d.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.correo)) return 'Correo no válido';
  if (d.celular && !/^9\d{8}$/.test(d.celular)) return 'Celular: 9 dígitos y empieza con 9';
  return undefined;
}

type Props = {
  procesoId: number;
  puedeCrear?: boolean;
  puedeEditar?: boolean;
  puedeBorrar?: boolean;
  /** Cuántas personas pide el cálculo por tipo, p. ej. { TECNICO: 4, GARRET: 2 }. Si falta un tipo, no se muestra meta. */
  requeridos?: Partial<Record<Tipo, number>>;
};

export default function PersonasManager({ procesoId, puedeCrear = true, puedeEditar = true, puedeBorrar = true, requeridos }: Props) {
  const toast = useToast();
  const { sortearPersonal, refrescarAsignaciones } = useAforo();
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [tipoActivo, setTipoActivo] = useState<Tipo>('CONTROLADOR');
  const [form, setForm] = useState<Datos>(VACIO);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [filas, setFilas] = useState<Fila[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [cargando, setCargando] = useState(false);
  const [sortendo, setSortendo] = useState(false);
  const [modoSorteo, setModoSorteo] = useState<ModoSorteo>('uno');
  const [bombo, setBombo] = useState<Bombo | null>(null);
  const [ganadores, setGanadores] = useState<Persona[]>([]);
  const finBombo = useRef<(() => void) | null>(null);
  const corridaId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const etiqueta = TIPOS.find((t) => t.value === tipoActivo)!;

  const cargar = useCallback(async () => {
    try {
      setPersonas(await api<Persona[]>(`/personas?procesoId=${procesoId}`));
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) {
        toast('No se pudo cargar el personal', error instanceof Error ? error.message : 'Error inesperado', true);
      }
    }
  }, [procesoId, toast]);
  useEffect(() => { cargar(); }, [cargar]);

  const conteo = (t: Tipo) => personas.filter((p) => p.tipo === t).length;
  const sorteados = (t: Tipo) => personas.filter((p) => p.tipo === t && p.seleccionado).length;
  const necesarios = requeridos?.[tipoActivo];
  const faltan = necesarios === undefined ? 0 : Math.max(0, necesarios - conteo(tipoActivo));

  const lista = useMemo(() => {
    const q = sinTildes(busqueda).toLowerCase().trim();
    return personas.filter((p) =>
      p.tipo === tipoActivo &&
      (!q || sinTildes(`${p.apellidos} ${p.nombres} ${p.dni} ${p.correo ?? ''} ${p.celular ?? ''}`).toLowerCase().includes(q)));
  }, [personas, tipoActivo, busqueda]);

  const resultadoTipo = useMemo(() => {
    const recientes = ganadores.filter((persona) => persona.tipo === tipoActivo);
    if (recientes.length) return recientes;
    return personas
      .filter((persona) => persona.tipo === tipoActivo && persona.seleccionado)
      .sort((a, b) => (a.ordenSorteo ?? Number.MAX_SAFE_INTEGER) - (b.ordenSorteo ?? Number.MAX_SAFE_INTEGER));
  }, [ganadores, personas, tipoActivo]);

  const seleccionadosParaExcel = useMemo(() => [
    ...personas.filter((persona) => persona.seleccionado && persona.tipo !== tipoActivo),
    ...resultadoTipo,
  ].sort((a, b) => {
    const ordenTipo = TIPOS.findIndex((tipo) => tipo.value === a.tipo) - TIPOS.findIndex((tipo) => tipo.value === b.tipo);
    return ordenTipo || (a.ordenSorteo ?? Number.MAX_SAFE_INTEGER) - (b.ordenSorteo ?? Number.MAX_SAFE_INTEGER);
  }), [personas, resultadoTipo, tipoActivo]);

  /* ---------- Alta / edición manual ---------- */
  const set = (k: keyof Datos) => (e: React.ChangeEvent<HTMLInputElement>) => {
    let v = e.target.value;
    if (k === 'dni') v = v.replace(/\D/g, '').slice(0, 8);
    if (k === 'celular') v = v.replace(/\D/g, '').slice(0, 9);
    setForm((f) => ({ ...f, [k]: v }));
  };

  function cancelarEdicion() { setEditandoId(null); setForm(VACIO); setMsg(null); }

  function editar(p: Persona) {
    setEditandoId(p.id);
    setTipoActivo(p.tipo);
    setForm({ nombres: p.nombres, apellidos: p.apellidos, dni: p.dni, correo: p.correo ?? '', celular: p.celular ?? '' });
    setMsg(null);
  }

  async function guardarManual(e: React.FormEvent) {
    e.preventDefault();
    const datos: Datos = { ...form, nombres: limpiarTexto(form.nombres), apellidos: limpiarTexto(form.apellidos), correo: form.correo.trim().toLowerCase() };
    const error = validar(datos);
    if (error) return setMsg({ ok: false, texto: error });
    setCargando(true);
    try {
      // null (no undefined) para poder borrar correo/celular al editar
      const body = JSON.stringify({
        procesoId,
        nombres: datos.nombres, apellidos: datos.apellidos, dni: datos.dni, tipo: tipoActivo,
        correo: datos.correo || null, celular: datos.celular || null,
      });
      await api(editandoId ? `/personas/${editandoId}?procesoId=${procesoId}` : '/personas', { method: editandoId ? 'PATCH' : 'POST', body });
      toast(editandoId ? 'Datos actualizados' : `${etiqueta.singular} agregado`, `${datos.apellidos}, ${datos.nombres}`);
      cancelarEdicion();
      await cargar();
      await refrescarAsignaciones();
    } catch (err) {
      setMsg({ ok: false, texto: err instanceof Error ? err.message : 'No se pudo guardar.' });
    } finally { setCargando(false); }
  }

  async function quitar(p: Persona) {
    try { await api(`/personas/${p.id}?procesoId=${procesoId}`, { method: 'DELETE' }); if (editandoId === p.id) cancelarEdicion(); await cargar(); await refrescarAsignaciones(); }
    catch (err) { toast('No se pudo quitar', err instanceof Error ? err.message : 'Error inesperado', true); }
  }

  /* ---------- Excel ---------- */
  function descargarPlantilla() {
    const ws = XLSX.utils.aoa_to_sheet([
      ['Nombres', 'Apellidos', 'DNI', 'Correo', 'Celular', 'Tipo'],
      ['Juan Carlos', 'Pérez Quispe', '45678912', 'juan.perez@correo.com', '987654321', 'Técnico'],
      ['María Elena', 'Gómez Rojas', '01234567', '', '912345678', 'Controlador'],
      ['Luis Alberto', 'Mamani Ccori', '70123456', '', '923456789', 'Guardero'],
    ]);
    // DNI y celular como texto para no perder ceros a la izquierda
    for (const r of [2, 3, 4]) {
      for (const c of ['C', 'E']) { const cell = ws[`${c}${r}`]; if (cell) cell.t = 's'; }
    }
    ws['!cols'] = [{ wch: 22 }, { wch: 26 }, { wch: 12 }, { wch: 30 }, { wch: 12 }, { wch: 20 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Personal');
    XLSX.writeFile(wb, 'plantilla_personal.xlsx');
  }

  function descargarSorteados() {
    const ws = XLSX.utils.aoa_to_sheet([
      ['N.º', 'Tipo', 'Apellidos', 'Nombres', 'DNI', 'Celular', 'Correo', 'Orden de sorteo'],
      ...seleccionadosParaExcel.map((persona, index) => [
        index + 1,
        TIPOS.find((tipo) => tipo.value === persona.tipo)?.label ?? persona.tipo,
        persona.apellidos,
        persona.nombres,
        persona.dni,
        persona.celular ?? '',
        persona.correo ?? '',
        persona.ordenSorteo ?? '',
      ]),
    ]);
    ws['!cols'] = [{ wch: 7 }, { wch: 22 }, { wch: 26 }, { wch: 22 }, { wch: 12 }, { wch: 14 }, { wch: 32 }, { wch: 16 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sorteados');
    XLSX.writeFile(wb, `sorteados_proceso_${procesoId}.xlsx`);
  }

  async function leerExcel(file: File) {
    setMsg(null);
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false });
    const visto = new Set<string>();

    const out: Fila[] = rows.map((r, i) => {
      const get = (...claves: string[]) => {
        const key = Object.keys(r).find((c) => claves.includes(sinTildes(c).toLowerCase().trim()));
        return key ? r[key] : '';
      };
      const rawTipo = get('tipo');
      const tipo = normalizarTipo(rawTipo) ?? tipoActivo; // sin columna Tipo → usa la pestaña activa
      const dniLimpio = String(get('dni')).replace(/\D/g, '');
      const datos: Datos = {
        nombres: limpiarTexto(get('nombres', 'nombre')),
        apellidos: limpiarTexto(get('apellidos', 'apellido')),
        dni: dniLimpio ? dniLimpio.padStart(8, '0') : '', // recupera ceros que Excel pudo quitar
        correo: limpiarTexto(get('correo', 'email', 'correo electronico')).toLowerCase(),
        celular: String(get('celular', 'telefono', 'cel')).replace(/\D/g, ''),
      };
      let error = validar(datos);
      if (!error && String(rawTipo).trim() && !normalizarTipo(rawTipo)) error = `Tipo no reconocido: "${rawTipo}"`;
      if (!error) {
        const clave = `${datos.dni}|${tipo}`;
        if (visto.has(clave)) error = 'DNI repetido en el archivo';
        visto.add(clave);
      }
      return { ...datos, tipo, origen: i + 2, error };
    });
    setFilas(out);
    if (inputRef.current) inputRef.current.value = '';
  }

  const validas = filas.filter((f) => !f.error);

  /* ---------- Sorteo con bombo ---------- */
  async function sortear() {
    const cantidad = necesarios ?? 0;
    const candidatos = personas.filter((p) => p.tipo === tipoActivo);
    if (candidatos.length < cantidad) {
      setMsg({ ok: false, texto: `Hay ${candidatos.length} candidatos y se necesitan ${cantidad}. Registra más personas antes de sortear.` });
      return;
    }

    setMsg(null);
    setGanadores([]);
    setBombo(null);

    const bolsa = [...candidatos];
    for (let i = bolsa.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bolsa[i], bolsa[j]] = [bolsa[j], bolsa[i]];
    }
    const elegidos = bolsa.slice(0, cantidad);
    setSortendo(true);

    // Sin personal requerido: se guarda sin animación.
    if (!elegidos.length) {
      const ok = await sortearPersonal(tipoActivo, []);
      setSortendo(false);
      if (ok) { toast('Sorteo guardado', 'Sin personal requerido para este tipo.'); await cargar(); }
      return;
    }

    // El resultado ya está decidido; el bombo solo lo muestra mientras se guarda.
    const animacion = new Promise<void>((resolve) => { finBombo.current = resolve; });
    setBombo({
      id: ++corridaId.current,
      tipo: tipoActivo,
      modo: modoSorteo,
      participantes: candidatos.map((p) => ({ id: p.id, nombre: `${p.apellidos}, ${p.nombres}` })),
      ganadores: elegidos.map((p) => ({ id: p.id, nombre: `${p.apellidos}, ${p.nombres}` })),
    });
    const exito = await sortearPersonal(tipoActivo, elegidos.map((p) => p.id));
    if (!exito) { finBombo.current = null; setBombo(null); setSortendo(false); return; }
    await animacion;
    setGanadores(elegidos);
    setSortendo(false);
    toast('Sorteo guardado', `${elegidos.length} personas seleccionadas para ${etiqueta.label.toLowerCase()}.`);
    await cargar();
  }

  async function confirmarCarga() {
    setCargando(true);
    try {
      const r = await api<{ nuevos: number; actualizados: number }>('/personas/masivo', {
        method: 'POST',
        body: JSON.stringify({
          procesoId,
          personas: validas.map(({ nombres, apellidos, dni, tipo, correo, celular }) => ({
            nombres, apellidos, dni, tipo, correo: correo || undefined, celular: celular || undefined,
          })),
        }),
      });
      const texto = `${r.nuevos} nuevos • ${r.actualizados} actualizados`;
      setMsg({ ok: true, texto });
      toast('Importación completada', texto);
      setFilas([]);
      await cargar();
      await refrescarAsignaciones();
    } catch (err) {
      setMsg({ ok: false, texto: err instanceof Error ? err.message : 'Error al guardar el archivo.' });
    } finally { setCargando(false); }
  }

  const campo = 'w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-unsa-guinda/10 text-unsa-guinda flex items-center justify-center"><Users className="w-5 h-5" /></div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">Registro de personal</h3>
          <p className="text-[11px] text-slate-500">Agrega personas una por una o súbelas todas juntas desde Excel.</p>
        </div>
      </div>

      {/* Pestañas: registrados / necesarios */}
      <div className="px-5 pt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {TIPOS.map((t) => {
            const req = requeridos?.[t.value];
            const reg = conteo(t.value);
            return (
              <button key={t.value} onClick={() => setTipoActivo(t.value)} disabled={sortendo}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors disabled:cursor-not-allowed ${tipoActivo === t.value ? COLORES[t.color] + ' ring-2 ring-offset-1 ring-slate-200' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`}>
                {t.label}{' '}
                <span className={`ml-1 ${req === undefined ? 'opacity-70' : reg >= req ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {req === undefined ? reg : `${reg} cand. · ${sorteados(t.value)}/${req}`}
                </span>
              </button>
            );
          })}
        </div>
        <button type="button" onClick={descargarSorteados} disabled={!seleccionadosParaExcel.length || sortendo}
          className="px-3 py-2 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-bold inline-flex items-center gap-2 hover:bg-emerald-100 disabled:opacity-45 disabled:cursor-not-allowed">
          <Download className="w-4 h-4" /> Descargar sorteados ({seleccionadosParaExcel.length})
        </button>
      </div>
      {necesarios !== undefined && (
        <p className={`mx-5 mt-3 px-3 py-2 rounded-lg text-xs ${faltan > 0 ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>
          {faltan > 0
            ? `Según el cálculo necesitas ${necesarios} ${etiqueta.label.toLowerCase()}. Faltan ${faltan} por registrar.`
            : `Cubierto: tienes los ${necesarios} ${etiqueta.label.toLowerCase()} que pide el cálculo.`}
        </p>
      )}

      {necesarios !== undefined && (
        <div className="mx-5 mt-4 rounded-xl border border-unsa-guinda/20 bg-rose-50/50 p-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2"><Shuffle className="w-4 h-4 text-unsa-guinda" /> Sorteo visible de {etiqueta.label.toLowerCase()}</h4>
              <p className="text-[11px] text-slate-600 mt-1">Se elegirán {necesarios} de {conteo(tipoActivo)} candidatos. Todos participan en la selección aleatoria.</p>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div role="group" aria-label="Forma de revelar a los ganadores" className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
                {([['uno', 'Uno por uno'], ['todos', 'Todos a la vez']] as const).map(([m, texto]) => (
                  <button key={m} type="button" disabled={sortendo} aria-pressed={modoSorteo === m} onClick={() => setModoSorteo(m)}
                    className={`rounded-md px-3 py-1.5 disabled:cursor-not-allowed ${modoSorteo === m ? 'bg-unsa-guinda text-white' : 'text-slate-500 hover:bg-slate-50'}`}>
                    {texto}
                  </button>
                ))}
              </div>
              <button type="button" onClick={sortear} disabled={!puedeEditar || sortendo || cargando || conteo(tipoActivo) < necesarios}
                className="px-4 py-2.5 bg-unsa-guinda text-white rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-45">
                <Shuffle className={`w-3.5 h-3.5 ${sortendo ? 'animate-spin' : ''}`} />{sortendo ? 'Sorteando…' : `Sortear ${necesarios}`}
              </button>
            </div>
          </div>
          {!sortendo && resultadoTipo.length > 0 && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-white p-3">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h5 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-emerald-900">
                  <Trophy className="w-4 h-4 text-amber-500" /> Personal seleccionado
                </h5>
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800">{resultadoTipo.length} ganadores</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {resultadoTipo.map((persona, index) => (
                  <div key={persona.id} className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-extrabold text-amber-800">{index + 1}</span>
                    <Trophy className="w-4 h-4 shrink-0 text-amber-500" />
                    <span className="text-xs font-bold text-slate-800">{persona.apellidos}, {persona.nombres}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Ventana del sorteo: ocupa la pantalla para que todos lo vean */}
      {bombo && bombo.tipo === tipoActivo && (
        <div role="dialog" aria-modal="true" aria-label={`Sorteo de ${etiqueta.label.toLowerCase()}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-3 backdrop-blur-sm sm:p-6">
          <div className="max-h-full w-full max-w-5xl overflow-y-auto rounded-3xl bg-white p-3 shadow-2xl sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-3 px-1">
              <h4 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <Shuffle className="h-4 w-4 text-unsa-guinda" /> Sorteo de {etiqueta.label.toLowerCase()}
                <span className="text-xs font-semibold text-slate-500">· {bombo.ganadores.length} de {bombo.participantes.length}</span>
              </h4>
              {!sortendo && (
                <button type="button" onClick={() => setBombo(null)} aria-label="Cerrar sorteo"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
              )}
            </div>
            <TableroSorteo
              key={bombo.id}
              modo={bombo.modo}
              participantes={bombo.participantes}
              ganadores={bombo.ganadores}
              onTerminar={() => finBombo.current?.()}
            />
            {!sortendo && (
              <button type="button" onClick={() => setBombo(null)}
                className="mt-3 w-full rounded-xl bg-unsa-guinda px-4 py-3 text-sm font-bold text-white hover:opacity-90">
                Cerrar y ver resultados
              </button>
            )}
          </div>
        </div>
      )}

      <div className="p-5 grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Formulario manual */}
        <form onSubmit={guardarManual} className="lg:col-span-3 rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <UserPlus className="w-4 h-4 text-unsa-guinda" />
              {editandoId ? `Editando ${etiqueta.singular.toLowerCase()}` : `Opción 1 · Agregar ${etiqueta.singular.toLowerCase()} manualmente`}
            </div>
            {editandoId && <button type="button" onClick={cancelarEdicion} className="text-[11px] text-slate-500 hover:text-slate-800 flex items-center gap-1"><X className="w-3 h-3" /> Cancelar</button>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-[11px] font-semibold text-slate-600">Nombres *
              <input value={form.nombres} onChange={set('nombres')} disabled={!(editandoId ? puedeEditar : puedeCrear)} placeholder="Juan Carlos" className={campo + ' mt-1 font-normal'} /></label>
            <label className="text-[11px] font-semibold text-slate-600">Apellidos *
              <input value={form.apellidos} onChange={set('apellidos')} disabled={!(editandoId ? puedeEditar : puedeCrear)} placeholder="Pérez Quispe" className={campo + ' mt-1 font-normal'} /></label>
            <label className="text-[11px] font-semibold text-slate-600">DNI *
              <input value={form.dni} onChange={set('dni')} disabled={!(editandoId ? puedeEditar : puedeCrear)} inputMode="numeric" placeholder="8 dígitos" className={campo + ' mt-1 font-normal'} /></label>
            <label className="text-[11px] font-semibold text-slate-600">Celular
              <input value={form.celular} onChange={set('celular')} disabled={!(editandoId ? puedeEditar : puedeCrear)} inputMode="numeric" placeholder="9XXXXXXXX" className={campo + ' mt-1 font-normal'} /></label>
            <label className="text-[11px] font-semibold text-slate-600 sm:col-span-2">Correo
              <input type="email" value={form.correo} onChange={set('correo')} disabled={!(editandoId ? puedeEditar : puedeCrear)} placeholder="nombre@correo.com" className={campo + ' mt-1 font-normal'} /></label>
          </div>
          <button disabled={!(editandoId ? puedeEditar : puedeCrear) || cargando} className="px-4 py-2 bg-unsa-guinda text-white rounded-lg text-xs font-semibold disabled:opacity-50">
            {editandoId ? 'Guardar cambios' : `Agregar ${etiqueta.singular.toLowerCase()}`}
          </button>
        </form>

        {/* Excel */}
        <div className="lg:col-span-2 rounded-xl border border-dashed border-slate-300 p-4 space-y-3 bg-slate-50/60">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800"><FileSpreadsheet className="w-4 h-4 text-emerald-700" /> Opción 2 · Importar desde Excel</div>
          <ol className="text-[11px] text-slate-600 list-decimal pl-4 space-y-0.5">
            <li>Descarga la plantilla.</li>
            <li>Columnas: <b>Nombres, Apellidos, DNI</b> (obligatorias), Correo, Celular y Tipo.</li>
            <li>Tipo: Controlador, Técnico, Guardero, Garret, Arcos, Orientador externo, Orientador interno, Detector facial o Imagen.</li>
            <li>Si “Tipo” va vacío se usa la pestaña activa ({etiqueta.label.toLowerCase()}).</li>
            <li>Si el DNI ya existe en ese tipo, se actualizan sus datos.</li>
          </ol>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={descargarPlantilla} className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold flex items-center gap-1 hover:bg-slate-100"><Download className="w-4 h-4" /> Plantilla</button>
            <label className={`px-3 py-2 bg-emerald-700 text-white rounded-lg text-xs font-semibold cursor-pointer ${!(puedeCrear && puedeEditar) ? 'opacity-50 pointer-events-none' : 'hover:bg-emerald-800'}`}>
              Subir Excel
              <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" disabled={!(puedeCrear && puedeEditar)} onChange={(e) => e.target.files?.[0] && leerExcel(e.target.files[0])} />
            </label>
          </div>
        </div>
      </div>

      {msg && (
        <div className={`mx-5 mb-4 px-3 py-2 rounded-lg text-xs flex items-center gap-2 ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'}`}>
          {msg.ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />} {msg.texto}
        </div>
      )}

      {/* Vista previa del Excel */}
      {filas.length > 0 && (
        <div className="mx-5 mb-5 border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-800">Vista previa: {validas.length} válidas · {filas.length - validas.length} con error (se omiten)</span>
            <div className="flex gap-2">
              <button onClick={() => setFilas([])} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold">Cancelar</button>
              <button onClick={confirmarCarga} disabled={!validas.length || cargando || !(puedeCrear && puedeEditar)} className="px-3 py-1.5 rounded-lg bg-unsa-guinda text-white font-semibold disabled:opacity-50">Guardar {validas.length} en la BD</button>
            </div>
          </div>
          <div className="max-h-64 overflow-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-white text-slate-500 uppercase">
                <tr>{['Fila', 'Apellidos', 'Nombres', 'DNI', 'Celular', 'Correo', 'Tipo', 'Estado'].map((h) => <th key={h} className="py-2 px-3 text-left">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filas.map((f, i) => (
                  <tr key={i} className={f.error ? 'bg-red-50/60' : ''}>
                    <td className="py-1.5 px-3 text-slate-400">{f.origen}</td>
                    <td className="px-3 font-medium">{f.apellidos || '—'}</td><td className="px-3">{f.nombres || '—'}</td>
                    <td className="px-3 tabular-nums">{f.dni || '—'}</td><td className="px-3 tabular-nums">{f.celular || '—'}</td>
                    <td className="px-3">{f.correo || '—'}</td><td className="px-3">{nombreTipo(f.tipo)}</td>
                    <td className="px-3">{f.error ? <span className="text-red-700">{f.error}</span> : <span className="text-emerald-700">OK</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Lista registrada */}
      <div className="px-5 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <p className="text-[11px] font-bold uppercase text-slate-400">Registrados · {etiqueta.label} ({lista.length})</p>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre, DNI…" aria-label="Buscar personal" className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg w-56" />
          </div>
        </div>
        {lista.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center border border-dashed rounded-xl">
            {busqueda ? 'Sin resultados para tu búsqueda.' : `Aún no hay ${etiqueta.label.toLowerCase()} registrados. Agrega el primero arriba 👆`}
          </p>
        ) : (
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="max-h-72 overflow-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500 uppercase">
                  <tr><th className="py-2 px-3 text-left">Apellidos y nombres</th><th className="px-3 text-left">DNI</th><th className="px-3 text-left">Contacto</th><th className="px-3 text-left">Sorteo</th><th className="px-3 w-20" /></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lista.map((p) => (
                    <tr key={p.id} className={`hover:bg-slate-50 ${editandoId === p.id ? 'bg-amber-50/60' : ''}`}>
                      <td className="py-2 px-3"><span className="font-bold text-slate-900">{p.apellidos}</span>, {p.nombres}</td>
                      <td className="px-3 tabular-nums text-slate-700">{p.dni}</td>
                      <td className="px-3 text-slate-600 space-y-0.5">
                        {p.celular && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{p.celular}</span>}
                        {p.correo && <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{p.correo}</span>}
                        {!p.celular && !p.correo && <span className="text-slate-300">—</span>}
                      </td>
                      <td className="px-3">
                        {p.seleccionado && <span className="px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">Seleccionado</span>}
                      </td>
                      <td className="px-3 text-right whitespace-nowrap">
                        {puedeEditar && <button aria-label={`Editar ${p.nombres}`} onClick={() => editar(p)} className="w-7 h-7 rounded-lg hover:bg-slate-200 text-slate-500 inline-flex items-center justify-center"><Pencil className="w-3.5 h-3.5" /></button>}
                        {puedeBorrar && <button aria-label={`Quitar ${p.nombres}`} onClick={() => quitar(p)} className="w-7 h-7 rounded-lg hover:bg-red-100 text-slate-400 hover:text-red-600 inline-flex items-center justify-center"><Trash2 className="w-3.5 h-3.5" /></button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}