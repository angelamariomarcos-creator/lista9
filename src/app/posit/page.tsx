"use client";

import { useState } from "react";
import Volver from "@/components/Volver";
import { createClient } from "@/lib/supabase";

/** Instalar y enlazar el pósit para la pantalla de inicio de Android. */
export default function PositPage() {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  async function enlazar() {
    setError("");
    setOcupado(true);
    const { data: clave, error } = await createClient().rpc("crear_posit");
    setOcupado(false);
    if (error || !clave) {
      console.error("Error al enlazar el pósit:", error);
      return setError("No se ha podido enlazar. Prueba otra vez.");
    }
    const vuelta = encodeURIComponent(`${location.origin}/posit`);
    location.href = `intent://enlazar?clave=${clave}#Intent;scheme=lista9posit;package=es.lista9.posit;S.browser_fallback_url=${vuelta};end`;
  }

  const boton = "mt-3 flex h-[56px] w-full items-center justify-center rounded-[18px] border-2 border-tinta font-rex text-lg font-extrabold disabled:opacity-60";

  return (
    <main className="px-5 pb-28 pt-3">
      <div className="mx-auto max-w-sm">
        <Volver />
        <h1 className="font-rex text-[32px]/[38px] font-extrabold">Pósit de Rex</h1>
        <p className="mb-6 mt-1 text-gris">La lista de la compra pegada en la pantalla de inicio. Solo para Android.</p>
        <ol className="space-y-7">
          <li>
            <h2 className="font-rex text-[19px] font-bold">1. Instálalo</h2>
            <p>Al descargarlo, ábrelo y toca Instalar. El móvil avisará de que no viene de la tienda: es normal, lo hemos hecho en casa.</p>
            <a href="/posit-de-rex.apk" download className={`${boton} bg-mostaza`}>
              Descargar el pósit
            </a>
          </li>
          <li>
            <h2 className="font-rex text-[19px] font-bold">2. Enlázalo</h2>
            <p>Con el pósit ya instalado, desde este mismo móvil.</p>
            <button onClick={enlazar} disabled={ocupado} className={`${boton} bg-mostaza`}>
              {ocupado ? "Enlazando..." : "Enlazar este móvil"}
            </button>
            {error && <p role="alert" className="mt-2 font-semibold text-carro-oscuro">{error}</p>}
          </li>
          <li>
            <h2 className="font-rex text-[19px] font-bold">3. Pégalo</h2>
            <p>Se abrirá Pósit de Rex. Toca «Pegar el pósit» y colócalo donde quieras.</p>
          </li>
        </ol>
      </div>
    </main>
  );
}
