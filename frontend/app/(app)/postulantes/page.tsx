'use client';

import { ChangeEvent, useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Check, Download, Upload } from 'lucide-react';
import { useAforo } from '@/context/AforoContext';
import { api, ApiError, fmt } from '@/lib/api';
import { AREA_LABEL, type Area, type DemandaProgramasT, type ProgramaEstudioT } from '@/lib/types';

type Conteo = { codigo: string; postulantes: number };

const primario = 'inline-flex items-center justify-center gap-1.5 rounded-xl bg-unsa-guinda px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-unsa-guindaDark disabled:opacity-40';
const secundario = 'inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-40';
const tarjeta = 'space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs';

const normalizar = (v: unknown) =>
  String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');

type Item = { codigo: string; aulaId: number; postulantes: number };
type Pabellon = NonNullable<ReturnType<typeof useAforo>['resumen']>['pabellones'][number];
const campo = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-unsa-guinda';

const itemsDe = (datos: DemandaProgramasT): Item[] =>
  datos.distribucion.map((d) => ({ codigo: d.programaCodigo, aulaId: d.aulaId, postulantes: d.cantidad }));

type Aviso = { tipo: 'exito' | 'error' | 'pregunta'; titulo: string; mensaje: string; boton?: string; alAceptar?: () => void };

