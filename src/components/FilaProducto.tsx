"use client";

import BotonFavorito from "@/components/BotonFavorito";
import Cantidad from "@/components/Cantidad";
import { euros } from "@/lib/familia";
import type { Producto, LineaCesta } from "@/lib/use-cesta";
import { falta, type Existencias } from "@/lib/use-despensa";

type Props = {
  producto: Producto;
  linea?: LineaCesta;
  enCasa?: Existencias;
  favorito: boolean;
  ocupado: boolean;
  onAnadir: () => void;
  onCantidad: (n: number) => void;
  onEnCasa: () => void;
  onFavorito: () => void;
};

export default function FilaProducto({ producto, linea, enCasa, favorito, ocupado, onAnadir, onCantidad, onEnCasa, onFavorito }: Props) {
  const hay = !enCasa ? "¿Hay en casa?" : enCasa.cantidad === 0 ? "No queda" : `En casa: ${enCasa.cantidad}`;
  return (
    <li className="flex min-h-[70px] items-center gap-2 rounded-[18px] bg-white py-2 pl-3 pr-2.5">
      <BotonFavorito nombre={producto.nombre} emoji={producto.emoji} favorito={favorito} onAlternar={onFavorito} />
      <div className="min-w-0 flex-1">
        <p className="text-[17px]/[21px] font-semibold">{producto.nombre}</p>
        <button onClick={onEnCasa} aria-label={`${producto.nombre}. ${enCasa ? hay : "Sin apuntar en casa"}. Cambiar`} className="-mb-1 flex min-h-7 items-center gap-1.5 text-left text-sm text-gris">
          <span className="flex-none">{Number(producto.precio) > 0 ? euros(Number(producto.precio)) : "Sin precio"}</span>
          <span className={`whitespace-nowrap underline underline-offset-2 ${enCasa && falta(enCasa) ? "font-semibold text-carro-oscuro" : ""}`}>
            {hay}
          </span>
        </button>
      </div>
      {linea ? (
        <Cantidad cantidad={linea.cantidad} nombre={producto.nombre} onCambiar={(n) => (n > linea.cantidad ? onAnadir() : onCantidad(n))} />
      ) : (
        <button
          onClick={onAnadir}
          disabled={ocupado}
          aria-label={`Añadir ${producto.nombre} a la cesta`}
          className="flex size-12 flex-none items-center justify-center rounded-full bg-rex font-rex text-3xl font-bold text-white active:bg-rex-oscuro disabled:opacity-50"
        >
          +
        </button>
      )}
    </li>
  );
}
