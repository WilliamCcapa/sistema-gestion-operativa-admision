'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CheckSquare, FileText, LogOut, Menu } from 'lucide-react';
import { useAforo } from '@/context/AforoContext';

const TITULOS: Record<string, [string, string]> = {
  '/dashboard': ['1. Dashboard General', 'Resumen operativo de aforos (Ingenierías y Sociales), personal y refrigerios'],
  '/procesos': ['Administrar procesos', 'Crea, corrige y elimina convocatorias de admisión'],
  '/infraestructura': ['2. Pabellones, Pisos y Aulas', 'Inventario jerárquico con aforo por Filas × Columnas'],
  '/seleccion': ['3. Selección y Conteo de Aforo', 'Cobertura de postulantes con conteo regresivo'],
  '/personal': ['4. Cálculo de Personal', 'Controladores, técnicos, guarderos, administrativos e imagen'],
  '/personas': ['5. Registro de Personal', 'Registro manual e importación desde Excel'],
  '/asignacion': ['6. Técnicos y Controladores', 'Estructura de grupos y asignación de nombres'],
  '/refrigerio': ['7. Lista de Refrigerio', 'Padrón oficial para Word / PDF'],
  '/usuarios': ['Usuarios y permisos', 'Administra cuentas, roles y acceso a interfaces'],
};

export function Header({ onMenu }: { onMenu: () => void }) {
  const path = usePathname();
  const { user, logout } = useAforo();
  const [titulo, sub] = TITULOS[path] ?? ['UNSA • Admisión', ''];
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-7 flex items-center justify-between shrink-0 z-10 shadow-2xs">
      <div className="flex items-center space-x-3">
        <button onClick={onMenu} aria-label="Abrir menú" className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"><Menu className="w-5 h-5" /></button>
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">{titulo}</h1>
            <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-bold bg-rose-50 text-unsa-guinda border border-rose-200/70 rounded-md">DA • UNSA</span>
          </div>
          <p className="text-xs text-slate-500 hidden sm:block">{sub}</p>
        </div>
      </div>
      <div className="flex items-center space-x-2">
        {/* <Link href="/seleccion" className="inline-flex items-center space-x-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl border border-slate-200 transition-colors">
          <CheckSquare className="w-3.5 h-3.5 text-unsa-guinda" /><span className="hidden md:inline">Seleccionar Pabellones</span>
        </Link>
        <Link href="/refrigerio" className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-unsa-guinda hover:bg-unsa-guindaDark text-white text-xs font-semibold rounded-xl shadow-sm transition-colors">
          <FileText className="w-3.5 h-3.5 text-unsa-doradoLight" /><span>Lista Refrigerio</span>
        </Link> */}
        <div className="hidden lg:flex items-center pl-3 ml-1 border-l border-slate-200 space-x-2">
          <div className="text-right leading-tight">
            <p className="text-xs font-bold text-slate-900">{user?.nombre}</p>
            <p className="text-[10px] text-slate-500">{user?.rol}</p>
          </div>
          <button onClick={logout} aria-label="Cerrar sesión" title="Cerrar sesión" className="p-2 rounded-xl text-slate-600 hover:bg-slate-100"><LogOut className="w-4 h-4" /></button>
        </div>
      </div>
    </header>
  );
}
