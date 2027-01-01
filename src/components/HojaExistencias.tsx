"use client";

import { useState } from "react";
import Contador from "@/components/Contador";
import Fotos from "@/components/Fotos";
import Hoja from "@/components/Hoja";
import { MINIMO, type Existencias } from "@/lib/use-despensa";

type Props = { productId: string; nombre: string; actual?: Existencias; onGuardar: (e: Existencias | null) => void; onCerrar: () => void };

/** Cuánto hay de algo en casa y a partir de cuánto hay que avisar. */
export default function HojaExistencias({ productId, nombre, actual, onGuardar, onCerrar }: Props) {
  const [cantidad, setCantidad] = useState(actual?.cantidad ?? 1);
  const [fotoPendiente, setFotoPendiente] = useState(false);
  const [minimo, setMinimo] = useState(actual?.minimo ?? MINIMO);

  return (
    <Hoja titulo={nombre} onCerrar={onCerrar}>
      {actual && actual.cantidad > 0 && (
        <button onClick={() => onGuardar({ cantidad: 0, minimo: actual.minimo })} className="mb-4 h-[58px] w-full rounded-[18px] border-2 border-tinta bg-carro font-rex text-xl font-extrabold text-white">
          Se ha acabado
        </button>
      )}
      <div className="grid gap-2">
        <div className="flex min-h-[60px] items-center justify-between gap-3 rounded-2xl bg-papel px-4 py-2">
          <span className="text-lg font-semibold">Hay en casa</span>
          <Contador valor={cantidad} etiqueta="Hay en casa" falta={cantidad < minimo} onCambiar={(n) => setCantidad(n ?? 0)} />
        </div>
        <div className="flex min-h-[60px] items-center justify-between gap-3 rounded-2xl bg-papel px-4 py-2">
          <span>
            <span className="block text-lg/[22px] font-semibold">Mínimo</span>
            <span className="text-sm text-gris">{minimo === 1 ? "Rex avisa cuando no quede" : `Rex avisa si hay menos de ${minimo}`}</span>
          </span>
          <Contador valor={minimo} etiqueta="Mínimo" min={1} onCambiar={(n) => setMinimo(n ?? 1)} />
        </div>
      </div>
      <div className="mt-4">
        <Fotos productId={productId} nombre={nombre} onPendiente={setFotoPendiente} />
      </div>
      {!fotoPendiente && (
        <button onClick={() => onGuardar({ cantidad, minimo })} className="h-[54px] w-full rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-lg font-extrabold">
          Guardar
        </button>
      )}
      {actual && (
        <button onClick={() => onGuardar(null)} className="mx-auto mt-2 block h-11 px-4 font-semibold text-carro-oscuro underline">
          No lo controles más
        </button>
      )}
    </Hoja>
  );
}