function VentanaAviso({ aviso, cerrar }: { aviso: Aviso | null; cerrar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (aviso && !ref.current?.open) ref.current?.showModal();
    if (!aviso) ref.current?.close();
  }, [aviso]);
  const estilo = aviso?.tipo === 'exito' ? { icono: '✓', color: 'bg-emerald-600' }
    : aviso?.tipo === 'error' ? { icono: '!', color: 'bg-rose-700' } : { icono: '?', color: 'bg-amber-600' };
  return (
    <dialog ref={ref} onClose={cerrar} aria-labelledby="aviso-titulo" className="m-auto text-xs w-[92vw] max-w-md rounded-3xl p-6 text-center shadow-2xl backdrop:bg-slate-900/60">
      {aviso && (
        <div className="space-y-4">
          <span aria-hidden className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold text-white ${estilo.color}`}>{estilo.icono}</span>
          <h3 id="aviso-titulo" className="text-lg font-bold text-slate-900">{aviso.titulo}</h3>
          <p className="whitespace-pre-line text-sm text-slate-700">{aviso.mensaje}</p>
          <div className="flex flex-col gap-2">
            {aviso.alAceptar && (
              <button type="button" className={primario} onClick={() => { cerrar(); aviso.alAceptar?.(); }}>{aviso.boton}</button>
            )}
            <button type="button" autoFocus className={`${secundario} justify-center`} onClick={cerrar}>{aviso.alAceptar ? 'No, volver' : 'Entendido'}</button>
          </div>
        </div>
      )}
    </dialog>
  );
}

function AsignarAulas({ datos, pabellones, disabled, onGuardar, avisar }: {
  datos: DemandaProgramasT; pabellones: Pabellon[]; disabled: boolean; onGuardar: (items: Item[]) => void; avisar: (aviso: Aviso) => void;
}) {
  const [codigo, setCodigo] = useState('');
  const [pabellonId, setPabellonId] = useState(0);
  const [piso, setPiso] = useState('');
  const [marcadas, setMarcadas] = useState<number[]>([]);
  const [cantidad, setCantidad] = useState('');

  const programa = datos.programas.find((p) => p.codigo === codigo);
  const codigosGrupo = new Set(
    datos.programas.filter((p) => p.area === programa?.area).map((p) => p.codigo),
  );
  const areasAsignadas = new Set(
    datos.distribucion
      .filter((d) => codigosGrupo.has(d.programaCodigo))
      .map((d) => pabellones.find((p) => p.id === d.pabellonId)?.area)
      .filter((area): area is Area => Boolean(area)),
  );
  const areaPermitida = areasAsignadas.size === 1 ? [...areasAsignadas][0] : undefined;
  const areaInconsistente = areasAsignadas.size > 1;
  const aulas = pabellones.find((p) => p.id === pabellonId)?.aulas.filter((a) => a.disponible) ?? [];
  const pisos = [...new Set(aulas.map((a) => a.pisoNombre))];
  const ubicados = datos.distribucion.filter((d) => d.programaCodigo === codigo).reduce((t, d) => t + d.cantidad, 0);
  const faltan = programa ? Math.max(0, programa.postulantes - ubicados) : 0;
  const libres = (id: number, aforo: number) =>
    Math.max(0, aforo - datos.distribucion.filter((d) => d.aulaId === id).reduce((t, d) => t + d.cantidad, 0));
  const visibles = aulas.filter((a) => !piso || a.pisoNombre === piso);
  // Sin aulas marcadas se usa todo el pabellón (o todo el piso elegido)
  const elegidas = marcadas.length ? marcadas.flatMap((id) => aulas.filter((a) => a.id === id)) : visibles;
  const pabellon = pabellones.find((p) => p.id === pabellonId);
  const resumenDe = (lista: Pabellon['aulas']) => {
    const disponibles = lista.filter((a) => a.disponible);
    const aforo = disponibles.reduce((t, a) => t + a.aforo, 0);
    const libre = disponibles.reduce((t, a) => t + libres(a.id, a.aforo), 0);
    return { aforo, libre, usado: aforo - libre };
  };
  const capacidad = elegidas.reduce((t, a) => t + libres(a.id, a.aforo), 0);
  const n = Number(cantidad);

  let problema = '';
  if (!programa) problema = 'Elige un programa.';
  else if (areaInconsistente) problema = programa?.area === 'BIOMEDICAS'
    ? 'El grupo de Biomédicas está repartido entre áreas. Quita todo el grupo de sus aulas antes de volver a ubicarlo.'
    : 'Este programa está repartido en un área incorrecta. Quítalo de sus aulas antes de volver a ubicarlo.';
  else if (!faltan) problema = 'Este programa ya tiene a todos ubicados. Para moverlos, primero quítalo de sus aulas.';
  else if (!Number.isInteger(n) || n <= 0) problema = 'Escribe cuántos quieres ubicar.';
  else if (n > faltan) problema = `Solo faltan ubicar ${fmt(faltan)}.`;
  else if (!pabellon) problema = 'Toca un pabellón.';
  else if (areaPermitida && pabellon.area !== areaPermitida) problema = `Este programa solo puede ubicarse en pabellones de ${AREA_LABEL[areaPermitida]}.`;
  else if (n > capacidad) problema = `Ahí solo hay ${fmt(capacidad)} puestos libres. Escribe menos o elige más espacio.`;

  function asignar() {
    const items = new Map(itemsDe(datos).map((i) => [`${i.codigo}|${i.aulaId}`, i]));
    let restan = n;
    const detalle: string[] = [];
    for (const aula of elegidas) {
      const poner = Math.min(restan, libres(aula.id, aula.aforo));
      if (!poner) continue;
      restan -= poner;
      detalle.push(`Aula ${aula.codigo} (${aula.pisoNombre}): ${fmt(poner)}`);
      const clave = `${codigo}|${aula.id}`;
      items.set(clave, { codigo, aulaId: aula.id, postulantes: (items.get(clave)?.postulantes ?? 0) + poner });
    }
    avisar({
      tipo: 'pregunta', titulo: `¿Ubicar ${fmt(n)} de ${programa?.nombre}?`, mensaje: `${detalle.join('\n')}\n\nEn ${pabellon?.nombre} quedarán ${fmt(resumenDe(pabellon?.aulas ?? []).libre - n)} puestos libres.`, boton: 'Sí, guardar',
      alAceptar: () => { onGuardar([...items.values()]); setMarcadas([]); setCantidad(''); },
    });
  }

  return (
    <div className="grid gap-4 lg:h-[calc(100vh-16rem)] lg:min-h-[30rem] lg:grid-cols-[20rem_1fr]">
      {/* Izquierda: datos y botón de guardar, siempre a la vista */}
      <div className="flex min-h-0 flex-col rounded-2xl border-2 border-unsa-guinda">
        <div className="min-h-0 flex-1 space-y-3 overflow-auto p-4">
      <label className="block font-bold">1. Programa
        <select className={campo} value={codigo} onChange={(e) => { setCodigo(e.target.value); setCantidad(''); }}>
          <option value="">Elegir programa</option>
          {datos.programas.filter((p) => p.postulantes > 0).map((p) => <option key={p.codigo} value={p.codigo}>{p.nombre}</option>)}
        </select>
      </label>
      {programa && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3">
          <p>{fmt(ubicados)} de {fmt(programa.postulantes)} ubicados. <strong>Faltan {fmt(faltan)}.</strong></p>
          {ubicados > 0 && (
            <button type="button" disabled={disabled} className="font-bold text-rose-700 underline disabled:opacity-40"
              onClick={() => avisar({ tipo: 'pregunta', titulo: '¿Quitar de sus aulas?', mensaje: `${programa.nombre}: ${fmt(ubicados)} postulantes quedarán sin aula.`, boton: 'Sí, quitar', alAceptar: () => onGuardar(itemsDe(datos).map((i) => i.codigo === codigo ? { ...i, postulantes: 0 } : i)) })}>
              Quitar de sus aulas
            </button>
          )}
          {areasAsignadas.size > 0 && (
            <button type="button" disabled={disabled} className="font-bold text-rose-700 underline disabled:opacity-40"
              onClick={() => avisar({
                tipo: 'pregunta',
                titulo: `¿Quitar todos los programas de ${AREA_LABEL[programa.area]}?`,
                mensaje: `Todos los postulantes de programas de ${AREA_LABEL[programa.area]} quedarán sin aula para poder elegir otra área.`,
                boton: 'Sí, quitar el grupo',
                alAceptar: () => onGuardar(itemsDe(datos).map((i) =>
                  codigosGrupo.has(i.codigo) ? { ...i, postulantes: 0 } : i)),
              })}>
              Quitar el grupo de sus aulas
            </button>
          )}
        </div>
      )}
      <label className="block font-bold">2. ¿Cuántos postulantes?
        <input type="number" min={1} className={campo} value={cantidad} onChange={(e) => setCantidad(e.target.value)} placeholder="Ejemplo: 500" />
      </label>
      {programa && faltan > 0 && (
        <button type="button" className={secundario} onClick={() => setCantidad(String(faltan))}>Poner todos los que faltan ({fmt(faltan)})</button>
      )}
        </div>
        <div className="space-y-2 border-t border-slate-200 p-4">
          <p role="status" className="font-bold">{problema || `${pabellon?.nombre}: quedarán ${fmt(resumenDe(pabellon?.aulas ?? []).libre - n)} puestos libres.`}</p>
          <button type="button" className={`${primario} w-full`} disabled={disabled || Boolean(problema)} onClick={asignar}>Revisar y guardar</button>
        </div>
      </div>
      {/* Derecha: pabellones y aulas, con su propio desplazamiento */}
      <div className="min-h-0 space-y-3 overflow-auto pr-1">
        <p className="text-sm font-bold">3. Toca un pabellón</p>
        <p className="rounded-xl bg-blue-50 p-3 text-blue-900">
          {programa
            ? areaInconsistente
              ? `Los programas de ${AREA_LABEL[programa.area]} aparecen repartidos entre áreas. Quita todo el grupo para volver a asignarlo.`
              : areaPermitida
                ? `Todos los programas de ${AREA_LABEL[programa.area]} deben quedar en ${AREA_LABEL[areaPermitida]}. Para cambiar el área, quita primero todo el grupo de sus aulas.`
                : `Elige Ingenierías o Sociales para todos los programas de ${AREA_LABEL[programa.area]}; deben permanecer juntos en esa área.`
            : 'Los programas de cada área de estudio deben compartir la misma área de pabellones.'}
        </p>
        {pabellon && (
        <div className="space-y-3 rounded-2xl bg-slate-50 p-3">
          <p className="font-bold">Opcional: elige piso o aulas</p>
          <p className="text-sm">Si no tocas ningún aula, se llenan en orden las del pabellón o del piso elegido.</p>
          <select aria-label="Piso" className={campo} value={piso} onChange={(e) => { setPiso(e.target.value); setMarcadas([]); }}>
            <option value="">Todos los pisos</option>
            {pisos.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
          {pisos.filter((x) => !piso || x === piso).map((x) => (
            <div key={x}>
              <p className="mb-1 font-bold">{x}: {fmt(resumenDe(aulas.filter((a) => a.pisoNombre === x)).libre)} libres</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-6 2xl:grid-cols-8">
                {aulas.filter((a) => a.pisoNombre === x).map((a) => {
                  const si = marcadas.includes(a.id);
                  const libre = libres(a.id, a.aforo);
                  return (
                    <button key={a.id} type="button" aria-pressed={si} disabled={!libre}
                      onClick={() => setMarcadas((m) => si ? m.filter((i) => i !== a.id) : [...m, a.id])}
                      className={`relative overflow-hidden rounded-xl border-2 bg-white p-3 text-center disabled:opacity-50 ${si ? 'border-unsa-guinda' : 'border-slate-200'}`}>
                      <span aria-hidden className="absolute inset-x-0 bottom-0 bg-slate-300" style={{ height: `${100 - (libre / (a.aforo || 1)) * 100}%` }} />
                      <span className="relative block font-bold">{si ? '✓ ' : ''}Aula {a.codigo}</span>
                      <span className="relative block text-sm">{libre ? `${fmt(libre)} libres` : 'Llena'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {pabellones.map((p) => {
          const r = resumenDe(p.aulas);
          const activo = p.id === pabellonId;
          const permitido = (!areaPermitida || p.area === areaPermitida) && p.aulas.some((a) => a.disponible);
          const nuevos = activo && n > 0 && n <= r.libre ? n : 0;
          const dentro = new Map<string, number>();
          datos.distribucion.filter((d) => d.pabellonId === p.id && d.cantidad > 0)
            .forEach((d) => dentro.set(d.programa, (dentro.get(d.programa) ?? 0) + d.cantidad));
          return (
            <button key={p.id} type="button" aria-pressed={activo} disabled={!permitido}
              onClick={() => { setPabellonId(p.id); setPiso(''); setMarcadas([]); }}
              className={`rounded-2xl border-2 p-4 text-left disabled:cursor-not-allowed disabled:opacity-40 ${activo ? 'border-unsa-guinda bg-rose-50' : 'border-slate-200 bg-white'}`}>
              <span className="block text-sm font-bold">{p.nombre}</span>
              <span className="block text-lg font-extrabold text-emerald-700">{fmt(r.libre)} libres</span>
              <span className="my-2 flex h-2 overflow-hidden rounded-full bg-emerald-200">
                <span className="bg-slate-600" style={{ width: `${(r.usado / (r.aforo || 1)) * 100}%` }} />
                <span className="bg-unsa-guinda" style={{ width: `${(nuevos / (r.aforo || 1)) * 100}%` }} />
              </span>
              <span className="block text-sm">{fmt(r.usado)} ocupados de {fmt(r.aforo)}</span>
              {nuevos > 0 && <span className="block font-bold text-unsa-guinda">Si pones {fmt(nuevos)}, quedarán {fmt(r.libre - nuevos)} libres</span>}
              {[...dentro].map(([nombre, total]) => <span key={nombre} className="block text-sm text-slate-600">• {nombre}: {fmt(total)}</span>)}
            </button>
          );
        })}
      </div>
      </div>
    </div>
  );
}

export default function Postulantes() {
  const { proceso, resumen, puede, refrescarDatos } = useAforo();
  const procesoId = proceso?.id;
  const puedeEditar = puede('SELECCION', 'editar');

  const [datos, setDatos] = useState<DemandaProgramasT | null>(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [recargar, setRecargar] = useState(0);
  const [preview, setPreview] = useState<Conteo[] | null>(null);
  const [errorArchivo, setErrorArchivo] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [paso, setPaso] = useState<1 | 2 | 3 | null>(null);
  const [pestana, setPestana] = useState<'resumen' | 'asignar' | 'lista' | 'catalogo'>('resumen');
  const [catalogo, setCatalogo] = useState<ProgramaEstudioT[]>([]);
  const [editandoCatalogo, setEditandoCatalogo] = useState<ProgramaEstudioT | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [anterior, setAnterior] = useState<Item[] | null>(null);

  useEffect(() => {
    api<ProgramaEstudioT[]>('/procesos/programas-estudio')
      .then(setCatalogo)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'No se pudo cargar el catálogo.'));
  }, []);

  useEffect(() => {
    if (!procesoId) {
      setCargando(false);
      return;
    }
    let vigente = true;
    setCargando(true);
    setError('');
    setDatos(null);
    setPreview(null);
    setPaso(null);
    setAnterior(null);
    api<DemandaProgramasT>(`/procesos/${procesoId}/postulantes-programas`)
      .then((r) => { if (vigente) setDatos(r); })
      .catch((err: unknown) => {
        if (vigente && !(err instanceof ApiError && err.status === 401)) {
          setError(err instanceof Error ? err.message : 'Error inesperado');
        }
      })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [procesoId, recargar]);

  // Todas las operaciones que guardan pasan por aquí
  async function guardar(ruta: string, cuerpo: unknown, mensaje: string, siguiente: 2 | 3) {
    setGuardando(true);
    try {
      const respuesta = await api<DemandaProgramasT>(`/procesos/${procesoId}/postulantes-programas${ruta}`, {
        method: 'PUT',
        body: JSON.stringify(cuerpo),
      });
      setAnterior(ruta && datos ? itemsDe(datos) : null);
      setDatos(respuesta);
      setPreview(null);
      setPaso(siguiente);
      setAviso({ tipo: 'exito', titulo: mensaje, mensaje: `Ahora ${fmt(respuesta.asignados)} de ${fmt(respuesta.totalPostulantes)} postulantes tienen aula.` });
      try {
        await refrescarDatos();
      } catch {
        setAviso({ tipo: 'exito', titulo: 'Se guardó correctamente', mensaje: 'Actualiza la página para ver el resumen al día.' });
      }
    } catch (err) {
      setAviso({ tipo: 'error', titulo: 'No se pudo guardar', mensaje: err instanceof Error ? err.message : 'Revisa tu internet e inténtalo otra vez.' });
    } finally {
      setGuardando(false);
    }
  }

  function repartir() {
    if (!datos) return;
    const hacer = () => void guardar('/distribuir', {
      programas: datos.programas.map((p) => ({ codigo: p.codigo, pabellonIds: p.destinosPabellonIds })),
    }, 'Reparto terminado', 3);
    if (!datos.asignados) return hacer();
    setAviso({ tipo: 'pregunta', titulo: '¿Repartir otra vez?', mensaje: 'El sistema volverá a ubicar a todos.\nSe perderá lo que acomodaste a mano.', boton: 'Sí, repartir otra vez', alAceptar: hacer });
  }

  function deshacer() {
    if (!datos || !anterior) return;
    const items = new Map([
      ...itemsDe(datos).map((i) => ({ ...i, postulantes: 0 })),
      ...anterior,
    ].map((i) => [`${i.codigo}|${i.aulaId}`, i]));
    void guardar('/distribucion', { items: [...items.values()] }, 'Último cambio deshecho', 3);
  }

  function borrar() {
    if (!datos) return;
    setAviso({
      tipo: 'pregunta', titulo: '¿Borrar todo el reparto?', boton: 'Sí, borrar',
      mensaje: `${fmt(datos.asignados)} postulantes quedarán sin aula.\nLa lista de postulantes no se borra.`,
      alAceptar: () => void guardar('/distribucion', { items: itemsDe(datos).map((i) => ({ ...i, postulantes: 0 })) }, 'Reparto borrado', 3),
    });
  }

  function descargarPlantilla() {
    if (!datos) return;
    const hoja = XLSX.utils.aoa_to_sheet([
      ['Área', 'Programa de estudios', 'Total de postulantes'],
      ...datos.programas.map((p) => [AREA_LABEL[p.area], p.nombre, '']),
    ]);
    hoja['!cols'] = [{ wch: 18 }, { wch: 38 }, { wch: 22 }];
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Postulantes');
    XLSX.writeFile(libro, `postulantes_${procesoId}.xlsx`);
  }

  function descargarResultado() {
    if (!datos) return;
    const hoja = XLSX.utils.json_to_sheet(datos.distribucion.map((d) => ({
      Programa: d.programa, Pabellón: d.pabellon, Piso: d.piso, Aula: d.aula, Postulantes: d.cantidad,
    })));
    hoja['!cols'] = [{ wch: 38 }, { wch: 24 }, { wch: 14 }, { wch: 10 }, { wch: 14 }];
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Aulas');
    XLSX.writeFile(libro, `reparto_aulas_${procesoId}.xlsx`);
  }

  async function guardarPrograma() {
    if (!editandoCatalogo) return;
    setGuardando(true);
    try {
      const actualizado = await api<ProgramaEstudioT>(`/procesos/programas-estudio/${encodeURIComponent(editandoCatalogo.codigo)}`, {
        method: 'PATCH',
        body: JSON.stringify({ nombre: editandoCatalogo.nombre, area: editandoCatalogo.area }),
      });
      setCatalogo((items) => items.map((item) => item.codigo === actualizado.codigo ? actualizado : item));
      setEditandoCatalogo(null);
      setRecargar((v) => v + 1);
      setAviso({ tipo: 'exito', titulo: 'Programa actualizado', mensaje: `${actualizado.nombre} ahora corresponde a ${AREA_LABEL[actualizado.area]}.` });
    } catch (err) {
      setAviso({ tipo: 'error', titulo: 'No se pudo actualizar', mensaje: err instanceof Error ? err.message : 'Revisa tu internet e inténtalo otra vez.' });
    } finally {
      setGuardando(false);
    }
  }

  async function leerArchivo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !datos) return;
    setPreview(null);
    setErrorArchivo('');
    try {
      const libro = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const filas = XLSX.utils.sheet_to_json<Record<string, unknown>>(libro.Sheets[libro.SheetNames[0]], { defval: '', raw: false });
      if (!filas.length) throw new Error('El archivo está vacío.');
      const titulos = Object.keys(filas[0]);
      const columna = (...nombres: string[]) => titulos.find((t) => nombres.includes(normalizar(t)));
      const colArea = columna('area');
      const colPrograma = columna('programa de estudios', 'programa', 'carrera');
      const colCantidad = columna('total de postulantes', 'postulantes', 'cantidad', 'total');
      if (!colArea || !colPrograma || !colCantidad) throw new Error('Faltan columnas. Usa el Excel que descargas en esta pantalla.');

      const porNombre = new Map(datos.programas.map((p) => [normalizar(p.nombre), p]));
      const leidas = new Map<string, number>();
      filas.forEach((fila, i) => {
        const texto = String(fila[colCantidad] ?? '').trim();
        const nombre = String(fila[colPrograma] ?? '').trim();
        const area = String(fila[colArea] ?? '').trim();
        if (!nombre && !area && !texto) return;
        const programa = porNombre.get(normalizar(nombre));
        if (!programa) throw new Error(`Fila ${i + 2}: no conocemos el programa "${nombre}".`);
        if (normalizar(area) !== normalizar(AREA_LABEL[programa.area])) throw new Error(`Fila ${i + 2}: el área de ${programa.nombre} está mal.`);
        if (leidas.has(programa.codigo)) throw new Error(`${programa.nombre} está repetido.`);
        const n = texto ? Number(texto.replace(/,/g, '')) : 0;
        if (!Number.isInteger(n) || n < 0 || n > 200000) throw new Error(`Fila ${i + 2}: revisa la cantidad de ${programa.nombre}.`);
        leidas.set(programa.codigo, n);
      });
      const faltan = datos.programas.filter((p) => !leidas.has(p.codigo));
      if (faltan.length) throw new Error(`Faltan programas, por ejemplo ${faltan[0].nombre}. Usa el Excel completo.`);
      if ([...leidas.values()].reduce((a, b) => a + b, 0) > 200000) throw new Error('El total no puede pasar de 200,000.');
      setPreview(datos.programas.map((p) => ({ codigo: p.codigo, postulantes: leidas.get(p.codigo) ?? 0 })));
    } catch (err) {
      setErrorArchivo(err instanceof Error ? err.message : 'No se pudo leer el archivo.');
    }
  }

  if (!proceso) return <p className={tarjeta}>No hay un proceso activo.</p>;
  if (cargando) return <p className={tarjeta}>Cargando, espera un momento…</p>;
  if (error || !datos) {
    return (
      <div role="alert" className={tarjeta}>
        <p className="text-sm">No se pudo cargar la información. {error}</p>
        <button type="button" className={primario} onClick={() => setRecargar((v) => v + 1)}>Volver a intentar</button>
      </div>
    );
  }

  const actual = !datos.desglosado ? 1 : paso ?? (datos.asignados > 0 ? 3 : 2);
  const bloqueado = !puedeEditar || guardando;
  const listos = [datos.desglosado, datos.asignados > 0, false];
  const filas = datos.distribucion.filter((d) =>
    normalizar(`${d.programa} ${d.pabellon} ${d.aula} ${d.piso}`).includes(normalizar(busqueda)));

  return (
    <section className="tab-content w-full space-y-3 text-xs">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <h2 className="text-lg font-bold text-slate-900">Ubicar postulantes en aulas</h2>

      <nav aria-label="Pasos" className="grid gap-2 sm:grid-cols-3">
        {['Subir la lista', 'Repartir en aulas', 'Ver el resultado'].map((titulo, i) => {
          const n = (i + 1) as 1 | 2 | 3;
          return (
            <button key={n} type="button" disabled={n > 1 && !datos.desglosado} onClick={() => setPaso(n)}
              aria-current={actual === n ? 'step' : undefined}
              className={`flex items-center gap-2 rounded-xl border-2 px-4 py-2 text-left text-xs font-bold disabled:opacity-40 ${actual === n ? 'border-unsa-guinda bg-rose-50' : 'border-slate-200 bg-white'}`}>
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white ${actual === n ? 'bg-unsa-guinda' : listos[i] ? 'bg-emerald-600' : 'bg-slate-400'}`}>
                {listos[i] && actual !== n ? <Check className="h-5 w-5" /> : n}
              </span>
              {titulo}
            </button>
          );
        })}
      </nav>
      </div>

      <p className="rounded-xl bg-blue-50 px-4 py-2 text-xs text-blue-900">
        <strong>¿Qué hago ahora? </strong>
        {actual === 1 ? (preview ? 'Revisa los números. Si están bien, toca "Sí, guardar".' : 'Descarga el Excel, llénalo y vuelve a subirlo aquí.')
          : actual === 2 ? 'Toca "Repartir en las aulas", o elige las aulas tú mismo. Cada programa se asigna a una sola área; Biomédicas se ubica en una sola de las áreas disponibles.'
          : 'Revisa cuántos faltan. Puedes cambiar aulas o descargar la lista.'}
      </p>

      {!puedeEditar && <p className="rounded-xl bg-slate-100 p-4">Puedes ver la información, pero no tienes permiso para cambiarla.</p>}

      {actual === 1 && !preview && (
        <div className={tarjeta}>
          <p className="text-sm"><strong>A.</strong> Descarga el Excel y escribe cuántos postulantes tiene cada programa.</p>
          <button type="button" className={secundario} onClick={descargarPlantilla}><Download className="h-5 w-5" /> Descargar Excel</button>
          <p className="text-sm"><strong>B.</strong> Guarda el archivo y súbelo aquí.</p>
          <label className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-400 p-8 text-center focus-within:border-unsa-guinda ${bloqueado ? 'pointer-events-none opacity-50' : ''}`}>
            <Upload className="h-8 w-8 text-unsa-guinda" />
            <span className="text-sm font-bold">Toca aquí para subir tu Excel</span>
            <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" disabled={bloqueado} onChange={(e) => void leerArchivo(e)} />
          </label>
          {errorArchivo && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-xs text-rose-800">{errorArchivo}</p>}
        </div>
      )}

      {actual === 1 && preview && (
        <div className={tarjeta}>
          <h3 className="text-sm font-bold">¿Está correcto? Total: {fmt(preview.reduce((t, p) => t + p.postulantes, 0))} postulantes</h3>
          <ul className="max-h-80 divide-y divide-slate-100 overflow-auto rounded-xl border border-slate-200">
            {preview.map((item) => (
              <li key={item.codigo} className="flex justify-between gap-3 px-4 py-3">
                <span>{datos.programas.find((p) => p.codigo === item.codigo)?.nombre}</span>
                <strong>{fmt(item.postulantes)}</strong>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={primario} disabled={bloqueado} onClick={() => void guardar('', { programas: preview }, 'Lista guardada', 2)}>
              {guardando ? 'Guardando…' : 'Sí, guardar'}
            </button>
            <button type="button" className={secundario} disabled={guardando} onClick={() => setPreview(null)}>No, subir otro archivo</button>
          </div>
        </div>
      )}

      {actual === 2 && (
        <div className={`${tarjeta} text-center`}>
          <h3 className="text-sm font-bold">Hay {fmt(datos.totalPostulantes)} postulantes para repartir</h3>
          <p className="text-xs text-slate-600">Toca el botón y el sistema les buscará aula.</p>
          <button type="button" className={primario} disabled={bloqueado} onClick={repartir}>
            {guardando ? 'Repartiendo, espera…' : 'Repartir en las aulas'}
          </button>
          <button type="button" className="mx-auto block font-bold underline" onClick={() => { setPestana('asignar'); setPaso(3); }}>Prefiero elegir las aulas yo</button>
        </div>
      )}

      {actual === 3 && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div role="group" aria-label="Secciones del resultado" className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 sm:grid-cols-4">
            {([['resumen', 'Resumen'], ['asignar', 'Pabellones'], ['lista', 'Lista'], ['catalogo', 'Programas']] as const).map(([id, texto]) => (
              <button key={id} type="button" aria-pressed={pestana === id} onClick={() => setPestana(id)}
                className={`rounded-xl px-2 py-3 font-bold ${pestana === id ? 'bg-unsa-guinda text-white' : 'text-slate-700'}`}>{texto}</button>
            ))}
          </div>
          {anterior && <button type="button" className={secundario} disabled={bloqueado} onClick={deshacer}>Deshacer último cambio</button>}
          <div className={pestana === 'catalogo' ? 'space-y-3' : 'hidden'}>
            <div className="rounded-xl bg-slate-50 p-4">
              <h3 className="text-sm font-bold">Programas de estudio y área de examen</h3>
              <p className="mt-1 text-slate-600">Revisa el área de cada carrera y corrige las que no correspondan.</p>
            </div>
            <div className="overflow-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[700px] text-left">
                <thead className="bg-slate-100 text-slate-700">
                  <tr><th className="px-4 py-3">Programa de estudios</th><th className="px-4 py-3">Área</th><th className="px-4 py-3 text-right">Acción</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {catalogo.map((item) => (
                    <tr key={item.codigo}>
                      {editandoCatalogo?.codigo === item.codigo ? (
                        <>
                          <td className="px-4 py-3"><input className={campo} value={editandoCatalogo.nombre} onChange={(e) => setEditandoCatalogo({ ...editandoCatalogo, nombre: e.target.value })} /></td>
                          <td className="px-4 py-3">
                            <select className={campo} value={editandoCatalogo.area} onChange={(e) => setEditandoCatalogo({ ...editandoCatalogo, area: e.target.value as Area })}>
                              <option value="INGENIERIAS">Ingenierías</option>
                              <option value="SOCIALES">Sociales</option>
                              <option value="BIOMEDICAS">Biomédicas</option>
                            </select>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button type="button" className={secundario} onClick={() => setEditandoCatalogo(null)}>Cancelar</button>
                            <button type="button" className={`${primario} ml-2`} disabled={guardando || editandoCatalogo.nombre.trim().length < 2} onClick={() => void guardarPrograma()}>{guardando ? 'Guardando…' : 'Guardar'}</button>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-3 font-bold text-slate-900">{item.nombre}</td>
                          <td className="px-4 py-3"><span className="rounded-full bg-rose-50 px-3 py-1 font-bold text-unsa-guinda">{AREA_LABEL[item.area]}</span></td>
                          <td className="px-4 py-3 text-right"><button type="button" className={secundario} disabled={!puedeEditar} onClick={() => setEditandoCatalogo(item)}>Editar</button></td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className={pestana === 'resumen' ? 'grid items-start gap-4 lg:grid-cols-2' : 'hidden'}>
          <div className="space-y-4">
          <div role="status" className={`rounded-xl p-5 ${datos.pendientes || !datos.asignados ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-900'}`}>
            <h3 className="text-sm font-bold">
              {!datos.asignados ? 'Todavía no se repartió a nadie' : datos.pendientes ? `Faltan ubicar ${fmt(datos.pendientes)} postulantes` : '¡Listo! Todos tienen aula'}
            </h3>
            <p>{fmt(datos.asignados)} de {fmt(datos.totalPostulantes)} postulantes tienen aula.</p>
            {datos.deficitCapacidad > 0 && <p>No alcanzan las aulas: faltan {fmt(datos.deficitCapacidad)} puestos. Habilita más aulas en Infraestructura.</p>}
          </div>
          <progress aria-label="Avance del reparto" className="h-4 w-full accent-emerald-600" value={datos.asignados} max={datos.totalPostulantes || 1} />
          <div className="flex flex-wrap gap-3">
            <button type="button" className={secundario} disabled={bloqueado || !datos.asignados} onClick={borrar}>Borrar todo el reparto</button>
          </div>
          </div>
          <details open className="max-h-[60vh] overflow-auto rounded-xl border-2 border-slate-200 p-4">
            <summary className="cursor-pointer text-sm font-bold">Ver cómo va cada programa</summary>
            <ul className="mt-3 divide-y divide-slate-100">
              {datos.programas.filter((p) => p.postulantes > 0).map((p) => {
                const puestos = datos.distribucion.filter((d) => d.programaCodigo === p.codigo).reduce((t, d) => t + d.cantidad, 0);
                const resta = Math.max(0, p.postulantes - puestos);
                return (
                  <li key={p.codigo} className="flex flex-wrap justify-between gap-2 py-2">
                    <span><strong className="block">{p.nombre}</strong>{AREA_LABEL[p.area]}: {fmt(puestos)} de {fmt(p.postulantes)}</span>
                    <span className={`font-bold ${resta ? 'text-amber-800' : 'text-emerald-700'}`}>{resta ? `Faltan ${fmt(resta)}` : '✓ Completo'}</span>
                  </li>
                );
              })}
            </ul>
          </details>
          </div>
          <div className={pestana === 'asignar' ? '' : 'hidden'}>
          <AsignarAulas datos={datos} disabled={bloqueado}
            pabellones={resumen?.pabellones ?? []}
            avisar={setAviso}
            onGuardar={(items) => void guardar('/distribucion', { items }, 'Aulas guardadas', 3)} />
          </div>
          <div className={pestana === 'lista' ? 'space-y-4' : 'hidden'}>
          <button type="button" className={secundario} disabled={!datos.asignados} onClick={descargarResultado}><Download className="h-5 w-5" /> Descargar lista de aulas</button>
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar"
            placeholder="Buscar un programa, pabellón o aula" className="w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-xs" />
          <ul className="grid max-h-[55vh] content-start gap-2 overflow-auto lg:grid-cols-2 2xl:grid-cols-3">
            {filas.map((d) => (
              <li key={`${d.programaCodigo}|${d.aulaId}`} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                <span>
                  <span className="block font-bold">{d.programa}</span>
                  <span className="block text-slate-600">{d.pabellon}, {d.piso}, aula {d.aula}</span>
                </span>
                <span className="text-right"><strong className="block text-sm">{fmt(d.cantidad)}</strong>postulantes</span>
              </li>
            ))}
            {!filas.length && <li className="p-6 text-center text-slate-500">{busqueda ? 'No encontramos nada. Prueba con otra palabra.' : 'Aún no hay aulas asignadas.'}</li>}
          </ul>
          </div>
        </div>
      )}
      <VentanaAviso aviso={aviso} cerrar={() => setAviso(null)} />
    </section>
  );
}