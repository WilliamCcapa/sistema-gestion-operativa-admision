'use client';
import Link from 'next/link';
import { Armchair, Coffee, UserCheck, Users } from 'lucide-react';
import { useAforo } from '@/context/AforoContext';
import { fmt } from '@/lib/api';

export default function Dashboard() {
  const { resumen, proceso, d, puede } = useAforo();
  const r = resumen!;
  const postulantesPorArea = r.postulantesPorArea;
  const accesoDirecto: Record<string, boolean> = {
    '/infraestructura': puede('INFRAESTRUCTURA', 'ver'),
    '/seleccion': puede('SELECCION', 'ver'),
    '/personal': puede('PERSONAL', 'ver'),
    '/refrigerio': puede('REFRIGERIO', 'ver'),
  };
  const pasos = [
    ['Paso 1', 'Pabellones, Pisos y Aulas', 'Define Filas × Columnas y disponibilidad por aula.', '/infraestructura'],
    ['Paso 2', 'Conteo y Selección', 'Marca pabellones y resta del total de postulantes.', '/seleccion'],
    ['Paso 3', 'Cálculo de Personal', 'Controladores, Técnicos (1/5), Guarderos, Garret, TV.', '/personal'],
    ['Paso 4', 'Lista de Refrigerio', 'Técnico encargado arriba + aulas y controladores.', '/refrigerio'],
  ];
  return (
    <section className="tab-content space-y-6">
      <div className="bg-gradient-to-r from-unsa-guindaDark via-unsa-guinda to-unsa-guindaLight rounded-2xl p-6 text-white shadow-md flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5 border border-unsa-guinda">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-unsa-dorado text-slate-950 uppercase tracking-wider">Universidad Nacional de San Agustín</span>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/15 text-white">Biomédicas: No usada para examen</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Control de Aforos por Filas × Columnas y Logística</h2>
          <p className="text-rose-100/90 text-xs sm:text-sm leading-relaxed">Gestiona pabellones de <strong>Ingenierías</strong> y <strong>Sociales</strong>, calcula capacidad real por aula, realiza el conteo regresivo de postulantes y genera las listas de refrigerio por Técnico y Controlador.</p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          {puede('INFRAESTRUCTURA', 'ver') && <Link href="/infraestructura" className="px-4 py-2.5 bg-unsa-dorado hover:bg-unsa-doradoLight text-slate-950 font-bold rounded-xl shadow-md transition-all text-xs sm:text-sm">Configurar Aulas (Fil × Col)</Link>}
          {puede('REFRIGERIO', 'ver') && <Link href="/refrigerio" className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-semibold rounded-xl border border-white/20 transition-all text-xs sm:text-sm">Ver Lista Refrigerio</Link>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi titulo="Aforo Total Disponible" Icon={Armchair} tono="bg-rose-50 text-unsa-guinda" valor={fmt(r.aforoTotalDisponible)} nota="Suma de aulas habilitadas (Ing + Soc)" />
        <Kpi titulo="Postulantes vs Seleccionado" Icon={Users} tono="bg-amber-50 text-amber-700" valor={`${fmt(d.postulantes)} / ${fmt(d.aforoSeleccionado)}`} valorClase="text-unsa-guinda"
          nota={d.faltantes > 0 ? `Faltan ubicar ${fmt(d.faltantes)} postulantes` : `100% cubiertos (+${fmt(d.sobrantes)} holgura)`} notaClase={d.faltantes > 0 ? 'text-rose-600 font-bold' : 'text-emerald-600 font-semibold'} />
        <Kpi titulo="Controladores y Técnicos" Icon={UserCheck} tono="bg-blue-50 text-blue-700" valor={`${r.totalControladores} / ${r.totalTecnicos}`} nota="1 ctrl/aula • ~1 técnico cada 5 aulas" />
        <Kpi titulo="Total Personal + Refrigerios" Icon={Coffee} tono="bg-emerald-50 text-emerald-700" valor={`${d.granTotalPersonal} pers.`} valorClase="text-emerald-700" nota={`${r.totalGuarderos} guarderos • ${r.totalAsistentesAdministrativos} asistentes administrativos • ${d.totalAdministrativos} apoyo admin • ${proceso?.imagenTv ?? 0} TV`} />
      </div>

      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Postulantes por área de estudio</h3>
          <p className="text-xs text-slate-500">Total de postulantes inscritos en los programas de cada área.</p>
        </div>
        {r.demandaProgramasCargada && postulantesPorArea ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {([
              ['INGENIERIAS', 'Ingenierías', 'bg-blue-50 text-blue-800'],
              ['BIOMEDICAS', 'Biomédicas', 'bg-violet-50 text-violet-800'],
              ['SOCIALES', 'Sociales', 'bg-rose-50 text-unsa-guinda'],
            ] as const).map(([area, nombre, tono]) => (
              <div key={area} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <span className={`inline-flex rounded-lg px-2.5 py-1 text-xs font-bold ${tono}`}>{nombre}</span>
                <p className="mt-3 text-2xl font-extrabold text-slate-900">{fmt(postulantesPorArea[area])}</p>
                <p className="text-[11px] text-slate-500">postulantes</p>
              </div>
            ))}
          </div>
        ) : (
          <p role="status" className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-600">
            Carga el desglose de postulantes por programa para ver estos totales.
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between"><span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 text-xs font-bold">Área de Ingenierías</span><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">ACTIVA EXAMEN</span></div>
          <p className="text-xs text-slate-500">Campus Av. Independencia / Calle Paucarpata</p>
          <div className="pt-2 border-t border-slate-100 flex justify-between items-baseline"><span className="text-xs text-slate-500">Aforo Disponible:</span><span className="text-xl font-extrabold text-slate-900">{fmt(r.aforoDisponibleIng)} cupos</span></div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between"><span className="px-2.5 py-1 rounded-lg bg-rose-50 text-unsa-guinda text-xs font-bold">Área de Sociales</span><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">ACTIVA EXAMEN</span></div>
          <p className="text-xs text-slate-500">Campus Av. Venezuela / Virgen del Pilar</p>
          <div className="pt-2 border-t border-slate-100 flex justify-between items-baseline"><span className="text-xs text-slate-500">Aforo Disponible:</span><span className="text-xl font-extrabold text-slate-900">{fmt(r.aforoDisponibleSoc)} cupos</span></div>
        </div>
        <div className="bg-slate-50 p-5 rounded-2xl border border-dashed border-slate-300 space-y-3 opacity-85">
          <div className="flex items-center justify-between"><span className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold">Área de Biomédicas</span><span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">NO USADA PARA EXAMEN</span></div>
          <p className="text-xs text-slate-500">Campus Av. Alcides Carrión (Excluida por disposición DA)</p>
          <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline"><span className="text-xs text-slate-500">Aforo Computable:</span><span className="text-xl font-extrabold text-slate-400">0 cupos</span></div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <h3 className="text-sm font-bold text-slate-900 mb-4">Accesos Directos al Flujo Operativo</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {pasos.filter(([, , , href]) => accesoDirecto[href]).map(([p, t, s, href]) => (
            <Link key={href} href={href} className="p-4 rounded-xl border border-slate-200 hover:border-unsa-guinda text-left transition-all group">
              <span className="text-[10px] font-bold text-unsa-guinda uppercase">{p}</span>
              <p className="text-sm font-bold text-slate-900 group-hover:text-unsa-guinda mt-0.5">{t}</p>
              <p className="text-[11px] text-slate-500 mt-1">{s}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function Kpi({ titulo, Icon, tono, valor, valorClase = 'text-slate-900', nota, notaClase = 'text-slate-500' }: {
  titulo: string; Icon: React.ComponentType<{ className?: string }>; tono: string; valor: string; valorClase?: string; nota: string; notaClase?: string;
}) {
  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-bold text-slate-500 uppercase">{titulo}</span>
        <div className={`p-2 rounded-xl ${tono}`}><Icon className="w-4 h-4" /></div>
      </div>
      <h3 className={`text-2xl sm:text-3xl font-extrabold ${valorClase}`}>{valor}</h3>
      <p className={`text-[11px] mt-1 ${notaClase}`}>{nota}</p>
    </div>
  );
}
