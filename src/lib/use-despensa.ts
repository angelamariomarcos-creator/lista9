import { useEffect, useState } from "react";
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

  /** Cambia el nivel de un producto; con null, lo saca de la despensa. */
  async function ponerNivel(productId: string, nivel: Nivel | null): Promise<boolean> {
    const supabase = createClient();
    const linea = lineas.find((l) => l.product_id === productId);
    const { error } = linea
      ? nivel
        ? await supabase.from("despensa").update({ estado: nivel }).eq("id", linea.id)
        : await supabase.from("despensa").delete().eq("id", linea.id)
      : nivel
        ? await supabase.from("despensa").insert({ product_id: productId, family_id: FAMILY_ID, estado: nivel })
        : { error: null };
    if (error) {
      console.error("Error al cambiar la despensa:", error);
      return false;
    }
    const datos = await leer();
    if (datos) setLineas(datos);
    return true;
  }

  return { lineas, cargando, ponerNivel };
}

async function leer(): Promise<LineaDespensa[] | null> {
  const { data, error } = await createClient()
    .from("despensa")
    .select("id, product_id, estado, products(nombre, emoji)")
    .eq("family_id", FAMILY_ID)
    .order("creado_en", { ascending: false });
  if (error) {
    console.error("Error al cargar la despensa:", error);
    return null;
  }
  return data as unknown as LineaDespensa[];
}
