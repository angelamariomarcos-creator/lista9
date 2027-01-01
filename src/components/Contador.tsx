type Props = { valor: number | null; etiqueta: string; onCambiar: (n: number | null) => void; min?: number; max?: number; falta?: boolean; vacio?: boolean };

/** Más y menos. Con `vacio`, por debajo del cero se queda sin apuntar. */
export default function Contador({ valor, etiqueta, onCambiar, min = 0, max = 99, falta = false, vacio = false }: Props) {
  const boton = "flex size-11 items-center justify-center font-rex text-2xl font-bold disabled:opacity-30";
  return (
    <span role="group" aria-label={etiqueta} className={`flex flex-none items-center rounded-full border-2 ${valor === null ? "border-linea bg-white" : `border-tinta ${falta ? "bg-carro text-white" : "bg-mostaza"}`}`}>
      <button type="button" onClick={() => onCambiar(valor === null || valor <= min ? null : valor - 1)} disabled={valor === null || (valor <= min && !vacio)} aria-label={`Menos. ${etiqueta}`} className={boton}>
        −
      </button>
      <span aria-live="polite" className="min-w-5 text-center font-rex text-xl font-extrabold">
        {valor ?? "·"}
      </span>
      <button type="button" onClick={() => onCambiar(valor === null ? Math.max(1, min) : valor + 1)} disabled={valor !== null && valor >= max} aria-label={`Más. ${etiqueta}`} className={boton}>
        +
      </button>
    </span>
  );
}
