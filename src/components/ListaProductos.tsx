"use client";

import { useState } from "react";
import FilaProducto from "@/components/FilaProducto";
import HojaNivel from "@/components/HojaNivel";
import { notificarSeAcaba } from "@/lib/notificar";
import type { Producto, useCesta } from "@/lib/use-cesta";
import { useDespensa } from "@/lib/use-despensa";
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

  const nivelDe = (id: string) => despensa.lineas.find((l) => l.product_id === id)?.estado;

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
              nivel={nivelDe(p.id)}
              favorito={favoritos.ids.includes(p.id)}
              onFavorito={async () => {
                if (!(await favoritos.alternar(p.id))) onRex("No he podido guardar el favorito. Prueba otra vez.");
              }}
              ocupado={anadiendo === p.id}
              onAnadir={() => anadir(p)}
              onCantidad={(n) => linea && cesta.cambiarCantidad(linea.id, n)}
              onNivel={() => setEligiendo(p)}
            />
          );
        })}
      </ul>
      {eligiendo && (
        <HojaNivel
          nombre={eligiendo.nombre}
          actual={nivelDe(eligiendo.id)}
          onCerrar={() => setEligiendo(null)}
          onElegir={async (n) => {
            const antes = nivelDe(eligiendo.id);
            setEligiendo(null);
            const bien = await despensa.ponerNivel(eligiendo.id, n);
            if (bien && n === "casi_sin" && antes !== n) notificarSeAcaba(eligiendo.id, eligiendo.nombre);
            if (!bien) onRex("No he podido apuntarlo en la despensa. Prueba otra vez.");
          }}
        />
      )}
    </>
  );
}
