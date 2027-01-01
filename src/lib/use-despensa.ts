import { useEffect, useRef, useState } from "react";
import { leerDespensa } from "@/lib/lecturas";
import { createClient } from "@/lib/supabase";
import { FAMILY_ID } from "@/lib/familia";

/** `estado` lo calcula la base de datos: "casi_sin" es que hay menos del mínimo. */
export type Existencias = { cantidad: number; minimo: number };
export type LineaDespensa = Existencias & {
  id: string;
  product_id: string;
  estado: "casi_sin" | "suficiente";
  products: { nombre: string; emoji: string } | null;
};
type DeQue = { id: string; nombre: string; emoji: string };

export const falta = (l: Existencias) => l.cantidad < l.minimo;
export const MINIMO = 1;

/** Apunta cuánto hay de varias cosas a la vez. Sin `minimo`, se queda el que tuviera. */
export async function guardarExistencias(cosas: { id: string; cantidad: number; minimo?: number }[]): Promise<boolean> {
  // La base de datos guarda de golpe solo filas con los mismos datos
  for (const conMinimo of [true, false]) {
    const filas = cosas
      .filter((c) => (c.minimo !== undefined) === conMinimo)
      .map((c) => ({ product_id: c.id, family_id: FAMILY_ID, cantidad: c.cantidad, ...(conMinimo && { minimo: c.minimo }) }));
    if (filas.length === 0) continue;
    const { error } = await createClient().from("despensa").upsert(filas, { onConflict: "family_id,product_id" });
    if (error) {
      console.error("Error al guardar la despensa:", error);
      return false;
    }
  }
  return true;
}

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

  const de = (id: string) => lineas.find((l) => l.product_id === id);

  /** Apunta cuánto hay de algo; con null, lo saca de la despensa. Se ve al momento y se guarda por orden. */
  function poner({ id, nombre, emoji }: DeQue, cuanto: { cantidad: number; minimo?: number } | null): Promise<boolean> {
    setLineas((prev) => {
      if (!cuanto) return prev.filter((l) => l.product_id !== id);
      const antes = prev.find((l) => l.product_id === id);
      const e = { cantidad: cuanto.cantidad, minimo: cuanto.minimo ?? antes?.minimo ?? MINIMO };
      const nueva: LineaDespensa = { ...(antes ?? { id, product_id: id, products: { nombre, emoji } }), ...e, estado: falta(e) ? "casi_sin" : "suficiente" };
      return antes ? prev.map((l) => (l === antes ? nueva : l)) : [nueva, ...prev];
    });
    const guardado = cola.current.then(async () => {
      if (cuanto) {
        if (await guardarExistencias([{ id, ...cuanto }])) return true;
      } else {
        const { error } = await createClient().from("despensa").delete().eq("family_id", FAMILY_ID).eq("product_id", id);
        if (!error) return true;
        console.error("Error al sacar de la despensa:", error);
      }
      await refrescar();
      return false;
    });
    cola.current = guardado;
    return guardado;
  }

  async function refrescar() {
    const datos = await leer();
    if (datos) setLineas(datos);
  }

  /** Espera a que esté guardado todo lo que se ha tocado. */
  const esperar = () => cola.current;

  return { lineas, cargando, de, poner, refrescar, esperar };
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

/** Lo que Rex calcula que ya se habrá acabado, por lo que dura cada cosa. */
export async function leerDudas(): Promise<Duda[]> {
  const { data, error } = await createClient().rpc("despensa_dudas");
  if (error) console.error("Error al preguntar a Rex qué falta:", error);
  return (data as Duda[] | null) ?? [];
}
