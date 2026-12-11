import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'ASTRALIS · Obsidian Universe PKM & Context Orchestrator',
  description:
    'Sistema Operacional de Conhecimento Pessoal (PKM) 100% Open Source com Filtro Gatekeeper, Ciclo de Vida em 3 Estágios, Injeção Cirúrgica MCP e Mapa Estelar 3D.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="h-full bg-[#07090d] text-[#e8edf5] font-sans selection:bg-sky-500/30 selection:text-sky-100">
        {children}
      </body>
    </html>
  );
}
