'use client';
import { createContext, useCallback, useContext, useState } from 'react';

interface Toast { id: number; title: string; msg: string; error?: boolean }
const Ctx = createContext<(title: string, msg: string, error?: boolean) => void>(() => undefined);
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((title: string, msg: string, error = false) => {
    const id = Date.now() + Math.random();
    setItems((t) => [...t, { id, title, msg, error }]);
    setTimeout(() => setItems((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {items.map((t) => (
          <div key={t.id} className={`tab-content max-w-xs px-4 py-3 rounded-xl shadow-xl border text-xs ${t.error ? 'bg-rose-50 border-rose-300 text-rose-900' : 'bg-slate-900 border-slate-700 text-white'}`}>
            <p className="font-bold">{t.title}</p>
            <p className={t.error ? 'text-rose-800' : 'text-slate-300'}>{t.msg}</p>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
