import type { Metadata, Viewport } from "next";
import { Baloo_2, Figtree } from "next/font/google";
import "./globals.css";
import AccesoFamilia from "@/components/AccesoFamilia";
import NavInferior from "@/components/NavInferior";
import PanelCesta from "@/components/PanelCesta";
import NotificacionesSetup from "@/components/NotificacionesSetup";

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

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${baloo.variable} ${figtree.variable} antialiased`}>
      <body>
        <AccesoFamilia>
          <div className="marco">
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
