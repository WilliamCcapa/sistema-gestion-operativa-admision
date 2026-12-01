'use client';
import { X } from 'lucide-react';

export function Modal({ titulo, onClose, children }: { titulo: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen p-4">
        <div onClick={onClose} className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" />
        <div className="relative bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden z-10">
          <div className="bg-unsa-guindaDark px-6 py-4 flex items-center justify-between text-white">
            <h3 className="text-base font-bold">{titulo}</h3>
            <button onClick={onClose} aria-label="Cerrar" className="p-1 text-rose-200 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
