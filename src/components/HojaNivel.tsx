"use client";

import Hoja from "@/components/Hoja";
import BarrasNivel from "@/components/BarrasNivel";
import { NIVELES, type Nivel } from "@/lib/use-despensa";

type Props = { nombre: string; actual?: Nivel; onElegir: (n: Nivel | null) => void; onCerrar: () => void };

export default function HojaNivel({ nombre, actual, onElegir, onCerrar }: Props) {
  return (
    <Hoja titulo={`${nombre} en casa`} onCerrar={onCerrar}>
      <div className="flex flex-col gap-2">
        {NIVELES.map((n) => (
          <button
            key={n.clave}
            onClick={() => onElegir(n.clave)}
            aria-pressed={actual === n.clave}
            className={`flex h-14 items-center justify-between rounded-2xl border-2 px-4 text-lg font-semibold ${actual === n.clave ? "border-tinta bg-mostaza" : "border-transparent bg-papel"}`}
          >
            {n.nombre}
            <BarrasNivel barras={n.barras} />
          </button>
        ))}
        {actual && (
          <button onClick={() => onElegir(null)} className="h-12 font-semibold text-carro-oscuro underline">
            Sacar de la despensa
          </button>
        )}
      </div>
    </Hoja>
  );
}
