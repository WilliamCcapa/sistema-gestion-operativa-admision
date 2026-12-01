'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, ShieldCheck, Trash2, UserRound, UserRoundX } from 'lucide-react';
import { Modal } from '@/components/Modal';
import { useToast } from '@/context/ToastContext';
import { api } from '@/lib/api';
import { INTERFACES, type Interfaz } from '@/lib/interfaces';
import type { AccionPermiso, Rol, Usuario } from '@/lib/types';

type UsuarioGestion = Usuario & {
  activo: boolean;
  creadoEn: string;
  ultimoAcceso: string | null;
};

type Formulario = {
  nombre: string;
  email: string;
  password: string;
  rol: Rol;
  interfaces: Interfaz[];
};
type PermisoRol = { rol: Rol; interfaz: Interfaz; ver: boolean; crear: boolean; editar: boolean; borrar: boolean };

const TODAS_LAS_INTERFACES = INTERFACES.map(({ key }) => key);
const NUEVO: Formulario = { nombre: '', email: '', password: '', rol: 'PLANIFICADOR', interfaces: [...TODAS_LAS_INTERFACES] };
const ROLES: Rol[] = ['ADMIN', 'PLANIFICADOR', 'CONSULTA'];
const ROL_LABEL: Record<Rol, string> = { ADMIN: 'Administrador', PLANIFICADOR: 'Planificador', CONSULTA: 'Consulta' };
const ACCIONES: { key: AccionPermiso; label: string }[] = [
  { key: 'ver', label: 'Ver' },
  { key: 'crear', label: 'Crear' },
  { key: 'editar', label: 'Editar' },
  { key: 'borrar', label: 'Borrar' },
];

