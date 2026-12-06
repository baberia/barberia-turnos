import type { Metadata, Viewport } from 'next';
import { Cinzel, Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const cinzel = Cinzel({
  variable: '--font-cinzel',
  subsets: ['latin'],
  weight: ['500', '600', '700'],
});

export const metadata: Metadata = {
  title: `${process.env.NEXT_PUBLIC_SHOP_NAME || 'Studio Barber'} — Fila Virtual y Turnos en Vivo`,
  description:
    'Atención personalizada sin esperas. Reserva tu turno en línea y sigue la fila de la barbería en tiempo real.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0F0F0F',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} ${cinzel.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#0F0F0F] font-sans text-white selection:bg-white selection:text-[#0F0F0F]">
        {children}
      </body>
    </html>
  );
}
