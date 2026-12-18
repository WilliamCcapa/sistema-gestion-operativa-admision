import type { Interfaz } from './interfaces';

export type Area = 'INGENIERIAS' | 'SOCIALES' | 'BIOMEDICAS';
export type Rol = 'ADMIN' | 'PLANIFICADOR' | 'CONSULTA';
export type AccionPermiso = 'ver' | 'crear' | 'editar' | 'borrar';

export interface PermisosModulo {
  ver: boolean;
  crear: boolean;
  editar: boolean;
  borrar: boolean;
}

export type PermisosPorInterfaz = Record<Interfaz, PermisosModulo>;

export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
  interfaces: Interfaz[];
  permisos?: PermisosPorInterfaz;
  activo?: boolean;
  ultimoAcceso?: string | null;
  creadoEn?: string;
}

export interface Proceso {
  id: number;
  nombre: string;
  postulantes: number;
  fechaExamen: string | null;
  turno: string;
  activo: boolean;
  garret: number;
  arcos: number;
  orientadoresExternos: number;
  orientadoresInternos: number;
  detectorFacial: number;
  imagenTv: number;
}

export interface PabResumen {
  id: number;
  codigo: string;
  nombre: string;
  area: Area;
  puerta: string;
  seleccionado: boolean;
  seleccionPabellon: boolean;
  pisos: number;
  totalAulas: number;
  aulasDisponibles: number;
  aforo: number;
  controladores: number;
  tecnicos: number;
  guarderos: number;
  aulas: AulaResumen[];
}

export interface AulaResumen {
  id: number;
  codigo: string;
  pisoNombre: string;
  filas: number;
  columnas: number;
  disponible: boolean;
  seleccionada?: boolean;
  aforo: number;
  aforoAsignado: number;
  aforoLibre: number;
}

export interface Resumen {
  proceso: Proceso;
  aforoDisponibleIng: number;
  aforoDisponibleSoc: number;
  aforoTotalDisponible: number;
  aforoSeleccionado: number;
  sobrantes: number;
  aulasSeleccionadas: number;
  totalControladores: number;
  totalTecnicos: number;
  totalGuarderos: number;
  pabellones: PabResumen[];
}

export interface AulaT { id: number; pisoId: number; codigo: string; filas: number; columnas: number; disponible: boolean }
export interface PisoT { id: number; pabellonId: number; numero: number; nombre: string; aulas: AulaT[] }
export interface PabellonT { id: number; codigo: string; nombre: string; area: Area; puerta: string; pisos: PisoT[] }

export interface GrupoAula { id: number; codigo: string; pisoNombre: string; aforo: number; ctrlClave: string; controlador: string }
export interface GrupoTecnico {
  clave: string;
  numero: number;
  pabellonId: number;
  pabellon: string;
  area: Area;
  puerta: string;
  tecnico: string;
  aulas: GrupoAula[];
}
export interface Asignaciones { grupos: GrupoTecnico[]; totalRaciones: number }
export type TipoPersonal =
  | 'CONTROLADOR'
  | 'TECNICO'
  | 'GUARDERO'
  | 'GARRET'
  | 'ARCOS'
  | 'ORIENTADOR_EXTERNO'
  | 'ORIENTADOR_INTERNO'
  | 'DETECTOR_FACIAL'
  | 'IMAGEN_TV';
export interface PersonaT {
  id: number;
  procesoId: number;
  nombres: string;
  apellidos: string;
  dni: string;
  correo: string | null;
  celular: string | null;
  tipo: TipoPersonal;
  seleccionado: boolean;
  ordenSorteo: number | null;
}

export const AREA_LABEL: Record<Area, string> = { INGENIERIAS: 'Ingenierías', SOCIALES: 'Sociales', BIOMEDICAS: 'Biomédicas' };