export default function UsuariosPage() {
  const toast = useToast();
  const [usuarios, setUsuarios] = useState<UsuarioGestion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [modal, setModal] = useState(false);
  const [editando, setEditando] = useState<UsuarioGestion | null>(null);
  const [form, setForm] = useState<Formulario>(NUEVO);
  const [permisosRoles, setPermisosRoles] = useState<PermisoRol[]>([]);
  const [rolPermisosActivo, setRolPermisosActivo] = useState<Rol>('PLANIFICADOR');
  const [guardandoPermisos, setGuardandoPermisos] = useState(false);

  const cargarUsuarios = useCallback(async () => {
    try {
      const [lista, permisos] = await Promise.all([
        api<UsuarioGestion[]>('/usuarios'),
        api<PermisoRol[]>('/usuarios/permisos'),
      ]);
      setUsuarios(lista);
      setPermisosRoles(permisos);
    } catch (e) {
      toast('No se pudieron cargar los usuarios', e instanceof Error ? e.message : 'Error inesperado', true);
    } finally {
      setCargando(false);
    }
  }, [toast]);

  const actualizarPermiso = (interfaz: Interfaz, accion: AccionPermiso, valor: boolean) => {
    setPermisosRoles((actuales) => actuales.map((permiso) => {
      if (permiso.rol !== rolPermisosActivo || permiso.interfaz !== interfaz) return permiso;
      if (accion === 'ver' && !valor) return { ...permiso, ver: false, crear: false, editar: false, borrar: false };
      return { ...permiso, ver: accion === 'ver' || valor ? true : permiso.ver, [accion]: valor };
    }));
  };

  const guardarPermisosRol = async () => {
    setGuardandoPermisos(true);
    try {
      const permisos = permisosRoles.filter((permiso) => permiso.rol === rolPermisosActivo);
      await api(`/usuarios/permisos/${rolPermisosActivo}`, {
        method: 'PUT',
        body: JSON.stringify({ permisos: permisos.map(({ rol, ...permiso }) => permiso) }),
      });
      toast('Permisos actualizados', `Se guardó la configuración del rol ${ROL_LABEL[rolPermisosActivo]}.`);
    } catch (e) {
      toast('No se pudieron guardar los permisos', e instanceof Error ? e.message : 'Error inesperado', true);
    } finally {
      setGuardandoPermisos(false);
    }
  };

  useEffect(() => { void cargarUsuarios(); }, [cargarUsuarios]);

  const abrirNuevo = () => {
    setEditando(null);
    setForm({ ...NUEVO, interfaces: [...TODAS_LAS_INTERFACES] });
    setModal(true);
  };

  const abrirEdicion = (usuario: UsuarioGestion) => {
    setEditando(usuario);
    setForm({
      nombre: usuario.nombre,
      email: usuario.email,
      password: '',
      rol: usuario.rol,
      interfaces: usuario.rol === 'ADMIN' ? [...TODAS_LAS_INTERFACES] : [...usuario.interfaces],
    });
    setModal(true);
  };

  const cambiarRol = (rol: Rol) => {
    setForm((actual) => ({
      ...actual,
      rol,
      interfaces: rol === 'ADMIN' ? [...TODAS_LAS_INTERFACES] : actual.interfaces.length ? actual.interfaces : [...TODAS_LAS_INTERFACES],
    }));
  };

  const alternarInterfaz = (interfaz: Interfaz) => {
    setForm((actual) => {
      const yaSeleccionada = actual.interfaces.includes(interfaz);
      if (yaSeleccionada && actual.interfaces.length === 1) return actual;
      return {
        ...actual,
        interfaces: yaSeleccionada
          ? actual.interfaces.filter((item) => item !== interfaz)
          : [...actual.interfaces, interfaz],
      };
    });
  };

  const guardar = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGuardando(true);
    try {
      const interfaces = form.rol === 'ADMIN' ? TODAS_LAS_INTERFACES : form.interfaces;
      if (editando) {
        await api(`/usuarios/${editando.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            nombre: form.nombre.trim(),
            email: form.email.trim(),
            rol: form.rol,
            interfaces,
            ...(form.password ? { password: form.password } : {}),
          }),
        });
        toast('Usuario actualizado', `${form.nombre.trim()} guardado correctamente.`);
      } else {
        await api('/usuarios', {
          method: 'POST',
          body: JSON.stringify({ ...form, nombre: form.nombre.trim(), email: form.email.trim(), interfaces }),
        });
        toast('Usuario creado', `${form.nombre.trim()} ya puede iniciar sesión.`);
      }
      setModal(false);
      await cargarUsuarios();
    } catch (e) {
      toast('No se pudo guardar', e instanceof Error ? e.message : 'Error inesperado', true);
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstado = async (usuario: UsuarioGestion) => {
    try {
      await api(`/usuarios/${usuario.id}`, { method: 'PATCH', body: JSON.stringify({ activo: !usuario.activo }) });
      toast(usuario.activo ? 'Usuario desactivado' : 'Usuario activado', usuario.nombre);
      await cargarUsuarios();
    } catch (e) {
      toast('No se pudo cambiar el estado', e instanceof Error ? e.message : 'Error inesperado', true);
    }
  };

  const eliminar = async (usuario: UsuarioGestion) => {
    if (!window.confirm(`¿Eliminar permanentemente la cuenta de ${usuario.nombre}? Esta acción no se puede deshacer.`)) return;
    try {
      await api(`/usuarios/${usuario.id}`, { method: 'DELETE' });
      toast('Usuario eliminado', usuario.nombre);
      await cargarUsuarios();
    } catch (e) {
      toast('No se pudo eliminar', e instanceof Error ? e.message : 'Error inesperado', true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">Control de acceso al sistema</p>
          <h2 className="text-2xl font-extrabold text-slate-900">Usuarios y permisos</h2>
        </div>
        <button onClick={abrirNuevo} className="inline-flex items-center justify-center gap-2 rounded-xl bg-unsa-guinda px-4 py-2.5 text-sm font-bold text-white hover:bg-unsa-guindaDark">
          <Plus className="h-4 w-4" /> Nuevo usuario
        </button>
      </div>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-bold text-slate-900">Permisos por rol</h3>
            <p className="text-xs text-slate-500">Configura qué puede hacer cada rol en cada módulo. Los cambios se aplican de inmediato.</p>
          </div>
          <div className="flex gap-2">
            <select value={rolPermisosActivo} onChange={(e) => setRolPermisosActivo(e.target.value as Rol)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
              {ROLES.map((rol) => <option key={rol} value={rol}>{ROL_LABEL[rol]}</option>)}
            </select>
            <button type="button" onClick={() => void guardarPermisosRol()} disabled={guardandoPermisos || rolPermisosActivo === 'ADMIN' || permisosRoles.length === 0} className="rounded-lg bg-unsa-guinda px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
              {guardandoPermisos ? 'Guardando…' : 'Guardar permisos'}
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Módulo</th>
                {ACCIONES.map(({ key, label }) => <th key={key} className="px-3 py-2.5 text-center">{label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {INTERFACES.map(({ key, label }) => {
                const permiso = permisosRoles.find((item) => item.rol === rolPermisosActivo && item.interfaz === key);
                return (
                  <tr key={key}>
                    <td className="px-3 py-2.5 font-semibold text-slate-700">{label}</td>
                    {ACCIONES.map(({ key: accion, label: accionLabel }) => (
                      <td key={accion} className="px-3 py-2.5 text-center">
                        <input
                          type="checkbox"
                          aria-label={`${accionLabel} ${label}`}
                          checked={permiso?.[accion] ?? false}
                          disabled={rolPermisosActivo === 'ADMIN' || !permiso}
                          onChange={(e) => actualizarPermiso(key, accion, e.target.checked)}
                          className="h-4 w-4 accent-[#800020]"
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {rolPermisosActivo === 'ADMIN' && <p className="text-xs text-slate-500">El rol administrador siempre conserva todos los permisos.</p>}
      </section>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {cargando ? (
          <p className="p-6 text-sm text-slate-500">Cargando usuarios…</p>
        ) : usuarios.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No hay usuarios registrados.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Usuario</th>
                  <th className="px-5 py-3">Rol</th>
                  <th className="px-5 py-3">Interfaces habilitadas</th>
                  <th className="px-5 py-3">Estado</th>
                  <th className="px-5 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usuarios.map((usuario) => (
                  <tr key={usuario.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <p className="font-bold text-slate-900">{usuario.nombre}</p>
                      <p className="text-xs text-slate-500">{usuario.email}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{ROL_LABEL[usuario.rol]}</span>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600">
                      {usuario.rol === 'ADMIN' ? 'Todas las interfaces' : `${usuario.interfaces.length} de ${INTERFACES.length}`}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${usuario.activo ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                        {usuario.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => abrirEdicion(usuario)} title="Editar usuario" aria-label={`Editar ${usuario.nombre}`} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-unsa-guinda"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => void cambiarEstado(usuario)} title={usuario.activo ? 'Desactivar usuario' : 'Activar usuario'} aria-label={`${usuario.activo ? 'Desactivar' : 'Activar'} ${usuario.nombre}`} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100">
                          {usuario.activo ? <UserRoundX className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
                        </button>
                        <button onClick={() => void eliminar(usuario)} title="Eliminar usuario" aria-label={`Eliminar ${usuario.nombre}`} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <Modal titulo={editando ? 'Editar usuario' : 'Crear usuario'} onClose={() => setModal(false)}>
          <form onSubmit={guardar} className="max-h-[80vh] space-y-4 overflow-y-auto p-5 text-sm">
            <label className="block space-y-1.5">
              <span className="font-semibold text-slate-700">Nombre completo</span>
              <input required minLength={2} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-unsa-guinda" />
            </label>
            <label className="block space-y-1.5">
              <span className="font-semibold text-slate-700">Correo electrónico</span>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-unsa-guinda" />
            </label>
            <label className="block space-y-1.5">
              <span className="font-semibold text-slate-700">{editando ? 'Nueva contraseña (opcional)' : 'Contraseña inicial'}</span>
              <input required={!editando} type="password" minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-unsa-guinda" />
              <span className="block text-xs text-slate-500">Mínimo 8 caracteres.</span>
            </label>
            <label className="block space-y-1.5">
              <span className="font-semibold text-slate-700">Rol</span>
              <select value={form.rol} onChange={(e) => { const rol = ROLES.find((item) => item === e.target.value); if (rol) cambiarRol(rol); }} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-unsa-guinda">
                {ROLES.map((rol) => <option key={rol} value={rol}>{ROL_LABEL[rol]}</option>)}
              </select>
            </label>
            <fieldset className="space-y-2">
              <legend className="flex items-center gap-2 font-semibold text-slate-700"><ShieldCheck className="h-4 w-4 text-unsa-guinda" /> Interfaces permitidas</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {INTERFACES.map(({ key, label }) => (
                  <label key={key} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${form.rol === 'ADMIN' ? 'border-slate-100 bg-slate-50 text-slate-400' : 'border-slate-200 text-slate-700'}`}>
                    <input type="checkbox" checked={form.rol === 'ADMIN' || form.interfaces.includes(key)} disabled={form.rol === 'ADMIN'} onChange={() => alternarInterfaz(key)} />
                    {label}
                  </label>
                ))}
              </div>
              {form.rol === 'ADMIN' && <p className="text-xs text-slate-500">El rol administrador siempre puede ver todas las interfaces.</p>}
            </fieldset>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={() => setModal(false)} className="rounded-xl bg-slate-100 px-4 py-2 font-semibold text-slate-700">Cancelar</button>
              <button type="submit" disabled={guardando} className="rounded-xl bg-unsa-guinda px-4 py-2 font-bold text-white disabled:opacity-50">{guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear usuario'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
