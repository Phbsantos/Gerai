import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Equitar Therapies — Evolução de Hipoterapia",
  description:
    "Simulação local do módulo de Evoluções com digitação por voz, refinamento por IA e exportação mensal em .docx.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="font-sans bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
