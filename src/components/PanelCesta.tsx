"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { euros } from "@/lib/familia";
import { ordenPasillo } from "@/lib/pasillos";
import { useCesta } from "@/lib/use-cesta";

const ANCHA = "(min-width: 80rem)";
const suscribir = (avisar: () => void) => {
  const m = window.matchMedia(ANCHA);
  m.addEventListener("change", avisar);
  return () => m.removeEventListener("change", avisar);
};

/** En pantallas grandes, la cesta siempre a la vista. En el móvil ni se carga. */
export default function PanelCesta() {
  const ruta = usePathname();
  const ancha = useSyncExternalStore(suscribir, () => window.matchMedia(ANCHA).matches, () => false);
  const visible = ancha && ruta !== "/cesta" && ruta !== "/login";

  useEffect(() => {
    document.body.classList.toggle("con-panel", visible);
    return () => document.body.classList.remove("con-panel");
  }, [visible]);

  return visible ? <Panel /> : null;
}

function Panel() {
  const { lineas, total, cargando, cambiarCantidad } = useCesta("cesta-panel");
  const pendientes = lineas
    .filter((l) => !l.comprado)
    .sort((a, b) => ordenPasillo(a.products?.categoria ?? "") - ordenPasillo(b.products?.categoria ?? ""));
  const hechos = lineas.length - pendientes.length;

  return (
    <aside aria-label="Cesta" className="fixed inset-y-0 right-0 z-20 flex w-[23rem] flex-col border-l-2 border-tinta bg-white">
      <div className="flex items-baseline justify-between px-5 pb-3 pt-6">
        <h2 className="font-rex text-[26px] font-extrabold">En la cesta</h2>
        {hechos > 0 && <span className="text-gris">{hechos} ya en el carro</span>}
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto px-5">
        {!cargando && lineas.length === 0 && <li className="py-6 text-gris">Nada todavía. Pulsa + en cualquier producto y aparecerá aquí.</li>}
        {pendientes.map((l) => (
          <li key={l.id} className="flex min-h-[52px] items-center gap-3 border-b border-linea last:border-0">
            <span aria-hidden="true" className="text-2xl">{l.products?.emoji}</span>
            <span className="min-w-0 flex-1 font-semibold leading-tight">{l.products?.nombre}</span>
            <span className="flex flex-none items-center rounded-full bg-papel font-rex font-bold">
              <button onClick={() => cambiarCantidad(l.id, l.cantidad - 1)} aria-label={l.cantidad > 1 ? `Quitar uno de ${l.products?.nombre}` : `Sacar ${l.products?.nombre} de la cesta`} className="size-9 text-xl">−</button>
              <span className="min-w-5 text-center">{l.cantidad}</span>
              <button onClick={() => cambiarCantidad(l.id, l.cantidad + 1)} aria-label={`Otro de ${l.products?.nombre}`} className="size-9 text-xl">+</button>
            </span>
          </li>
        ))}
      </ul>
      <div className="border-t-2 border-dashed border-tinta px-5 pb-5 pt-3">
        <div className="mb-3 flex items-baseline justify-between font-rex font-extrabold">
          <span className="text-xl">Total</span>
          <span className="text-[28px]">{euros(total)}</span>
        </div>
        <Link href="/cesta" className="flex h-[54px] items-center justify-center rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-xl font-extrabold">
          Ir a la cesta
        </Link>
      </div>
    </aside>
  );
}
