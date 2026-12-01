'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AforoProvider, useAforo } from '@/context/AforoContext';
import { ToastProvider } from '@/context/ToastContext';
import { Header } from '@/components/Header';
import { Sidebar } from '@/components/Sidebar';
import { INTERFACES, INTERFAZ_POR_RUTA } from '@/lib/interfaces';

function Shell({ children }: { children: React.ReactNode }) {
  const [menu, setMenu] = useState(false);
  const { cargando, proceso, resumen, user } = useAforo();
  const pathname = usePathname();
  const router = useRouter();
  const interfaz = INTERFAZ_POR_RUTA[pathname];
  const puedeVer = (key: (typeof INTERFACES)[number]['key']) =>
    user?.rol === 'ADMIN' ||
    (user?.interfaces.includes(key) === true && user.permisos?.[key]?.ver === true);
  const permitido = pathname === '/usuarios'
    ? user?.rol === 'ADMIN'
    : !interfaz || puedeVer(interfaz);
  const primeraInterfazPermitida = INTERFACES.find(({ key }) => puedeVer(key));

  useEffect(() => {
    if (!cargando && !permitido && primeraInterfazPermitida) router.replace(primeraInterfazPermitida.href);
  }, [cargando, permitido, primeraInterfazPermitida, router]);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100">
      <Sidebar abierto={menu} onClose={() => setMenu(false)} />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header onMenu={() => setMenu(true)} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-7">
          <div className="max-w-7xl mx-auto">
            {cargando ? <p className="text-sm text-slate-500">Cargando datos…</p> : !permitido ? <p className="text-sm text-slate-500">No tienes permiso para ver esta interfaz.</p> : children}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <AforoProvider><Shell>{children}</Shell></AforoProvider>
    </ToastProvider>
  );
}
