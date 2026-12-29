'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import type { AccionPermiso, Asignaciones, GrupoTecnico, PabellonT, PersonaT, Proceso, Resumen, TipoPersonal, Usuario } from '@/lib/types';
import type { Interfaz } from '@/lib/interfaces';
import { useToast } from './ToastContext';

type CamposProceso = Partial<Pick<Proceso, 'nombre' | 'postulantes' | 'fechaExamen' | 'turno' | 'garret' | 'arcos' | 'orientadoresExternos' | 'orientadoresInternos' | 'detectorFacial' | 'imagenTv'>>;

export interface Derivado {
  postulantes: number;
  aforoSeleccionado: number;
  faltantes: number;
  sobrantes: number;
  totalAdministrativos: number;
  asistentesAdministrativos: number;
  granTotalPersonal: number;
  cobertura: number;
}

interface AforoCtx {
  cargando: boolean;
  user: Usuario | null;
  puedeEditar: boolean;
  puede: (interfaz: Interfaz, accion: AccionPermiso) => boolean;
  procesos: Proceso[];
  proceso: Proceso | null;
  resumen: Resumen | null;
  pabellones: PabellonT[];
  grupos: GrupoTecnico[];
  totalRaciones: number;
  d: Derivado;
  editarProceso: (c: CamposProceso) => void;
  cambiarProceso: (id: number) => Promise<void>;
  crearProceso: (nombre: string, postulantes: number, fechaExamen?: string, turno?: string) => Promise<boolean>;
  actualizarProceso: (id: number, datos: { nombre: string; postulantes: number; fechaExamen?: string | null; turno?: string }) => Promise<boolean>;
  eliminarProceso: (id: number) => Promise<boolean>;
  sortearPersonal: (tipo: TipoPersonal, personaIds: number[]) => Promise<boolean>;
  refrescarAsignaciones: () => Promise<void>;
  refrescarDatos: () => Promise<void>;
  togglePab: (id: number, valor: boolean) => Promise<void>;
  toggleAula: (id: number, valor: boolean) => Promise<void>;
  seleccionarTodos: (valor: boolean) => Promise<void>;
  autoseleccionar: () => Promise<void>;
  ajustarTecnicos: (pabId: number, delta: number) => Promise<void>;
  actualizarAula: (id: number, data: { codigo?: string; filas?: number; columnas?: number; disponible?: boolean }) => Promise<void>;
  agregarPiso: (pabId: number) => Promise<void>;
  agregarAula: (pisoId: number) => Promise<void>;
  eliminarAula: (id: number) => Promise<void>;
  eliminarPiso: (id: number) => Promise<void>;
  crearPabellon: (dto: { area: string; nombre: string; pisos: number; aulasPorPiso: number; filas: number; columnas: number }) => Promise<PabellonT | undefined>;
  eliminarPabellon: (id: number) => Promise<void>;
  renombrar: (clave: string, nombre: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AforoCtx | null>(null);
export const useAforo = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAforo fuera de AforoProvider');
  return c;
};

export function AforoProvider({ children }: { children: React.ReactNode }) {
  const toast = useToast();
  const [cargando, setCargando] = useState(true);
  const [user, setUser] = useState<Usuario | null>(null);
  const [procesos, setProcesos] = useState<Proceso[]>([]);
  const [proceso, setProceso] = useState<Proceso | null>(null);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [pabellones, setPabellones] = useState<PabellonT[]>([]);
  const [asig, setAsig] = useState<Asignaciones>({ grupos: [], totalRaciones: 0 });
  const pendiente = useRef<CamposProceso>({});
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const procesoId = proceso?.id;
  const procesoIdRef = useRef<number | undefined>(procesoId);
  procesoIdRef.current = procesoId;

  const run = useCallback(async <T,>(fn: () => Promise<T>, ok?: [string, string]): Promise<T | undefined> => {
    try {
      const r = await fn();
      if (ok) toast(ok[0], ok[1]);
      return r;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return undefined;
      toast('No se pudo completar', e instanceof Error ? e.message : 'Error inesperado', true);
      return undefined;
    }
  }, [toast]);

  const puedeUsuario = useCallback((usuario: Usuario, interfaz: Interfaz, accion: AccionPermiso) =>
    usuario.rol === 'ADMIN' ||
    (usuario.interfaces.includes(interfaz) && usuario.permisos?.[interfaz]?.[accion] === true), []);

  const cargarDatos = useCallback(async (id: number, usuario: Usuario) => {
    const necesitaResumen = ([
      'DASHBOARD', 'SELECCION', 'PERSONAL', 'PERSONAS', 'ASIGNACION',
    ] as Interfaz[]).some((interfaz) => puedeUsuario(usuario, interfaz, 'ver'));
    const necesitaPabellones = puedeUsuario(usuario, 'INFRAESTRUCTURA', 'ver');
    const necesitaAsignaciones = ([
      'ASIGNACION', 'REFRIGERIO',
    ] as Interfaz[]).some((interfaz) => puedeUsuario(usuario, interfaz, 'ver'));
    setResumen(null);
    setPabellones([]);
    setAsig({ grupos: [], totalRaciones: 0 });
    const [r, p, a] = await Promise.all([
      necesitaResumen ? api<Resumen>(`/procesos/${id}/resumen`) : Promise.resolve(null),
      necesitaPabellones ? api<PabellonT[]>('/pabellones') : Promise.resolve(null),
      necesitaAsignaciones ? api<Asignaciones>(`/procesos/${id}/asignaciones`) : Promise.resolve(null),
    ]);
    if (r) setResumen(r);
    if (p) setPabellones(p);
    if (a) setAsig(a);
  }, [puedeUsuario]);

  const refrescar = useCallback(async () => {
    if (!user) return;
    if (procesoId) await cargarDatos(procesoId, user);
    else if (puedeUsuario(user, 'INFRAESTRUCTURA', 'ver')) {
      setPabellones(await api<PabellonT[]>('/pabellones'));
    }
  }, [procesoId, user, cargarDatos, puedeUsuario]);

  useEffect(() => {
    (async () => {
      try {
        const u = await api<Usuario>('/auth/me');
        setUser(u);
        const lista = puedeUsuario(u, 'PROCESOS', 'ver') ? await api<Proceso[]>('/procesos') : [];
        setProcesos(lista);
        const requiereProceso = ([
          'DASHBOARD', 'PROCESOS', 'SELECCION', 'PERSONAL', 'PERSONAS', 'ASIGNACION', 'REFRIGERIO',
        ] as Interfaz[]).some((interfaz) => puedeUsuario(u, interfaz, 'ver'));
        const activo = requiereProceso ? await api<Proceso>('/procesos/activo') : null;
        setProceso(activo);
        if (activo) await cargarDatos(activo.id, u);
        else if (puedeUsuario(u, 'INFRAESTRUCTURA', 'ver')) {
          setPabellones(await api<PabellonT[]>('/pabellones'));
        }
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 401)) {
          toast('No se pudieron cargar los datos', e instanceof Error ? e.message : 'Error inesperado', true);
        }
      } finally {
        setCargando(false);
      }
    })();
  }, [cargarDatos, puedeUsuario, toast]);

  // Los valores que escribes (postulantes, administrativos) se ven al instante y se guardan en segundo plano
  const editarProceso = useCallback((c: CamposProceso) => {
    setProceso((p) => (p ? { ...p, ...c } : p));
    pendiente.current = { ...pendiente.current, ...c };
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const datos = pendiente.current;
      pendiente.current = {};
      if (procesoId) run(async () => {
        await api(`/procesos/${procesoId}`, { method: 'PATCH', body: JSON.stringify(datos) });
        if (procesoIdRef.current === procesoId) await refrescar();
      });
    }, 600);
  }, [procesoId, refrescar, run]);

  const mutar = useCallback(async (fn: () => Promise<unknown>, ok?: [string, string]) => {
    const r = await run(fn, ok);
    void r;
    await run(refrescar);
  }, [run, refrescar]);

  const cambiarProceso = useCallback(async (id: number) => {
    if (!user || !puedeUsuario(user, 'PROCESOS', 'editar')) return;
    await run(async () => {
      await api(`/procesos/${id}/activar`, { method: 'POST' });
      const [lista, activo] = await Promise.all([api<Proceso[]>('/procesos'), api<Proceso>(`/procesos/${id}`)]);
      setProcesos(lista);
      setProceso(activo);
      await cargarDatos(id, user);
    });
  }, [run, cargarDatos, user, puedeUsuario]);

  const crearProceso = useCallback(async (nombre: string, postulantes: number, fechaExamen?: string, turno = 'MAÑANA') => {
    const creado = await run(async () => {
      const nuevo = await api<Proceso>('/procesos', { method: 'POST', body: JSON.stringify({ nombre, postulantes, fechaExamen: fechaExamen || null, turno }) });
      if (user && puedeUsuario(user, 'PROCESOS', 'editar')) {
        await api(`/procesos/${nuevo.id}/activar`, { method: 'POST' });
      }
      setProcesos(await api<Proceso[]>('/procesos'));
      if (user && puedeUsuario(user, 'PROCESOS', 'editar')) {
        setProceso({ ...nuevo, activo: true });
        await cargarDatos(nuevo.id, user);
      }
      return true;
    }, ['Proceso creado', nombre]);
    return creado === true;
  }, [run, cargarDatos, user, puedeUsuario]);

  const post = (path: string, body?: unknown, method = 'POST') => api(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  const actualizarProceso = useCallback(async (id: number, datos: { nombre: string; postulantes: number; fechaExamen?: string | null; turno?: string }) => {
    const actualizado = await run(() => api<Proceso>(`/procesos/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(datos),
    }), ['Proceso actualizado', datos.nombre.trim()]);
    if (!actualizado) return false;
    setProcesos(await api<Proceso[]>('/procesos'));
    if (procesoId === id) {
      setProceso(actualizado);
      if (user) await cargarDatos(id, user);
    }
    return true;
  }, [cargarDatos, procesoId, run, user]);

  const eliminarProceso = useCallback(async (id: number) => {
    const eliminado = await run(() => api(`/procesos/${id}`, { method: 'DELETE' }));
    if (!eliminado) return false;
    const [lista, activo] = await Promise.all([api<Proceso[]>('/procesos'), api<Proceso>('/procesos/activo')]);
    setProcesos(lista);
    setProceso(activo);
    if (user) await cargarDatos(activo.id, user);
    toast('Proceso eliminado', 'Se actualizó el proceso vigente.');
    return true;
  }, [cargarDatos, run, toast, user]);

  const refrescarAsignaciones = useCallback(async () => {
    if (!procesoId || !user || !([
      'ASIGNACION', 'REFRIGERIO',
    ] as Interfaz[]).some((interfaz) => puedeUsuario(user, interfaz, 'ver'))) return;
    const asignaciones = await api<Asignaciones>(`/procesos/${procesoId}/asignaciones`);
    setAsig(asignaciones);
  }, [procesoId, user, puedeUsuario]);

  const sortearPersonal = useCallback(async (tipo: TipoPersonal, personaIds: number[]) => {
    if (!procesoId) return false;
    const resultado = await run(() => api<PersonaT[]>(`/procesos/${procesoId}/personal/sorteo`, {
      method: 'PUT',
      body: JSON.stringify({ tipo, personaIds }),
    }));
    if (!resultado) return false;
    await run(refrescarAsignaciones);
    return true;
  }, [procesoId, refrescarAsignaciones, run]);

  const value: AforoCtx = useMemo(() => {
    const aforoSeleccionado = resumen?.aforoSeleccionado ?? 0;
    const postulantes = proceso?.postulantes ?? 0;
    const totalAdministrativos = (proceso?.garret ?? 0) + (proceso?.arcos ?? 0) + (proceso?.orientadoresExternos ?? 0) + (proceso?.orientadoresInternos ?? 0) + (proceso?.detectorFacial ?? 0);
    const d: Derivado = {
      postulantes,
      aforoSeleccionado,
      faltantes: Math.max(0, postulantes - aforoSeleccionado),
      sobrantes: resumen?.sobrantes ?? 0,
      totalAdministrativos,
      asistentesAdministrativos: resumen?.totalAsistentesAdministrativos ?? 0,
      granTotalPersonal: (resumen?.totalControladores ?? 0) + (resumen?.totalTecnicos ?? 0) + (resumen?.totalGuarderos ?? 0) + totalAdministrativos + (resumen?.totalAsistentesAdministrativos ?? 0) + (proceso?.imagenTv ?? 0),
      cobertura: postulantes > 0 ? Math.min(100, Math.round((aforoSeleccionado / postulantes) * 100)) : 100,
    };
    const puede = (interfaz: Interfaz, accion: AccionPermiso) =>
      user ? puedeUsuario(user, interfaz, accion) : false;
    const puedeEditar = user?.rol === 'ADMIN' ||
      Object.entries(user?.permisos ?? {}).some(([interfaz, permiso]) =>
        user?.interfaces.includes(interfaz as Interfaz) && permiso.editar);
    return {
      cargando, user, puedeEditar, puede, procesos, proceso, resumen, pabellones,
      grupos: asig.grupos, totalRaciones: asig.totalRaciones, d,
      editarProceso, cambiarProceso, crearProceso,
      actualizarProceso, eliminarProceso, sortearPersonal, refrescarAsignaciones,
      refrescarDatos: refrescar,
      togglePab: (id, v) => mutar(() => post(`/procesos/${procesoId}/pabellones/${id}/seleccion`, { seleccionado: v }, 'PUT')),
      toggleAula: (id, v) => mutar(() => post(`/procesos/${procesoId}/aulas/${id}/seleccion`, { seleccionado: v }, 'PUT')),
      seleccionarTodos: (v) => mutar(() => post(`/procesos/${procesoId}/seleccion/todos`, { seleccionado: v })),
      autoseleccionar: () => mutar(() => post(`/procesos/${procesoId}/seleccion/auto`), ['Autoselección completada', `Se marcaron los pabellones necesarios para cubrir ${postulantes.toLocaleString('es-PE')} postulantes.`]),
      ajustarTecnicos: (id, delta) => mutar(() => post(`/procesos/${procesoId}/pabellones/${id}/tecnicos`, { delta })),
      actualizarAula: (id, data) => mutar(() => post(`/aulas/${id}`, data, 'PATCH')),
      agregarPiso: (id) => mutar(() => post(`/pabellones/${id}/pisos`), ['Piso agregado', 'Se añadió un piso con 2 aulas (6×5).']),
      agregarAula: (id) => mutar(() => post(`/pisos/${id}/aulas`), ['Aula agregada', 'Nueva aula de 6×5 = 30 postulantes.']),
      eliminarAula: (id) => mutar(() => post(`/aulas/${id}`, undefined, 'DELETE'), ['Aula eliminada', 'Se quitó el aula del inventario.']),
      eliminarPiso: (id) => mutar(() => post(`/pisos/${id}`, undefined, 'DELETE'), ['Piso eliminado', 'Se quitó el piso y todas sus aulas.']),
      crearPabellon: async (dto) => {
        const r = await run(() => api<PabellonT>('/pabellones', { method: 'POST', body: JSON.stringify(dto) }), ['Pabellón registrado', dto.nombre]);
        await run(refrescar);
        return r;
      },
      eliminarPabellon: (id) => mutar(() => post(`/pabellones/${id}`, undefined, 'DELETE'), ['Pabellón eliminado', 'Se quitó el pabellón y todos sus pisos y aulas.']),
      renombrar: (clave, nombre) => mutar(() => post(`/procesos/${procesoId}/asignaciones`, { clave, nombre }, 'PUT')),
      logout: async () => {
        await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
        window.location.href = '/login';
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargando, user, puedeUsuario, procesos, proceso, resumen, pabellones, asig, editarProceso, cambiarProceso, crearProceso, actualizarProceso, eliminarProceso, sortearPersonal, refrescarAsignaciones, mutar, run, refrescar, procesoId]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}