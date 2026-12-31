import type { Metadata, Viewport } from "next";
import { Baloo_2, Figtree } from "next/font/google";
import "./globals.css";
import AccesoFamilia from "@/components/AccesoFamilia";
import NavInferior from "@/components/NavInferior";
import PanelCesta from "@/components/PanelCesta";
import NotificacionesSetup from "@/components/NotificacionesSetup";
import SinCobertura from "@/components/SinCobertura";

const baloo = Baloo_2({ variable: "--font-baloo", subsets: ["latin"] });
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "La Lista 9.0",
  description: "La lista de la compra de la familia, con Senior Rex al mando",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "La Lista" },
};

export const viewport: Viewport = {
  themeColor: "#3F7A2E",
  viewportFit: "cover",
};

/** Antes que nada: apunta si es un Android y, si algo falla al arrancar, qué ha sido. */
const ARRANQUE = `(function(){var h=document.documentElement;if(/Android/.test(navigator.userAgent))h.dataset.android="";
addEventListener("error",function(e){var t=e.target,m=t&&t.src?"no carga "+String(t.src).split("/").pop():e.message,p=document.getElementById("fallo");if(p&&m&&!p.textContent)p.textContent=m},true)})()`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning className={`${baloo.variable} ${figtree.variable} antialiased`}>
      <body>
        <script dangerouslySetInnerHTML={{ __html: ARRANQUE }} />
        <AccesoFamilia>
          <div className="marco">
            <SinCobertura />
            <NotificacionesSetup />
            {children}
          </div>
          <PanelCesta />
          <NavInferior />
        </AccesoFamilia>
      </body>
    </html>
  );
}
