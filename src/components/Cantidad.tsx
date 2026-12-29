type Props = { cantidad: number; nombre: string; onCambiar: (n: number) => void };

export default function Cantidad({ cantidad, nombre, onCambiar }: Props) {
  const boton = "flex size-11 items-center justify-center font-rex text-2xl font-bold";
  return (
    <span className="flex flex-none items-center rounded-full border-2 border-tinta bg-mostaza">
      <button onClick={() => onCambiar(cantidad - 1)} aria-label={cantidad > 1 ? `Quitar uno de ${nombre}` : `Sacar ${nombre} de la cesta`} className={boton}>
        −
      </button>
      <span aria-live="polite" className="min-w-5 text-center font-rex text-xl font-extrabold">
        {cantidad}
      </span>
      <button onClick={() => onCambiar(cantidad + 1)} aria-label={`Añadir otro de ${nombre}`} className={boton}>
        +
      </button>
    </span>
  );
}
