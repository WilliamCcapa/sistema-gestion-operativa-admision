'use client';
import { FileDown, Printer } from 'lucide-react';
import { useAforo } from '@/context/AforoContext';
import { useToast } from '@/context/ToastContext';
import { Escudo } from '@/components/Escudo';
import { AREA_LABEL } from '@/lib/types';

export default function Refrigerio() {
  const { grupos, totalRaciones, proceso } = useAforo();
  const toast = useToast();

  function descargarWord() {
    const contenido = document.getElementById('printable-refrigerio')?.innerHTML ?? '';
    const html = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head><meta charset='utf-8'><title>Lista de Refrigerio UNSA</title>
<style>body{font-family:Arial,sans-serif;font-size:11pt}table{width:100%;border-collapse:collapse;margin-bottom:18px}th,td{border:1px solid #888;padding:6px 8px;text-align:left}th{background-color:#f2f2f2}h3,h4{color:#800020;margin:4px 0}</style>
</head><body>${contenido}</body></html>`;
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Lista_Refrigerio_Admision_UNSA.doc';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('Word generado', 'Se descargó Lista_Refrigerio_Admision_UNSA.doc');
  }

  return (
    <section className="tab-content space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold text-unsa-guinda uppercase tracking-widest">Paso 5 • Entregable Final</span>
          <h2 className="text-lg font-bold text-slate-900">Lista Oficial de Entrega de Refrigerio (Por Técnico Encargado)</h2>
          <p className="text-xs text-slate-500">Formato institucional UNSA: muestra arriba el nombre del <strong>Técnico Encargado</strong> y debajo la lista de <strong>Aulas y Controladores</strong> a su cargo.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button onClick={descargarWord} className="inline-flex items-center space-x-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"><FileDown className="w-4 h-4" /><span>Descargar Word (.doc)</span></button>
          <button onClick={() => window.print()} className="inline-flex items-center space-x-2 px-4 py-2.5 bg-unsa-guinda hover:bg-unsa-guindaDark text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"><Printer className="w-4 h-4 text-unsa-doradoLight" /><span>Imprimir / Guardar PDF</span></button>
        </div>
      </div>

      <div id="printable-refrigerio" className="bg-white p-6 sm:p-10 rounded-2xl border border-slate-200 shadow-sm max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b-2 border-unsa-guinda pb-4 gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-xl bg-unsa-guinda text-unsa-doradoLight flex items-center justify-center shrink-0 border-2 border-unsa-dorado"><Escudo className="w-7 h-7" relleno={false} /></div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-unsa-guinda">Universidad Nacional de San Agustín de Arequipa</p>
              <h3 className="font-serif text-base sm:text-lg font-bold text-slate-900">Dirección Universitaria de Admisión (DA)</h3>
              <p className="text-xs font-semibold text-slate-600">PADRÓN OFICIAL DE DISTRIBUCIÓN DE REFRIGERIOS — DÍA DEL EXAMEN</p>
            </div>
          </div>
          <div className="text-xs text-slate-600 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200 sm:text-right">
            <p><strong className="text-slate-800">Proceso:</strong> {proceso?.nombre}</p>
            <p><strong className="text-slate-800">Grupos Técnicos:</strong> {grupos.length} encargados</p>
            <p><strong className="text-slate-800">Total Refrigerios Campo:</strong> <span className="font-bold text-unsa-guinda">{totalRaciones}</span> raciones</p>
          </div>
        </div>

        <div className="space-y-6">
          {grupos.length === 0 && <p className="text-center text-xs text-slate-400 py-8">No hay pabellones seleccionados para generar la lista de refrigerio.</p>}
          {grupos.map((g) => (
            <div key={g.clave} className="page-break-card border border-slate-300 rounded-xl overflow-hidden">
              <div className="bg-unsa-crema px-5 py-3.5 border-b border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-unsa-guinda block">Técnico Encargado de Grupo #{g.numero}</span>
                  <h4 className="text-sm sm:text-base font-extrabold text-slate-900">{g.tecnico}</h4>
                  <p className="text-xs text-slate-600">{g.pabellon} • Área de {AREA_LABEL[g.area]}</p>
                </div>
                <div className="sm:text-right text-xs">
                  <span className="inline-block px-2.5 py-1 rounded-lg bg-unsa-guinda text-white font-bold">{1 + g.aulas.length} Refrigerios (1 Téc + {g.aulas.length} Ctrl)</span>
                  <p className="text-[10px] text-slate-500 mt-1">Firma Técnico: ______________________</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold uppercase text-[10px]">
                      <th className="py-2 px-4 w-12">N°</th><th className="py-2 px-4 w-36">Aula a Cargo</th><th className="py-2 px-4 w-28">Ubicación</th>
                      <th className="py-2 px-4">Controlador Asignado</th><th className="py-2 px-4 w-44 text-center">Firma Recepción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {g.aulas.map((a, i) => (
                      <tr key={a.id}>
                        <td className="py-2 px-4 font-semibold text-slate-600">{i + 1}</td>
                        <td className="py-2 px-4 font-bold text-slate-900">{a.codigo}</td>
                        <td className="py-2 px-4 text-slate-600">{a.pisoNombre}</td>
                        <td className="py-2 px-4 font-semibold text-slate-900">{a.controlador}</td>
                        <td className="py-2 px-4 text-center text-slate-400">______________________</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
