"use client";

import { useEffect, useSyncExternalStore } from "react";
import { escucharLocal, verCesta, verCestaServidor } from "@/lib/cesta-local";
import { FAMILY_ID } from "@/lib/familia";
import { calcularSugerencias } from "@/lib/sugerencias";
import { leerCatalogo, leerDespensa, leerFavoritos, leerMiembros, leerPlatos } from "@/lib/lecturas";

/** Espera a que las peticiones de esta página pasen por el service worker. */
function alMando(): Promise<void> {
  return new Promise((listo) => {
    if (navigator.serviceWorker.controller) listo();
    else navigator.serviceWorker.addEventListener("controllerchange", () => listo(), { once: true });
  });
}

/** Deja la app guardada en el móvil para abrirla sin internet, y avisa cuando se trabaja de memoria. */
export default function SinCobertura() {
  const { cola, sinRed } = useSyncExternalStore(escucharLocal, verCesta, verCestaServidor);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // Al rato, para no estorbar mientras se abre
    const reloj = setTimeout(async () => {
      try {
        await navigator.serviceWorker.register("/firebase-messaging-sw.js");
        await alMando();
        if (!navigator.onLine) return;
        navigator.serviceWorker.controller?.postMessage({ tipo: "guardar-app" });
        // La primera vez, lo que ya se ha leído no ha pasado por él: se lee otra vez para que lo guarde
        await Promise.all([leerCatalogo(), leerMiembros(), leerFavoritos(), leerDespensa(FAMILY_ID), calcularSugerencias(), leerPlatos()]);
      } catch (e) {
        console.error("No se ha podido guardar la app para usarla sin internet:", e);
      }
    }, 3000);
    return () => clearTimeout(reloj);
  }, []);

  if (!sinRed) return null;

  return (
    <p role="status" className="bg-tinta px-5 py-2 text-center text-[15px] font-semibold text-white">
      Sin cobertura. Sigue a lo tuyo, que yo me acuerdo.
      {cola.length > 0 && ` ${cola.length === 1 ? "1 cambio por guardar." : `${cola.length} cambios por guardar.`}`}
    </p>
  );
}
