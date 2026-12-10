'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, DoorOpen, Download, FileText, IdCard, Printer, UserRoundCheck } from 'lucide-react';
import { useAforo } from '@/context/AforoContext';
import { api, ApiError } from '@/lib/api';
import { AREA_LABEL, type PersonaT, type TipoPersonal } from '@/lib/types';
import { useToast } from '@/context/ToastContext';

const CARGO_POR_TIPO: Partial<Record<TipoPersonal, string>> = {
  GUARDERO: 'GUARDERO',
  GARRET: 'ENCARGADO DE GARRET',
  ARCOS: 'ENCARGADO DE ARCOS',
  ORIENTADOR_EXTERNO: 'ORIENTADOR EXTERNO',
  ORIENTADOR_INTERNO: 'ORIENTADOR INTERNO',
  DETECTOR_FACIAL: 'ENCARGADO DEL DETECTOR FACIAL',
  IMAGEN_TV: 'PERSONAL DE IMAGEN Y TV',
};

const EVENTO = {
  ingresoIngenierias: 'CALLE PAUCARPATA S/N (6:00 AM)',
  ingresoSociales: 'VIRGEN DEL PILAR S/N (6:00 AM)',
};

const LEGAL = [
  'La firma en la presente credencial certifica su participación en el desarrollo de',
  'la evaluación, por lo que deberá devolverla firmada, bajo su responsabilidad',
];

interface Credencial {
  id: string;
  nombre: string;
  dni?: string;
  tipo: 'TECNICO' | 'CONTROLADOR' | 'ADMINISTRATIVO';
  rolPrincipal: string;
  area: string;
  cargo1Label: string;
  cargo1Valor: string;
  cargo2Label: string;
  cargo2Valor: string;
  ingreso: string;
  coordinacion: string;
  ciclo: string;
  fecha: string;
  turno: string;
}

// Campos opcionales que puede traer la persona sorteada (si el backend los envía se usan, si no hay respaldo).
type PersonaExtra = PersonaT & {
  dni?: string;
  area?: string;
  cargo1?: string;
  cargo2?: string;
  coordinacion?: string;
};

function nombreAsignado(nombre: string) {
  return Boolean(nombre.trim()) && !/pendiente de sorteo/i.test(nombre);
}

