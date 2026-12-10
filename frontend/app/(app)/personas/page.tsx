'use client';

import PersonasManager from '@/components/PersonasManager';
import { useAforo } from '@/context/AforoContext';
import Link from 'next/link';

export default function Personas() {
  const { resumen, proceso, puede, d } = useAforo();
  const r = resumen!;
  const p = proceso!;

  return (
    <section className="tab-content space-y-4">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <span className="text-[10px] font-bold text-unsa-guinda uppercase tracking-widest">
          Paso 5 • Registro de Recursos Humanos
        </span>
        <h2 className="text-lg font-bold text-slate-900">
          Registro del personal requerido
        </h2>
        <p className="text-xs text-slate-500">
          El banco de candidatos y el sorteo se guardan por separado para cada proceso.
        </p>
      </div>

      {d.faltantes > 0 ? (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6">
          <h3 className="text-sm font-bold text-amber-950">Completa primero la selección de aulas</h3>
          <p className="text-xs text-amber-900 mt-1">Faltan {d.faltantes.toLocaleString('es-PE')} cupos para cubrir a todos los postulantes. El registro de candidatos se habilitará al completar la meta.</p>
          <Link href="/seleccion" className="inline-flex mt-4 px-4 py-2 rounded-lg bg-unsa-guinda text-white text-xs font-semibold">Ir a Selección de Aulas</Link>
        </div>
      ) : (
        <PersonasManager
          procesoId={p.id}
          puedeCrear={puede('PERSONAS', 'crear')}
          puedeEditar={puede('PERSONAS', 'editar')}
          puedeBorrar={puede('PERSONAS', 'borrar')}
          requeridos={{
            CONTROLADOR: r.totalControladores,
            TECNICO: r.totalTecnicos,
            GUARDERO: r.totalGuarderos,
            GARRET: p.garret,
            ARCOS: p.arcos,
            ORIENTADOR_EXTERNO: p.orientadoresExternos,
            ORIENTADOR_INTERNO: p.orientadoresInternos,
            DETECTOR_FACIAL: p.detectorFacial,
            IMAGEN_TV: p.imagenTv,
          }}
        />
      )}
    </section>
  );
}
