"use client";

import { useState } from "react";
import Hoja from "@/components/Hoja";
import type { Producto } from "@/lib/use-cesta";

export type Plato = { id: string; nombre: string; emoji: string; ultima_vez: string | null; productos: Producto[] };
export type Donde = "casa" | "cesta" | "falta";

const ETIQUETA: Record<Donde, string> = { casa: "En casa", cesta: "En la cesta", falta: "Falta" };

type Props = {
  plato: Plato;
  donde: (id: string) => Donde;
  onAnadir: (productos: Producto[]) => void;
  onEditar: () => void;
  onCerrar: () => void;
};

/** Lo que lleva un plato, con lo que falta ya marcado para echarlo a la cesta. */
export default function HojaPlato({ plato, donde, onAnadir, onEditar, onCerrar }: Props) {
  const [elegidos, setElegidos] = useState(() => new Set(plato.productos.filter((p) => donde(p.id) === "falta").map((p) => p.id)));
  const cuantos = elegidos.size;

  function alternar(id: string) {
    setElegidos((prev) => {
      const nuevos = new Set(prev);
      if (!nuevos.delete(id)) nuevos.add(id);
      return nuevos;
    });
  }

  return (
    <Hoja titulo={`${plato.emoji} ${plato.nombre}`} onCerrar={onCerrar}>
      <ul className="mb-4 overflow-hidden rounded-[18px] bg-papel">
        {plato.productos.map((p) => {
          const sitio = donde(p.id);
          const marcado = elegidos.has(p.id);
          return (
            <li key={p.id} className="border-b border-linea last:border-0">
              <button onClick={() => alternar(p.id)} aria-pressed={marcado} className="flex min-h-[52px] w-full items-center gap-3 px-3.5 py-1.5 text-left">
                <span className={`flex size-[28px] flex-none items-center justify-center rounded-[9px] border-2 border-tinta ${marcado ? "bg-rex" : "bg-white"}`}>
                  {marcado && (
                    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 13 L10 19 L20 6" />
                    </svg>
                  )}
                </span>
                <span aria-hidden="true" className="text-2xl">{p.emoji}</span>
                <span className="min-w-0 flex-1 text-[17px]/[21px] font-semibold">{p.nombre}</span>
                <span className={`flex-none text-sm font-semibold ${sitio === "falta" ? "text-carro-oscuro" : "text-rex-oscuro"}`}>{ETIQUETA[sitio]}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <button
        onClick={() => onAnadir(plato.productos.filter((p) => elegidos.has(p.id)))}
        className="h-[58px] w-full rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-xl font-extrabold"
      >
        {cuantos === 0 ? "Hoy toca esto" : cuantos === 1 ? "Echar 1 cosa a la cesta" : `Echar ${cuantos} cosas a la cesta`}
      </button>
      <button onClick={onEditar} className="mx-auto mt-2 block h-11 px-4 font-semibold text-gris underline">
        Cambiar el plato
      </button>
    </Hoja>
  );
}
