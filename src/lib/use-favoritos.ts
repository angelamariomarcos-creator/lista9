import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";

/** Los favoritos de la familia, por id de producto y del más reciente al más antiguo. */
export function useFavoritos() {
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    createClient()
      .from("favoritos")
      .select("product_id")
      .order("creado_en", { ascending: false })
      .then(({ data, error }) => {
        if (error) console.error("Error al cargar los favoritos:", error);
        else setIds(data.map((f) => f.product_id as string));
      });
  }, []);

  async function alternar(id: string): Promise<boolean> {
    const antes = ids;
    const era = ids.includes(id);
    setIds(era ? ids.filter((i) => i !== id) : [id, ...ids]);
    const tabla = createClient().from("favoritos");
    const { error } = era ? await tabla.delete().eq("product_id", id) : await tabla.upsert({ product_id: id }, { ignoreDuplicates: true });
    if (!error) return true;
    console.error("Error al cambiar el favorito:", error);
    setIds(antes);
    return false;
  }

  return { ids, alternar };
}
