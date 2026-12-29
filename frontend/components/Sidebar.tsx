'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Building2,
  CheckSquare,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  UserCheck,
  UserCog,
  UserRound,
  Users,
  X,
  Plus,
} from 'lucide-react';

import { useAforo } from '@/context/AforoContext';
import { fmt } from '@/lib/api';
import { INTERFAZ_POR_RUTA } from '@/lib/interfaces';
import { Escudo } from './Escudo';
import { Modal } from './Modal';

const ITEMS = [
  { href: '/dashboard', label: '1. Dashboard General', Icon: LayoutDashboard },
  { href: '/procesos', label: 'Administrar procesos', Icon: ClipboardList },
  { href: '/infraestructura', label: '2. Infraestructura', Icon: Building2 },
  { href: '/postulantes', label: '3. Postulantes por programa', Icon: Users },
  { href: '/seleccion', label: '4. Aulas y pabellones', Icon: CheckSquare },
  { href: '/personal', label: '5. Cálculo de Personal', Icon: Users },
  { href: '/personas', label: '6. Registro de Personal', Icon: UserCheck },
  { href: '/personal-registrado', label: 'Lista de personal', Icon: UserRound },
  { href: '/asignacion', label: '7. Técnicos y Controladores', Icon: UserCog },
  {
    href: '/refrigerio',
    label: '8. Lista de Refrigerio',
    Icon: FileSpreadsheet,
    badge: ['Word/PDF', 'bg-emerald-500/20 text-emerald-200'],
  },
] as const;

