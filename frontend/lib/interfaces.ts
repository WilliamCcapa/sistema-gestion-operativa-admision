export const INTERFACES = [
  { key: 'DASHBOARD', href: '/dashboard', label: 'Dashboard General' },
  { key: 'PROCESOS', href: '/procesos', label: 'Administrar procesos' },
  { key: 'INFRAESTRUCTURA', href: '/infraestructura', label: 'Pabellones, Pisos y Aulas' },
  { key: 'SELECCION', href: '/seleccion', label: 'Selección y Conteo Aforo' },
  { key: 'PERSONAL', href: '/personal', label: 'Cálculo de Personal' },
  { key: 'PERSONAS', href: '/personas', label: 'Registro de Personal' },
  { key: 'ASIGNACION', href: '/asignacion', label: 'Técnicos y Controladores' },
  { key: 'REFRIGERIO', href: '/refrigerio', label: 'Lista de Refrigerio' },
] as const;

export type Interfaz = (typeof INTERFACES)[number]['key'];

export const INTERFAZ_POR_RUTA: Record<string, Interfaz> = Object.fromEntries(
  INTERFACES.map(({ key, href }) => [href, key]),
) as Record<string, Interfaz>;
INTERFAZ_POR_RUTA['/personal-registrado'] = 'PERSONAS';
INTERFAZ_POR_RUTA['/postulantes'] = 'SELECCION';
