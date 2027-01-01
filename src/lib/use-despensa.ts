import { useEffect, useRef, useState } from "react";
import { leerDespensa } from "@/lib/lecturas";
import { createClient } from "@/lib/supabase";
import { FAMILY_ID } from "@/lib/familia";

export type Nivel = "casi_sin" | "poco" | "suficiente";

export const NIVELES: { clave: Nivel; nombre: string; barras: number; balda: string }[] = [
  { clave: "casi_sin", nombre: "Se acaba", barras: 1, balda: "bg-carro" },
  { clave: "poco", nombre: "Queda poco", barras: 2, balda: "bg-mostaza" },
  { clave: "suficiente", nombre: "De sobra", barras: 3, balda: "bg-rex" },
];

export type LineaDespensa = {
  id: string;
  product_id: string;
  estado: Nivel;
  products: { nombre: string; emoji: string } | null;
};

export function useDespensa() {
  const [lineas, setLineas] = useState<LineaDespensa[]>([]);
  const [cargando, setCargando] = useState(true);
  const cola = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    let activo = true;
    leer().then((datos) => {
      if (!activo) return;
      if (datos) setLineas(datos);
      setCargando(false);
    });
    return () => {
      activo = false;
    };
  }, []);

  /** Cambia el nivel de un producto; con null, lo saca de la despensa. Se ve al momento y se guarda por orden. */
  function ponerNivel(productId: string, nivel: Nivel | null): Promise<boolean> {
    setLineas((prev) => {
      if (!nivel) return prev.filter((l) => l.product_id !== productId);
      if (prev.some((l) => l.product_id === productId)) return prev.map((l) => (l.product_id === productId ? { ...l, estado: nivel } : l));
      return [{ id: productId, product_id: productId, estado: nivel, products: null }, ...prev];
    });
    const guardado = cola.current.then(async () => {
      const tabla = createClient().from("despensa");
      const { error } = nivel
        ? await tabla.upsert({ product_id: productId, family_id: FAMILY_ID, estado: nivel }, { onConflict: "family_id,product_id" })
        : await tabla.delete().eq("family_id", FAMILY_ID).eq("product_id", productId);
      if (!error) return true;
      console.error("Error al cambiar la despensa:", error);
      const datos = await leer();
      if (datos) setLineas(datos);
      return false;
    });
    cola.current = guardado;
    return guardado;
  }

  /** Apunta muchas cosas de golpe. */
  function ponerVarios(cosas: { producto: { id: string; nombre: string; emoji: string }; nivel: Nivel }[]): Promise<boolean> {
    const guardado = cola.current.then(async () => {
      const { error } = await createClient()
        .from("despensa")
        .upsert(cosas.map((c) => ({ product_id: c.producto.id, family_id: FAMILY_ID, estado: c.nivel })), { onConflict: "family_id,product_id" });
      if (error) {
        console.error("Error al guardar la despensa:", error);
        return false;
      }
      const ids = new Set(cosas.map((c) => c.producto.id));
      setLineas((prev) => [
        ...cosas.map(({ producto: { id, nombre, emoji }, nivel }) => ({ id, product_id: id, estado: nivel, products: { nombre, emoji } })),
        ...prev.filter((l) => !ids.has(l.product_id)),
      ]);
      return true;
    });
    cola.current = guardado;
    return guardado;
  }

  /** Espera a que esté guardado todo lo que se ha tocado. */
  const esperar = () => cola.current;

  return { lineas, cargando, ponerNivel, ponerVarios, esperar };
}

async function leer(): Promise<LineaDespensa[] | null> {
  const { data, error } = await leerDespensa(FAMILY_ID);
  if (error) {
    console.error("Error al cargar la despensa:", error);
    return null;
  }
  return data as unknown as LineaDespensa[];
}

export type Duda = { product_id: string; nombre: string; emoji: string; dias: number };

/** Lo que Rex sospecha que ya se ha acabado, según cada cuánto lo compráis. */
export async function leerDudas(): Promise<Duda[]> {
  const { data, error } = await createClient().rpc("despensa_dudas");
  if (error) console.error("Error al preguntar a Rex qué falta:", error);
  return (data as Duda[] | null) ?? [];
}