export function Sidebar({
  abierto,
  onClose,
}: {
  abierto: boolean;
  onClose: () => void;
}) {
  const path = usePathname();

  const {
    user,
    proceso,
    procesos,
    cambiarProceso,
    crearProceso,
    d,
    puede,
  } = useAforo();

  const [modal, setModal] = useState(false);
  const [nombre, setNombre] = useState('');
  const [post, setPost] = useState(0);
  const [fechaExamen, setFechaExamen] = useState('');
  const [turno, setTurno] = useState('MAÑANA');

  return (
    <>
      {/* Fondo móvil */}
      {abierto && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-20 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-30
          w-[230px] shrink-0
          flex flex-col overflow-hidden
          text-white
          bg-gradient-to-b from-[#690b1d] via-[#590717] to-[#430410]
          shadow-[4px_0_24px_rgba(0,0,0,0.25)]
          transform transition-transform duration-300 ease-in-out
          ${abierto ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0 lg:static lg:inset-0
        `}
      >
        {/* IDENTIDAD INSTITUCIONAL */}
        <div className="relative z-10 flex shrink-0 flex-col items-center justify-center px-4 pt-2 pb-2 text-center">
          <div className="relative flex items-center justify-center mb-1">
            <div className="w-[56px] h-[56px] flex items-center justify-center rounded-full bg-white/5 p-1 shadow-inner">
              <Escudo className="w-full h-full drop-shadow-md" />
            </div>
          </div>

          <h1 className="text-[23px] leading-none font-extrabold tracking-wide text-white">
            UNSA
          </h1>

          <p className="mt-0.5 text-[9px] leading-[11px] font-normal text-white/85">
            Universidad Nacional
            <br />
            de San Agustín de Arequipa
          </p>

          <button
            onClick={onClose}
            aria-label="Cerrar menú"
            className="absolute top-3 right-3 p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* PROCESO VIGENTE */}
        <div className={`relative z-10 shrink-0 px-4 py-1 ${puede('PROCESOS', 'ver') ? '' : 'hidden'}`}>
          <span className="block text-[8px] font-semibold uppercase tracking-wider text-white/60 mb-0.5">
            Convocatoria vigente
          </span>

          <div className="flex items-center gap-1.5">
            <select
              value={proceso?.id ?? ''}
              onChange={(e) => cambiarProceso(Number(e.target.value))}
              aria-label="Proceso"
              disabled={!puede('PROCESOS', 'editar')}
              className="
                flex-1 min-w-0
                bg-black/25 border border-white/15
                rounded-md px-2.5 py-0.5
                text-[10px] font-medium text-white
                outline-none cursor-pointer
                hover:border-white/30 focus:border-[#d99b43]
                transition-colors
              "
            >
              {procesos.map((p) => (
                <option
                  key={p.id}
                  value={p.id}
                  className="text-slate-900 bg-white"
                >
                  {p.nombre}
                </option>
              ))}
            </select>

            {puede('PROCESOS', 'crear') && (
              <button
                onClick={() => setModal(true)}
                aria-label="Nuevo proceso"
                className="
                  p-1.5 rounded-md
                  bg-gradient-to-b from-[#e0a84b] to-[#c78a32] text-white
                  hover:brightness-110 shadow-sm
                  transition-all
                "
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>

          <p className="text-[8px] text-white/55 mt-0.5">
            Áreas Activas: Ingenierías y Sociales
          </p>
        </div>

        <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        {/* NAVEGACIÓN */}
        <nav className="shrink-0 pr-3 py-3 space-y-1">
          <div className="px-4 mb-2">
            <span className="text-[9px] font-semibold uppercase tracking-[1.4px] text-white/45">
              Menú principal
            </span>
          </div>

          {ITEMS.filter((it) => puede(INTERFAZ_POR_RUTA[it.href], 'ver')).map((it) => {
            const activo = path === it.href;

            return (
              <Link
                key={it.href}
                href={it.href}
                onClick={onClose}
                className={`
                  relative flex items-center justify-between
                  w-full min-h-[42px]
                  pl-4 pr-3 py-2
                  rounded-r-lg rounded-l-none
                  transition-all duration-200
                  group
                  ${
                    activo
                      ? 'bg-gradient-to-r from-[#dfb15b] to-[#c68b38] text-white shadow-[0_2px_10px_rgba(0,0,0,0.2)] font-semibold'
                      : 'text-white/80 hover:bg-white/[0.07] hover:text-white font-normal'
                  }
                `}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <it.Icon
                    className={`
                      w-[17px] h-[17px] shrink-0
                      ${activo ? 'text-white' : 'text-white/75 group-hover:text-white'}
                    `}
                    strokeWidth={activo ? 2.3 : 1.8}
                  />

                  <span className="text-[12px] leading-4 truncate">
                    {it.label}
                  </span>
                </span>

                {'badge' in it && !activo && (
                  <span
                    className={`
                      shrink-0 ml-1.5 px-1.5 py-0.5
                      text-[9px] font-semibold rounded
                      ${it.badge[1]}
                    `}
                  >
                    {it.badge[0]}
                  </span>
                )}
              </Link>
            );
          })}
          {user?.rol === 'ADMIN' && (
            <Link
              href="/usuarios"
              onClick={onClose}
              className={`flex items-center gap-3 min-h-[42px] pl-4 pr-3 py-2 rounded-r-lg text-[12px] transition-colors ${
                path === '/usuarios' ? 'bg-gradient-to-r from-[#dfb15b] to-[#c68b38] text-white font-semibold' : 'text-white/80 hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              <UserCog className="w-[17px] h-[17px]" />
              <span>Usuarios y permisos</span>
            </Link>
          )}
        </nav>

        {/* INFORMACIÓN DE AFORO */}
        <div className={`relative z-10 shrink-0 p-3 mx-3 mb-2 rounded-lg bg-black/25 backdrop-blur-[2px] border border-white/10 ${(['DASHBOARD', 'SELECCION', 'PERSONAL', 'PERSONAS', 'ASIGNACION'] as const).some((interfaz) => puede(interfaz, 'ver')) ? '' : 'hidden'}`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[9px] font-semibold uppercase tracking-wider text-[#dfb15b]">
              Resumen del proceso
            </span>
            <Building2 className="w-3.5 h-3.5 text-white/50" />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-white/70">Postulantes meta</span>
              <span className="font-semibold text-white tabular-nums">
                {fmt(d.postulantes)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-white/70">Aforo seleccionado</span>
              <span className="font-semibold text-[#dfb15b] tabular-nums">
                {fmt(d.aforoSeleccionado)}
              </span>
            </div>

            <div className="w-full h-1.5 rounded-full bg-black/40 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#dfb15b] to-[#f1cc7a] transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.max(0, d.cobertura))}%`,
                }}
              />
            </div>

            {d.faltantes > 0 ? (
              <p className="text-[10px] text-[#dfb15b] font-medium text-right">
                Faltan {fmt(d.faltantes)} cupos
              </p>
            ) : (
              <p className="text-[10px] text-emerald-300 font-medium text-right">
                Cubierto (+{fmt(d.sobrantes)} libres)
              </p>
            )}
          </div>
        </div>

        {/* PIE DECORATIVO CON FONDO ARCHITECTÓNICO SUTIL */}
        <div className="relative z-10 shrink-0 px-4 pt-4 pb-5 text-center mt-auto">
          <p className="font-serif italic text-[12px] leading-snug text-white/85 drop-shadow">
            Ciencia, Cultura
            <br />
            y Excelencia
          </p>
          <p className="mt-1.5 text-[8.5px] tracking-wider text-white/40 uppercase">
            UNIVERSIDAD NACIONAL DE SAN AGUSTÍN
          </p>
        </div>
        </div>

        {/* CAPA DECORATIVA INFERIOR (Silueta / Degradado estilo claustro) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-80 z-0 bg-cover bg-bottom opacity-100 mix-blend-luminosity"
          style={{
            backgroundImage: "url('/arequipa.jpg')",
            maskImage: 'linear-gradient(to top, rgba(0,0,0,1) 20%, rgba(0,0,0,0) 100%)',
            WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,1) 20%, rgba(0,0,0,0) 100%)',
          }}
        />
      </aside>

      {/* MODAL NUEVO PROCESO */}
      {modal && (
        <Modal
          titulo="Nuevo proceso de admisión"
          onClose={() => setModal(false)}
        >
          <form
            className="p-6 space-y-4 text-xs"
            onSubmit={async (e) => {
              e.preventDefault();
              const creado = await crearProceso(nombre.trim(), post, fechaExamen || undefined, turno);
              if (creado) {
                setModal(false);
                setNombre('');
                setPost(0);
                setFechaExamen('');
                setTurno('MAÑANA');
              }
            }}
          >
            <div>
              <label
                className="block font-bold text-slate-700 mb-1"
                htmlFor="np-nombre"
              >
                Nombre del proceso
              </label>

              <input
                id="np-nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
                minLength={3}
                placeholder="Ej. Ordinario II Fase 2027"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium"
              />
            </div>

            <div>
              <label
                className="block font-bold text-slate-700 mb-1"
                htmlFor="np-post"
              >
                Total de postulantes inscritos
              </label>

              <input
                id="np-post"
                type="number"
                min={0}
                value={post}
                onChange={(e) => setPost(Number(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1" htmlFor="np-fecha">Fecha del examen</label>
                <input id="np-fecha" type="date" value={fechaExamen} onChange={(e) => setFechaExamen(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1" htmlFor="np-turno">Turno</label>
                <select id="np-turno" value={turno} onChange={(e) => setTurno(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                  <option value="MAÑANA">Mañana</option>
                  <option value="TARDE">Tarde</option>
                </select>
              </div>
            </div>

            <div className="pt-3 flex justify-end space-x-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModal(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 font-semibold rounded-xl"
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="px-5 py-2 bg-unsa-guinda text-white font-semibold rounded-xl"
              >
                Crear proceso
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}