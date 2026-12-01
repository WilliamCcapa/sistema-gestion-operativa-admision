
'use client';

import { useState, type FormEvent, type KeyboardEvent } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  TriangleAlert,
  ArrowRight,
  Building2,
  Fingerprint,
} from 'lucide-react';
import { Public_Sans, Source_Serif_4 } from 'next/font/google';
import { api } from '@/lib/api';

const serif = Source_Serif_4({
  subsets: ['latin'],
  weight: ['600', '700'],
  display: 'swap',
});

const sans = Public_Sans({
  subsets: ['latin'],
  display: 'swap',
});

const inputClass = `
  h-[54px] w-full rounded-xl
  border border-slate-200 bg-slate-50
  text-sm text-slate-800 outline-none
  transition-all duration-200
  placeholder:text-slate-400
  hover:border-slate-300
  focus:border-[#17456B]
  focus:bg-white
  focus:ring-4 focus:ring-[#17456B]/10
  aria-[invalid=true]:border-rose-500
`;

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ver, setVer] = useState(false);
  const [mayusculas, setMayusculas] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (enviando) return;

    setError('');
    setEnviando(true);

    try {
      await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      router.replace('/dashboard');
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar sesión. Verifica tus credenciales.'
      );

      setEnviando(false);
    }
  }

  function detectarMayusculas(
    e: KeyboardEvent<HTMLInputElement>
  ) {
    setMayusculas(e.getModifierState('CapsLock'));
  }

  return (
    <main
      className={`${sans.className} min-h-screen bg-[#F4F6F9] lg:grid lg:grid-cols-[1.08fr_0.92fr]`}
    >
      {/* ==================================================
          PANEL INSTITUCIONAL
      ================================================== */}
      <section className="relative hidden min-h-screen overflow-hidden bg-[#102F4A] lg:flex">

        <Image
          src="/fondo.jpg"
          alt="Campus de la Universidad Nacional de San Agustín"
          fill
          priority
          sizes="(min-width: 1024px) 54vw, 100vw"
          className="object-cover object-center"
        />

        {/* Degradado institucional */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#102F4A]/90 via-[#17456B]/65 to-[#510B20]/90" />

        <div className="absolute inset-0 bg-gradient-to-t from-[#300510]/95 via-transparent to-[#102F4A]/30" />

        {/* Decoración */}
        <div className="absolute -right-48 top-20 h-[550px] w-[550px] rounded-full border border-white/[0.09]" />
        <div className="absolute -right-28 top-40 h-[400px] w-[400px] rounded-full border border-white/[0.09]" />
        <div className="absolute -right-10 top-60 h-[250px] w-[250px] rounded-full border border-white/[0.09]" />

        <div className="relative z-10 flex min-h-screen w-full flex-col justify-between p-12 xl:p-16">

          {/* LOGOTIPO */}
          <div>
            <div className="inline-flex rounded-2xl bg-white px-5 py-3 shadow-2xl shadow-black/20">
              <Image
                src="/LOGO_UNSA.png"
                alt="Universidad Nacional de San Agustín"
                width={1519}
                height={504}
                priority
                className="h-auto w-56 xl:w-64"
              />
            </div>

            <div className="mt-9 flex items-center gap-3">
              <div className="h-[3px] w-10 rounded-full bg-[#D4B15F]" />

              <span className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#E5CD94]">
                Plataforma institucional
              </span>
            </div>
          </div>

          {/* PRESENTACIÓN */}
          <div className="max-w-[600px] pb-8">

            

            <h1
              className={`${serif.className} text-5xl font-bold leading-[1.13] tracking-tight text-white xl:text-6xl`}
            >
              Sistema de
              <span className="block text-[#E5CD94]">
                Gestión Operativa
              </span>
              <span className="block">
                de Admisión
              </span>
            </h1>

            <p className="mt-7 max-w-[470px] text-[15px] leading-7 text-white/75">
              Plataforma integral para la planificación,
              organización y gestión de los recursos
              operativos de los procesos de admisión.
            </p>

            {/* Indicadores institucionales */}
            <div className="mt-10 flex flex-wrap gap-3">

              <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-4 py-2 backdrop-blur-sm">
                <ShieldCheck size={15} className="text-[#E5CD94]" />
                <span className="text-[11px] font-medium text-white/85">
                  Gestión institucional
                </span>
              </div>

              <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-4 py-2 backdrop-blur-sm">
                <Fingerprint size={15} className="text-[#E5CD94]" />
                <span className="text-[11px] font-medium text-white/85">
                  Acceso seguro
                </span>
              </div>

            </div>
          </div>

          {/* PIE DEL PANEL */}
          <div className="flex items-center justify-between border-t border-white/15 pt-6">
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-white/80">
                DIRECCIÓN DE ADMISIÓN
              </p>
              <p className="mt-1 text-[10px] text-white/50">
                Universidad Nacional de San Agustín de Arequipa
              </p>
            </div>

            <span className="text-[11px] text-white/50">
              UNSA © 2026
            </span>
          </div>
        </div>
      </section>

      {/* ==================================================
          PANEL DE LOGIN
      ================================================== */}
      <section className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-[#F7F8FA] px-5 py-10 sm:px-10 lg:bg-white lg:px-12 xl:px-20">

        {/* Decoración de fondo */}
        <div className="pointer-events-none absolute -right-36 -top-36 h-[420px] w-[420px] rounded-full bg-[#17456B]/[0.035] blur-3xl" />

        <div className="pointer-events-none absolute -bottom-36 -left-36 h-[420px] w-[420px] rounded-full bg-[#760D2D]/[0.035] blur-3xl" />

        {/* CABECERA MÓVIL */}
        <div className="relative mb-10 flex justify-center lg:hidden">
          <div className="rounded-xl bg-white px-4 py-3 shadow-sm">
            <Image
              src="/LOGO_UNSA.png"
              alt="Universidad Nacional de San Agustín"
              width={1519}
              height={504}
              priority
              className="h-auto w-48"
            />
          </div>
        </div>

        {/* FORMULARIO */}
        <div className="relative mx-auto w-full max-w-[430px]">

          {/* ICONO */}
          <div className="mb-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#17456B]/[0.08] text-[#17456B]">
            <LockKeyhole size={25} strokeWidth={1.7} />
          </div>

          {/* TÍTULO */}
          <div className="mb-9">

            <div className="mb-3 flex items-center gap-2">
              <div className="h-[2px] w-7 rounded-full bg-[#C6A04A]" />

              <span className="text-[10px] font-bold uppercase tracking-[0.23em] text-[#17456B]">
                Acceso al sistema
              </span>
            </div>

            <h2
              className={`${serif.className} text-[38px] font-bold leading-tight tracking-tight text-[#172536]`}
            >
              Bienvenido
            </h2>

            <p className="mt-3 text-[14px] leading-6 text-slate-500">
              Ingresa tus credenciales institucionales
              para continuar con la gestión operativa.
            </p>
          </div>

          <form
            onSubmit={entrar}
            aria-busy={enviando}
            className="space-y-6"
          >

            {/* CORREO */}
            <div>
              <label
                htmlFor="email"
                className="mb-2.5 block text-[13px] font-semibold text-slate-700"
              >
                Correo institucional
              </label>

              <div className="group relative">

                <Mail
                  size={19}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-[#17456B]"
                />

                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  autoFocus
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@unsa.edu.pe"
                  aria-invalid={!!error}
                  aria-describedby={error ? 'login-error' : undefined}
                  className={`${inputClass} pl-12 pr-4`}
                />
              </div>
            </div>

            {/* CONTRASEÑA */}
            <div>
              <label
                htmlFor="password"
                className="mb-2.5 block text-[13px] font-semibold text-slate-700"
              >
                Contraseña
              </label>

              <div className="group relative">

                <LockKeyhole
                  size={19}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-[#17456B]"
                />

                <input
                  id="password"
                  type={ver ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={detectarMayusculas}
                  onKeyDown={detectarMayusculas}
                  onBlur={() => setMayusculas(false)}
                  placeholder="Ingresa tu contraseña"
                  aria-invalid={!!error}
                  aria-describedby={error ? 'login-error' : undefined}
                  className={`${inputClass} pl-12 pr-12`}
                />

                <button
                  type="button"
                  onClick={() => setVer(!ver)}
                  aria-label={
                    ver ? 'Ocultar contraseña' : 'Mostrar contraseña'
                  }
                  aria-pressed={ver}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-[#17456B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#17456B]"
                >
                  {ver ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>

              {mayusculas && (
                <p className="mt-2 flex items-center gap-2 text-xs font-medium text-amber-700">
                  <TriangleAlert size={15} />
                  Tienes activadas las mayúsculas.
                </p>
              )}
            </div>

            {/* ERROR */}
            <div aria-live="polite">
              {error && (
                <div
                  id="login-error"
                  role="alert"
                  className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-[13px] leading-5 text-rose-800"
                >
                  <TriangleAlert
                    size={18}
                    className="mt-0.5 shrink-0 text-rose-600"
                  />

                  <span>{error}</span>
                </div>
              )}
            </div>

            {/* BOTÓN DE ACCESO */}
            <button
              type="submit"
              disabled={enviando}
              className="group flex h-[54px] w-full items-center justify-center gap-3 rounded-xl bg-[#760D2D] px-5 text-[14px] font-bold tracking-wide text-white shadow-lg shadow-[#760D2D]/15 transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#5C0923] hover:shadow-xl hover:shadow-[#760D2D]/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#760D2D]/20 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {enviando ? (
                <>
                  <Loader2 size={19} className="animate-spin" />
                  Verificando credenciales...
                </>
              ) : (
                <>
                  Ingresar al sistema

                  <ArrowRight
                    size={19}
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  />
                </>
              )}
            </button>
          </form>

          {/* SEGURIDAD */}
          <div className="mt-9 border-t border-slate-200 pt-7">

            <div className="flex items-start gap-3">

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#17456B]/[0.08] text-[#17456B]">
                <ShieldCheck size={20} />
              </div>

              <div>
                <p className="text-[12px] font-bold text-slate-700">
                  Acceso seguro y restringido
                </p>

                <p className="mt-1 text-[11px] leading-5 text-slate-500">
                  Plataforma exclusiva para personal autorizado.
                  Los módulos disponibles dependerán de los permisos
                  asignados a tu cuenta.
                </p>
              </div>
            </div>
          </div>

          {/* PIE MÓVIL */}
          <div className="mt-10 text-center lg:hidden">
            <p className="text-[11px] font-semibold text-[#17456B]">
              DIRECCIÓN DE ADMISIÓN
            </p>

            <p className="mt-1 text-[10px] text-slate-400">
              Universidad Nacional de San Agustín de Arequipa · © 2026
            </p>
          </div>
        </div>

        {/* PIE ESCRITORIO */}
        <div className="absolute bottom-5 left-0 hidden w-full text-center lg:block">
          <p className="text-[10px] tracking-wide text-slate-400">
            Sistema de Gestión Operativa de Admisión · UNSA
          </p>
        </div>
      </section>
    </main>
  );
}
