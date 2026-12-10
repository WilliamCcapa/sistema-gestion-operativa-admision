'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Trophy } from 'lucide-react';

export type PersonaSorteo = { id: number; nombre: string };
export type ModoSorteo = 'uno' | 'todos';

type Props = {
  /** Todos los candidatos que participan (se muestran todos con su nombre). */
  participantes: PersonaSorteo[];
  /** Ganadores ya decididos, en el orden en que se revelarán. */
  ganadores: PersonaSorteo[];
  modo: ModoSorteo;
  /** Se llama una vez cuando termina toda la animación. */
  onTerminar: () => void;
};

type Fase = 'girando' | 'pausa' | 'fin';

export default function TableroSorteo({ participantes, ganadores, modo, onTerminar }: Props) {
  const terminarRef = useRef(onTerminar);
  terminarRef.current = onTerminar;
  const gridRef = useRef<HTMLDivElement>(null);
  const chipRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Orden alfabético: cada persona encuentra fácil su nombre.
  const lista = useMemo(
    () => [...participantes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [participantes],
  );
  const k = ganadores.length;

  const [activos, setActivos] = useState<number[]>([]); // chips con la luz encendida
  const [ganados, setGanados] = useState<number[]>([]); // índices ya revelados, en orden de salida
  const [fase, setFase] = useState<Fase>('girando');
  const [actual, setActual] = useState(1);

  useEffect(() => {
    let vivo = true;
    const veloz = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.4 : 1;
    const dormir = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms * veloz));
    const idxDe = new Map(lista.map((p, i) => [p.id, i]));
    const metas = ganadores.map((g) => idxDe.get(g.id)).filter((i): i is number => i !== undefined);

    // La luz arranca rápida y va frenando.
    const retraso = (i: number, n: number) => 45 + 100 * Math.pow(i / (n - 1), 2.2);
    const seguir = (i: number) => {
      const cont = gridRef.current, el = chipRefs.current[i];
      if (!cont || !el) return;
      cont.scrollTo({ top: Math.max(0, el.offsetTop - cont.clientHeight / 2 + el.offsetHeight / 2), behavior: 'smooth' });
    };

    (async () => {
      await dormir(200);
      if (modo === 'uno') {
        const yaSalieron: number[] = [];
        for (let w = 0; w < metas.length && vivo; w++) {
          setActual(w + 1);
          setFase('girando');
          const meta = metas[w];
          const pool = lista.map((_, i) => i).filter((i) => !yaSalieron.includes(i));
          const pasos = 28;
          let prev = -1;
          for (let s = 0; s < pasos && vivo; s++) {
            let i = meta;
            if (s < pasos - 1) {
              do { i = pool[Math.floor(Math.random() * pool.length)]; }
              while (pool.length > 1 && (i === prev || (s === pasos - 2 && i === meta)));
            }
            prev = i;
            setActivos([i]);
            if (s >= pasos - 9) seguir(i);
            await dormir(retraso(s, pasos));
          }
          if (!vivo) return;
          yaSalieron.push(meta);
          setGanados([...yaSalieron]);
          setActivos([]);
          setFase('pausa');
          await dormir(1500);
        }
      } else {
        const pasos = 32;
        const todos = lista.map((_, i) => i);
        for (let s = 0; s < pasos && vivo; s++) {
          let sel = metas;
          if (s < pasos - 1) {
            const copia = [...todos];
            const n = Math.min(k, copia.length);
            for (let j = 0; j < n; j++) {
              const r = j + Math.floor(Math.random() * (copia.length - j));
              [copia[j], copia[r]] = [copia[r], copia[j]];
            }
            sel = copia.slice(0, n);
          }
          setActivos(sel);
          if (s >= pasos - 8 && sel.length) seguir(sel[0]);
          await dormir(retraso(s, pasos));
        }
        if (!vivo) return;
        setGanados(metas);
        setActivos([]);
        await dormir(500);
      }
      if (!vivo) return;
      setFase('fin');
      if (metas.length) seguir(metas[0]);
      await dormir(700);
      if (vivo) terminarRef.current();
    })();

    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ordenDe = useMemo(() => {
    const m = new Map<number, number>();
    ganados.forEach((idx, o) => m.set(idx, o + 1));
    return m;
  }, [ganados]);
  const encendidos = useMemo(() => new Set(activos), [activos]);

  const titulo =
    fase === 'fin' ? 'Sorteo finalizado' :
    fase === 'pausa' ? '¡Seleccionado!' :
    modo === 'uno' ? `Eligiendo al seleccionado ${actual} de ${k}` : `Eligiendo a los ${k} seleccionados`;

  // Texto grande: el nombre bajo la luz mientras gira, y el ganador al frenar.
  let grande = '';
  if (modo === 'uno') {
    if (fase === 'girando') grande = activos.length ? lista[activos[0]].nombre : 'Preparando el tablero…';
    else grande = ganados.length ? lista[ganados[ganados.length - 1]].nombre : '';
  } else {
    grande = fase === 'fin' ? `${k} personas sorteadas` : `Buscando a ${k} personas entre ${lista.length}…`;
  }
  const brilla = fase !== 'girando';

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_17rem]">
      <style>{`
        @keyframes tablero-pop { 0% { transform: scale(.7); opacity: 0 } 60% { transform: scale(1.05); opacity: 1 } 100% { transform: scale(1) } }
        @media (prefers-reduced-motion: reduce) { .tablero-pop { animation: none !important } }
      `}</style>

      <div className="min-w-0">
        <div className={`rounded-2xl border-2 px-4 py-3 text-center transition-colors ${brilla ? 'border-emerald-300 bg-emerald-50' : 'border-unsa-guinda/30 bg-gradient-to-br from-rose-50 via-white to-amber-50'}`}>
          <p className="text-xs font-bold text-unsa-guinda">{titulo}</p>
          <p aria-live="polite" key={brilla ? `g-${ganados.length}-${fase}` : 'x'}
            className={`mt-1 min-h-[2.25rem] break-words text-xl font-extrabold sm:text-3xl ${brilla ? 'tablero-pop text-emerald-900' : 'text-slate-800'}`}
            style={brilla ? { animation: 'tablero-pop .45s ease-out' } : undefined}>
            {grande}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-slate-500">{lista.length} participantes en el sorteo</p>
        </div>

        <div ref={gridRef} className="relative mt-3 max-h-[46vh] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-2">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {lista.map((p, i) => {
              const orden = ordenDe.get(i);
              const encendido = encendidos.has(i);
              const estilo = orden
                ? 'border-emerald-400 bg-emerald-100 font-extrabold text-emerald-900 shadow-md scale-[1.03]'
                : encendido
                  ? 'z-10 scale-105 border-amber-400 bg-amber-300 font-bold text-slate-900 shadow-lg ring-2 ring-amber-400'
                  : fase === 'fin'
                    ? 'border-slate-100 bg-slate-50 text-slate-400'
                    : 'border-slate-200 bg-white text-slate-700';
              return (
                <div key={p.id} ref={(el) => { chipRefs.current[i] = el; }}
                  className={`relative flex min-h-[2.5rem] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] leading-tight transition-all duration-100 motion-reduce:transition-none ${estilo}`}>
                  {orden && <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-extrabold text-white">{orden}</span>}
                  <span className="break-words">{p.nombre}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <aside className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
        <h5 className="flex items-center gap-2 text-xs font-extrabold text-emerald-900">
          <Trophy className="h-4 w-4 text-amber-500" /> Seleccionados
          <span className="ml-auto rounded-full bg-emerald-100 px-2 py-0.5 text-[10px]">{ganados.length}/{k}</span>
        </h5>
        <ol className="mt-2 max-h-[46vh] space-y-1.5 overflow-y-auto">
          {Array.from({ length: k }, (_, s) => {
            const idx = ganados[s];
            return idx !== undefined ? (
              <li key={s} className="tablero-pop flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-800"
                style={{ animation: `tablero-pop .4s ease-out ${modo === 'todos' ? s * 50 : 0}ms both` }}>
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[10px] font-extrabold text-amber-800">{s + 1}</span>
                <span className="break-words">{lista[idx].nombre}</span>
              </li>
            ) : (
              <li key={s} className="flex items-center gap-2 rounded-lg border border-dashed border-slate-300 px-2.5 py-2 text-xs text-slate-300">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-400">{s + 1}</span>
                —
              </li>
            );
          })}
        </ol>
      </aside>
    </div>
  );
}
