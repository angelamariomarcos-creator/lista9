import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import BottomNav from "@/components/BottomNav";
import AccesoFamilia from "@/components/AccesoFamilia";
import NotificacionesSetup from "@/components/NotificacionesSetup";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Lista de la Compra 9.0",
  description: "App familiar de lista de la compra con Senior Rex",
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <BottomNav />
        <AccesoFamilia>
          <NotificacionesSetup />
          {children}
        </AccesoFamilia>
      </body>
    </html>
  );
}