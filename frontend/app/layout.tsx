import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'UNSA • Dirección de Admisión - Sistema de Aforos, Personal y Refrigerio',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Merriweather:wght@700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="text-slate-800 antialiased selection:bg-unsa-guinda selection:text-white">{children}</body>
    </html>
  );
}
