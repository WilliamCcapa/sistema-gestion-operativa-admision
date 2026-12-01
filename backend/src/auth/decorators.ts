import { SetMetadata } from '@nestjs/common';
import { Interfaz, Rol } from '@prisma/client';

export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const ROLES = 'roles';
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES, roles);

export type AccionPermiso = 'ver' | 'crear' | 'editar' | 'borrar';
export type ComprobacionPermiso = { interfaz: Interfaz; accion: AccionPermiso };
export type RequisitoPermiso = { todos?: ComprobacionPermiso[]; alguno?: ComprobacionPermiso[] };
export const PERMISOS = 'permisos';
export const Permiso = (interfaz: Interfaz, accion: AccionPermiso) =>
  SetMetadata(PERMISOS, { todos: [{ interfaz, accion }] } satisfies RequisitoPermiso);
export const Permisos = (...comprobaciones: ComprobacionPermiso[]) =>
  SetMetadata(PERMISOS, { todos: comprobaciones } satisfies RequisitoPermiso);
export const AlgunoPermiso = (...comprobaciones: ComprobacionPermiso[]) =>
  SetMetadata(PERMISOS, { alguno: comprobaciones } satisfies RequisitoPermiso);

export interface UsuarioSesion {
  id: number;
  email: string;
  nombre: string;
  rol: Rol;
}
