"use client";

import { useState } from "react";
import FilaProducto from "@/components/FilaProducto";
import HojaExistencias from "@/components/HojaExistencias";
import { notificarSeAcaba } from "@/lib/notificar";
import type { Producto, useCesta } from "@/lib/use-cesta";
import { falta, useDespensa } from "@/lib/use-despensa";
import { decir } from "@/lib/voz";

type Favoritos = { ids: string[]; alternar: (id: string) => Promise<boolean> };
type Props = { favoritos: Favoritos; productos: Producto[]; cesta: ReturnType<typeof useCesta>; onRex: (frase: string) => void };

export default function ListaProductos({ productos, cesta, favoritos, onRex }: Props) {
  const despensa = useDespensa();
  const [anadiendo, setAnadiendo] = useState<string | null>(null);
  const [eligiendo, setEligiendo] = useState<Producto | null>(null);

  async function anadir(p: Producto) {
    if (anadiendo) return;
    setAnadiendo(p.id);
    const frase = await cesta.anadir(p);
    decir(frase);
    setAnadiendo(null);
    onRex(frase ?? `No he podido añadir ${p.nombre}. Prueba otra vez.`);
  }

  return (
    <>
      <ul className="grid gap-2 lg:grid-cols-2 min-[112rem]:grid-cols-3">
        {productos.map((p) => {
          const linea = cesta.lineas.find((l) => l.product_id === p.id && !l.comprado);
          return (
            <FilaProducto
              key={p.id}
              producto={p}
              linea={linea}
              enCasa={despensa.de(p.id)}
              favorito={favoritos.ids.includes(p.id)}
              onFavorito={async () => {
                if (!(await favoritos.alternar(p.id))) onRex("No he podido guardar el favorito. Prueba otra vez.");
              }}
              ocupado={anadiendo === p.id}
              onAnadir={() => anadir(p)}
              onCantidad={(n) => linea && cesta.cambiarCantidad(linea.id, n)}
              onEnCasa={() => setEligiendo(p)}
            />
          );
        })}
      </ul>
      {eligiendo && (
        <HojaExistencias
          productId={eligiendo.id}
          nombre={eligiendo.nombre}
          actual={despensa.de(eligiendo.id)}
          onCerrar={() => setEligiendo(null)}
          onGuardar={async (e) => {
            const antes = despensa.de(eligiendo.id);
            setEligiendo(null);
            const bien = await despensa.poner(eligiendo, e);
            if (bien && e && falta(e) && !(antes && falta(antes))) notificarSeAcaba(eligiendo.id, eligiendo.nombre);
            if (!bien) onRex("No he podido apuntarlo en la despensa. Prueba otra vez.");
          }}
        />
      )}
    </>
  );
}