function nombreClave(nombre: string) {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function obtenerIngresoPorArea(area: string) {
  return /social/i.test(area) ? EVENTO.ingresoSociales : EVENTO.ingresoIngenierias;
}

function formatearFechaExamen(fecha: string | null | undefined) {
  if (!fecha) return 'FECHA POR DEFINIR';
  const valor = new Date(fecha.length === 10 ? `${fecha}T12:00:00` : fecha);
  if (Number.isNaN(valor.getTime())) return 'FECHA POR DEFINIR';
  return valor
    .toLocaleDateString('es-PE', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
    .toUpperCase();
}

/* ───────────────────────── Diseño de la credencial (SVG) ─────────────────────────
   Una sola fuente de verdad: el mismo SVG se usa en pantalla, al imprimir y al
   exportar a Word (se convierte a PNG). Las imágenes (logo y sello) se incrustan
   como base64, porque un SVG cargado como <img> no puede leer archivos externos.
   Lienzo: 1940 x 620 (194 mm x 62 mm). Frente = 0..970, reverso = 970..1940. */

const V_CLARO = '#8dbf4d';
const V_MEDIO = '#5f9a2f';
const V_OSC = '#2f5a14';
const V_FONDO = '#f3f8ea';
const DORADO = '#c9a227';
const FUENTE = 'Arial, Helvetica, sans-serif';

interface Imagenes {
  logo: string;
  sello: string;
}
const IMG_RUTAS: Imagenes = { logo: '/LOGO_UNSA.png', sello: '/sello.jpg' };

function aDataUri(ruta: string): Promise<string> {
  return fetch(ruta)
    .then((r) => {
      if (!r.ok) throw new Error(`No se encontró ${ruta}`);
      return r.blob();
    })
    .then(
      (blob) =>
        new Promise<string>((resolve, reject) => {
          const fr = new FileReader();
          fr.onload = () => resolve(fr.result as string);
          fr.onerror = () => reject(fr.error);
          fr.readAsDataURL(blob);
        }),
    );
}

let cacheImagenes: Promise<Imagenes> | null = null;
function cargarImagenes(): Promise<Imagenes> {
  if (!cacheImagenes) {
    cacheImagenes = Promise.all([aDataUri(IMG_RUTAS.logo), aDataUri(IMG_RUTAS.sello)])
      .then(([logo, sello]) => ({ logo, sello }))
      .catch(() => {
        cacheImagenes = null;
        return IMG_RUTAS;
      });
  }
  return cacheImagenes;
}

function esc(texto: string) {
  return texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

// Reduce el tamaño de letra para que el texto no se salga del ancho disponible.
function ajustar(texto: string, base: number, anchoMax: number, factor: number) {
  const estimado = texto.length * factor * base;
  return estimado > anchoMax ? Math.floor((base * anchoMax) / estimado) : base;
}

function credencialSvg(c: Credencial, num: number, img: Imagenes = IMG_RUTAS) {
  const n = String(num).padStart(3, '0');
  const nombre = esc(c.nombre);
  const rol = esc(c.rolPrincipal);
  const gid = `gHead${num}`; // id único por credencial (varios SVG conviven en el mismo documento)
  const paleta = c.tipo === 'TECNICO'
    ? { claro: '#93c5fd', medio: '#2563eb', oscuro: '#1e3a8a' }
    : c.tipo === 'CONTROLADOR'
      ? { claro: '#86efac', medio: '#16a34a', oscuro: '#14532d' }
      : { claro: '#d1a4af', medio: '#800020', oscuro: '#5a0017' };
  const V_CLARO = paleta.claro;
  const V_MEDIO = paleta.medio;
  const V_OSC = paleta.oscuro;

  const fila = (y: number, etiqueta: string, valor: string) => `
    <text x="30" y="${y}" font-size="19" font-weight="bold" letter-spacing="1" fill="${V_MEDIO}">${esc(etiqueta)}</text>
    <text x="170" y="${y}" font-size="${ajustar(valor, 24, 570, 0.62)}" font-weight="bold" fill="#1a1a1a">${esc(valor)}</text>
    <line x1="30" y1="${y + 14}" x2="740" y2="${y + 14}" stroke="#e3ecd3" stroke-width="2"/>`;

  const cabecera = (alto: number) => `
    <rect width="970" height="${alto}" fill="url(#${gid})"/>
    <polygon points="700,0 970,0 970,${alto} 620,${alto}" fill="#fff" opacity="0.07"/>
    <rect x="0" y="${alto}" width="970" height="6" fill="${DORADO}"/>`;

  const insignia = (y: number) => `
    <rect x="816" y="${y}" width="130" height="48" rx="24" fill="${DORADO}"/>
    <text x="881" y="${y + 33}" text-anchor="middle" font-size="26" font-weight="bold" fill="#3a2e00">N° ${n}</text>`;

  const pie = (texto: string) => `
    <rect y="560" width="970" height="60" fill="url(#${gid})"/>
    <rect y="560" width="970" height="4" fill="${DORADO}"/>
    <text x="485" y="599" text-anchor="middle" font-size="21" font-weight="bold" letter-spacing="1.5" fill="#fff">${esc(texto)}</text>`;

  const frente = `
  <image href="${img.logo}" x="520" y="250" width="320" height="300" opacity="0.06" preserveAspectRatio="xMidYMid meet"/>
  ${cabecera(128)}
  <rect x="24" y="14" width="124" height="100" rx="12" fill="#fff"/>
  <image href="${img.logo}" x="32" y="18" width="108" height="92" preserveAspectRatio="xMidYMid meet"/>
  <text x="168" y="48" font-size="17" font-weight="bold" letter-spacing="2" fill="#dcebc4">UNIVERSIDAD NACIONAL DE SAN AGUSTÍN</text>
  <text x="168" y="84" font-size="27" font-weight="bold" fill="#fff">EVALUACIÓN DE CONOCIMIENTOS</text>
  <text x="168" y="113" font-size="22" font-weight="bold" fill="#f1dc8a">PROCESO ${esc(c.ciclo)}</text>
  ${insignia(40)}

  <rect x="24" y="156" width="922" height="84" rx="14" fill="${V_FONDO}" stroke="${V_CLARO}" stroke-width="2"/>
  <text x="485" y="214" text-anchor="middle" font-size="${ajustar(c.rolPrincipal, 44, 860, 0.72)}" font-weight="bold" fill="${V_OSC}">${rol}</text>

  <text x="485" y="287" text-anchor="middle" font-size="${ajustar(c.nombre, 32, 900, 0.7)}" font-weight="bold" fill="#111">${nombre}</text>
  <line x1="330" y1="304" x2="640" y2="304" stroke="${DORADO}" stroke-width="3"/>

  ${fila(360, 'ÁREA', c.area)}
  ${fila(404, c.cargo1Label, c.cargo1Valor)}
  ${fila(448, c.cargo2Label, c.cargo2Valor)}
  ${fila(492, 'INGRESO', c.ingreso)}

  <image href="${img.sello}" x="772" y="330" width="170" height="200" preserveAspectRatio="xMidYMid meet"/>
  ${pie(`${c.fecha} · TURNO ${c.turno}`)}`;

  const reverso = `
  <g transform="translate(970,0)">
    ${cabecera(134)}
    <text x="30" y="52" font-size="30" font-weight="bold" fill="#fff">${esc(c.fecha)}</text>
    <text x="30" y="90" font-size="${ajustar(`COORDINACIÓN: ${c.coordinacion}`, 23, 760, 0.62)}" font-weight="bold" fill="#dcebc4">${esc(`COORDINACIÓN: ${c.coordinacion}`)}</text>
    <text x="30" y="118" font-size="20" font-weight="bold" letter-spacing="1" fill="#f1dc8a">${esc(`TURNO: ${c.turno}`)}</text>
    ${insignia(22)}

    <rect x="30" y="168" width="910" height="92" rx="12" fill="${V_FONDO}" stroke="${V_CLARO}" stroke-width="1.5"/>
    <text x="485" y="205" text-anchor="middle" font-size="${ajustar(LEGAL[0], 21, 870, 0.5)}" fill="#2b2b2b">${esc(LEGAL[0])}</text>
    <text x="485" y="238" text-anchor="middle" font-size="${ajustar(LEGAL[1], 21, 870, 0.5)}" fill="#2b2b2b">${esc(LEGAL[1])}</text>

    <text x="485" y="365" text-anchor="middle" font-size="15" letter-spacing="4" fill="#9aa59a">FIRMA</text>
    <line x1="200" y1="385" x2="770" y2="385" stroke="#222" stroke-width="2"/>
    <text x="485" y="425" text-anchor="middle" font-size="${ajustar(c.nombre, 28, 840, 0.68)}" font-weight="bold" fill="#111">${nombre}</text>
    ${c.dni ? `<text x="485" y="465" text-anchor="middle" font-size="26" font-weight="bold" fill="${V_MEDIO}">DNI: ${esc(c.dni)}</text>` : ''}
    ${pie('UNSA · DIRECCIÓN DE ADMISIÓN')}
  </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1940 620" width="1940" height="620" font-family="${FUENTE}">
  <defs>
    <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${V_OSC}"/><stop offset="1" stop-color="${V_MEDIO}"/>
    </linearGradient>
    <clipPath id="recorte${num}"><rect width="1940" height="620" rx="16"/></clipPath>
  </defs>
  <g clip-path="url(#recorte${num})">
    <rect width="1940" height="620" fill="#ffffff"/>
    ${frente}
    ${reverso}
  </g>
  <line x1="970" y1="0" x2="970" y2="620" stroke="#8a998a" stroke-width="2" stroke-dasharray="10 8"/>
  <rect x="1" y="1" width="1938" height="618" rx="16" fill="none" stroke="#9db58a" stroke-width="2"/>
</svg>`;
}

async function svgAPng(svg: string, ancho: number, alto: number, escala = 2): Promise<Uint8Array> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    img.width = ancho;
    img.height = alto;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('No se pudo renderizar la credencial'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = ancho * escala;
    canvas.height = alto * escala;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas no disponible');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('No se pudo generar la imagen');
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

const ESTILO_CREDENCIALES = `
.credencial-hoja{display:flex;flex-direction:column;align-items:center;gap:18px}
.credencial-svg{width:100%;max-width:980px;background:#fff;border-radius:10px;box-shadow:0 4px 14px rgba(15,23,42,.12)}
.credencial-svg svg{display:block;width:100%;height:auto}
@media print{
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  @page{size:A4 portrait;margin:8mm}
  body *{visibility:hidden}
  #printable-credenciales,#printable-credenciales *{visibility:visible}
  #printable-credenciales{position:absolute;left:0;top:0;width:100%;padding:0!important;background:#fff!important}
  .credencial-hoja{display:block}
  .credencial-svg{width:194mm;height:62mm;max-width:none;margin:0 0 4mm;border-radius:0;box-shadow:none;break-inside:avoid;page-break-inside:avoid}
  .credencial-svg svg{width:194mm;height:62mm}
}`;

export default function Asignacion() {
  const { grupos, renombrar, puede, d, proceso } = useAforo();
  const toast = useToast();
  const [personalSorteado, setPersonalSorteado] = useState<PersonaT[]>([]);
  const [cargandoPersonal, setCargandoPersonal] = useState(true);
  const [errorPersonal, setErrorPersonal] = useState(false);
  const [intentoCarga, setIntentoCarga] = useState(0);
  const [generandoWord, setGenerandoWord] = useState(false);
  const [imagenes, setImagenes] = useState<Imagenes>(IMG_RUTAS);
  const puedeEditar = puede('ASIGNACION', 'editar');
  const [abiertos, setAbiertos] = useState<number[]>([]);
  const ingenierias = grupos.filter((grupo) => grupo.area === 'INGENIERIAS');
  const sociales = grupos.filter((grupo) => grupo.area === 'SOCIALES');
  const listaPabellones = (items: typeof grupos) => [...new Map(items.map((grupo) => [grupo.pabellonId, grupo])).values()];

  useEffect(() => {
    cargarImagenes().then(setImagenes);
  }, []);

  useEffect(() => {
    if (!proceso?.id) {
      setPersonalSorteado([]);
      setCargandoPersonal(false);
      return;
    }
    let vigente = true;
    setPersonalSorteado([]);
    setCargandoPersonal(true);
    setErrorPersonal(false);
    api<PersonaT[]>(`/personas?procesoId=${proceso.id}`)
      .then((personas) => { if (vigente) setPersonalSorteado(personas); })
      .catch((error: unknown) => {
        if (!vigente) return;
        setErrorPersonal(true);
        if (!(error instanceof ApiError && error.status === 401)) {
          toast('No se pudo cargar el personal', error instanceof Error ? error.message : 'Error inesperado', true);
        }
      })
      .finally(() => { if (vigente) setCargandoPersonal(false); });
    return () => { vigente = false; };
  }, [proceso?.id, intentoCarga, toast]);

  const cicloCredencial = proceso?.nombre?.trim() || 'PROCESO DE ADMISIÓN';
  const fechaCredencial = formatearFechaExamen(proceso?.fechaExamen);
  const turnoCredencial = proceso?.turno?.trim().toUpperCase() || 'MAÑANA';

  const credencialesAsignadas: Credencial[] = grupos.flatMap((grupo) => {
    const asignadas: Credencial[] = [];
    const areaTexto = AREA_LABEL[grupo.area];
    const dniPorNombre = new Map(
      (personalSorteado as PersonaExtra[])
        .filter((persona) => persona.seleccionado)
        .map((persona) => [
          nombreClave(`${persona.apellidos}, ${persona.nombres}`),
          persona.dni,
        ]),
    );
    if (nombreAsignado(grupo.tecnico)) {
      asignadas.push({
        id: `tecnico-${grupo.clave}`,
        nombre: grupo.tecnico.trim(),
        dni: dniPorNombre.get(nombreClave(grupo.tecnico)),
        tipo: 'TECNICO',
        rolPrincipal: 'TÉCNICO ENCARGADO',
        area: areaTexto,
        cargo1Label: 'PABELLÓN',
        cargo1Valor: grupo.pabellon,
        cargo2Label: 'AULAS',
        cargo2Valor: `${grupo.aulas.length} AULAS A CARGO`,
        ingreso: obtenerIngresoPorArea(areaTexto),
        coordinacion: grupo.pabellon,
        ciclo: cicloCredencial,
        fecha: fechaCredencial,
        turno: turnoCredencial,
      });
    }
    grupo.aulas.forEach((aula) => {
      if (nombreAsignado(aula.controlador)) {
        asignadas.push({
          id: `controlador-${aula.id}`,
          nombre: aula.controlador.trim(),
          dni: dniPorNombre.get(nombreClave(aula.controlador)),
          tipo: 'CONTROLADOR',
          rolPrincipal: 'CONTROLADOR DE AULA',
          area: areaTexto,
          cargo1Label: 'PABELLÓN',
          cargo1Valor: grupo.pabellon,
          cargo2Label: 'AULA',
          cargo2Valor: `${aula.codigo} · ${aula.pisoNombre}`,
          ingreso: obtenerIngresoPorArea(areaTexto),
          coordinacion: grupo.pabellon,
          ciclo: cicloCredencial,
          fecha: fechaCredencial,
          turno: turnoCredencial,
        });
      }
    });
    return asignadas;
  });

  const credencialesAdicionales: Credencial[] = (personalSorteado as PersonaExtra[])
    .filter((persona) => persona.seleccionado && persona.tipo !== 'CONTROLADOR' && persona.tipo !== 'TECNICO')
    .map((persona) => {
      const cargoTexto = CARGO_POR_TIPO[persona.tipo] ?? persona.tipo;
      const areaRaw = persona.area ?? 'INGENIERIAS';
      const areaTexto = (AREA_LABEL as Record<string, string>)[areaRaw] ?? areaRaw;
      return {
        id: `personal-${persona.id}`,
        nombre: `${persona.apellidos} ${persona.nombres}`.trim(),
        dni: persona.dni,
        tipo: 'ADMINISTRATIVO',
        rolPrincipal: 'APOYO ADMINISTRATIVO',
        area: areaTexto,
        cargo1Label: 'CARGO 1',
        cargo1Valor: persona.cargo1 ?? cargoTexto,
        cargo2Label: 'CARGO 2',
        cargo2Valor: persona.cargo2 ?? persona.cargo1 ?? cargoTexto,
        ingreso: obtenerIngresoPorArea(areaTexto),
        coordinacion: persona.coordinacion ?? 'COORDINACIÓN GENERAL',
        ciclo: cicloCredencial,
        fecha: fechaCredencial,
        turno: turnoCredencial,
      };
    });

  const credenciales = [...credencialesAsignadas, ...credencialesAdicionales];
  const nombresPendientes = grupos.reduce(
    (total, grupo) => total + Number(!nombreAsignado(grupo.tecnico)) + grupo.aulas.filter((aula) => !nombreAsignado(aula.controlador)).length,
    0,
  );

  // Genera un .docx real (4 credenciales por hoja A4) con cada credencial como imagen idéntica al diseño en pantalla.
  async function descargarWord() {
    if (generandoWord || credenciales.length === 0) return;
    setGenerandoWord(true);
    try {
      const { Document, Packer, Paragraph, ImageRun } = await import('docx');
      const imgs = await cargarImagenes();
      const parrafos: InstanceType<typeof Paragraph>[] = [];
      for (let i = 0; i < credenciales.length; i++) {
        const data = await svgAPng(credencialSvg(credenciales[i], i + 1, imgs), 1940, 620, 2);
        parrafos.push(new Paragraph({
          spacing: { before: 0, after: 100 },
          children: [new ImageRun({ type: 'png', data, transformation: { width: 733, height: 234 } })],
        }));
      }
      const documento = new Document({
        creator: 'UNSA - Dirección de Admisión',
        title: 'Credenciales de personal UNSA',
        sections: [{
          properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 454, bottom: 454, left: 454, right: 454 } } },
          children: parrafos,
        }],
      });
      const blob = await Packer.toBlob(documento);
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = 'Credenciales_Personal_UNSA.docx';
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Word generado', 'Se descargó Credenciales_Personal_UNSA.docx');
    } catch (error) {
      toast('No se pudo generar el Word', error instanceof Error ? error.message : 'Error inesperado', true);
    } finally {
      setGenerandoWord(false);
    }
  }

  function alternar(pabellonId: number) {
    setAbiertos((actuales) => actuales.includes(pabellonId)
      ? actuales.filter((id) => id !== pabellonId)
      : [...actuales, pabellonId]);
  }

  const Area = ({ items, nombre, tono }: { items: typeof grupos; nombre: string; tono: string }) => (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
      <div className={`px-5 py-3.5 text-white ${tono}`}>
        <h3 className="text-sm font-bold">{nombre}</h3>
        <p className="text-[10px] text-white/75 mt-1">{listaPabellones(items).length} pabellones · {items.reduce((total, grupo) => total + grupo.aulas.length, 0)} aulas</p>
      </div>
      {items.length === 0 ? (
        <p className="p-6 text-center text-xs text-slate-400">No hay aulas asignadas en esta área.</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {listaPabellones(items).map((pabellon) => {
            const gruposPabellon = items.filter((grupo) => grupo.pabellonId === pabellon.pabellonId);
            const abierto = abiertos.includes(pabellon.pabellonId);
            const totalAulas = gruposPabellon.reduce((total, grupo) => total + grupo.aulas.length, 0);
            return (
              <div key={pabellon.pabellonId}>
                <button type="button" onClick={() => alternar(pabellon.pabellonId)} aria-expanded={abierto}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50">
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900">{pabellon.pabellon}</span>
                    <span className="block text-[10px] text-slate-500 mt-1">{AREA_LABEL[pabellon.area]} · {totalAulas} aulas · {gruposPabellon.length} técnicos</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0 text-[10px] font-semibold text-slate-500">
                    Ver asignación <ChevronDown className={`w-4 h-4 transition-transform ${abierto ? 'rotate-180' : ''}`} />
                  </span>
                </button>
                {abierto && (
                  <div className="px-4 pb-4 space-y-3">
                    {gruposPabellon.map((grupo) => (
                      <div key={grupo.clave} className="rounded-xl border border-slate-200 overflow-hidden">
                        <div className="p-3 bg-rose-50 border-b border-rose-100">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-[10px] font-bold text-unsa-guinda uppercase">Técnico #{grupo.numero} · {grupo.aulas.length} aulas</span>
                            <UserRoundCheck className="w-4 h-4 text-unsa-guinda" />
                          </div>
                          <label className="text-[10px] font-semibold text-slate-600">Técnico encargado
                            <input key={`${grupo.clave}-${grupo.tecnico}`} defaultValue={grupo.tecnico} disabled={!puedeEditar} maxLength={120}
                              onBlur={(e) => { if (e.target.value.trim() !== grupo.tecnico) renombrar(grupo.clave, e.target.value); }}
                              className="mt-1 w-full px-3 py-2 rounded-lg bg-white border border-rose-200 text-xs font-semibold text-slate-800 disabled:bg-slate-100" />
                          </label>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {grupo.aulas.map((aula) => (
                            <div key={aula.id} className="px-3 py-2.5 grid grid-cols-[minmax(100px,1fr)_minmax(150px,1.3fr)] gap-3 items-center">
                              <span className="text-[11px]">
                                <span className="block font-bold text-slate-900"><DoorOpen className="w-3 h-3 inline mr-1 text-slate-400" />{aula.codigo}</span>
                                <span className="block text-[10px] text-slate-500 mt-0.5">{aula.pisoNombre} · {aula.aforo} postulantes</span>
                              </span>
                              <label className="text-[9px] text-slate-500">Controlador
                                <input key={`${aula.ctrlClave}-${aula.controlador}`} defaultValue={aula.controlador} disabled={!puedeEditar} maxLength={120} aria-label={`Controlador de ${aula.codigo}`}
                                  onBlur={(e) => { if (e.target.value.trim() !== aula.controlador) renombrar(aula.ctrlClave, e.target.value); }}
                                  className="mt-1 w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-medium text-slate-800 disabled:bg-slate-100" />
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <section className="tab-content space-y-5">
      <style>{ESTILO_CREDENCIALES}</style>
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold text-unsa-guinda uppercase tracking-widest">Paso 6 • Asignación por proceso</span>
          <h2 className="text-lg font-bold text-slate-900">Técnicos y controladores por aula</h2>
          <p className="text-xs text-slate-500">Abre cada pabellón para revisar y editar el equipo, igual que en la selección de aulas.</p>
        </div>
        {d.faltantes === 0 && (
          <Link href="/refrigerio" className="px-4 py-2.5 bg-unsa-guinda hover:bg-unsa-guindaDark text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center space-x-2 shrink-0">
            <FileText className="w-4 h-4 text-unsa-doradoLight" /><span>Generar Lista de Refrigerio</span>
          </Link>
        )}
      </div>

      {d.faltantes > 0 ? (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6">
          <h3 className="text-sm font-bold text-amber-950">Aún no se puede registrar la asignación</h3>
          <p className="text-xs text-amber-900 mt-1">Faltan {d.faltantes.toLocaleString('es-PE')} cupos para cubrir a todos los postulantes. Completa la selección de pabellones y aulas primero.</p>
          <Link href="/seleccion" className="inline-flex mt-4 px-4 py-2 rounded-lg bg-unsa-guinda text-white text-xs font-semibold">Ir a Selección de Aulas</Link>
        </div>
      ) : grupos.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center">
          <p className="text-sm font-semibold text-slate-800">No hay aulas seleccionadas para asignar</p>
          <p className="text-xs text-slate-500 mt-1">Selecciona las aulas necesarias para el proceso y vuelve aquí.</p>
          <Link href="/seleccion" className="inline-flex mt-4 px-4 py-2 rounded-lg bg-unsa-guinda text-white text-xs font-semibold">Seleccionar aulas</Link>
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-blue-950">Personal seleccionado mediante sorteo</p>
              <p className="text-[11px] text-blue-800 mt-1">Registra la lista amplia de candidatos y realiza el sorteo en Registro de Personal. Los resultados se asignan una sola vez.</p>
            </div>
            <Link href="/personas" className="px-3.5 py-2 rounded-lg bg-white border border-blue-200 text-blue-900 text-xs font-bold whitespace-nowrap">Ir al sorteo de personal</Link>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Area items={ingenierias} nombre="Área de Ingenierías" tono="bg-blue-950" />
            <Area items={sociales} nombre="Área de Sociales" tono="bg-unsa-guindaDark" />
          </div>
          <section className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-bold text-unsa-guinda uppercase tracking-widest">Credenciales del proceso</span>
                <h3 className="text-base font-bold text-slate-900 mt-1">Credenciales para todo el personal asignado</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {cargandoPersonal
                    ? 'Cargando personal sorteado…'
                    : `${credenciales.length} credenciales listas para descargar o imprimir`}
                  {!cargandoPersonal && nombresPendientes > 0 && ` · ${nombresPendientes} asignaciones sin nombre se omiten`}.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={descargarWord} disabled={credenciales.length === 0 || cargandoPersonal || errorPersonal || generandoWord}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-xs font-semibold transition-colors">
                  <Download className="w-4 h-4" />{generandoWord ? 'Generando…' : 'Descargar Word'}
                </button>
                <button type="button" onClick={() => window.print()} disabled={credenciales.length === 0 || cargandoPersonal || errorPersonal}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-unsa-guinda hover:bg-unsa-guindaDark disabled:bg-slate-300 text-white text-xs font-semibold transition-colors">
                  <Printer className="w-4 h-4" />Imprimir / Guardar PDF
                </button>
              </div>
            </div>
            {errorPersonal && (
              <div className="px-5 py-3 bg-rose-50 border-b border-rose-100 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-rose-800">No se pudo cargar el personal sorteado; vuelve a intentarlo para evitar credenciales incompletas.</p>
                <button type="button" onClick={() => setIntentoCarga((actual) => actual + 1)} className="text-xs font-bold text-rose-900 underline">Reintentar</button>
              </div>
            )}
            <div id="printable-credenciales" className="p-5 sm:p-8 bg-slate-50/60">
              {cargandoPersonal ? (
                <p className="py-8 text-center text-xs text-slate-500">Cargando la lista de personal seleccionado…</p>
              ) : credenciales.length === 0 ? (
                <div className="py-8 text-center">
                  <IdCard className="w-8 h-8 mx-auto text-slate-300" />
                  <p className="text-sm font-semibold text-slate-700 mt-2">Aún no hay personal asignado para generar credenciales</p>
                  <p className="text-xs text-slate-500 mt-1">Completa los sorteos y asignaciones de personal primero.</p>
                </div>
              ) : (
                <div className="credencial-hoja">
                  {credenciales.map((c, i) => (
                    <div
                      key={c.id}
                      className="credencial-svg"
                      role="img"
                      aria-label={`Credencial ${i + 1}: ${c.nombre}, ${c.rolPrincipal}`}
                      dangerouslySetInnerHTML={{ __html: credencialSvg(c, i + 1, imagenes) }}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </section>
  );
}