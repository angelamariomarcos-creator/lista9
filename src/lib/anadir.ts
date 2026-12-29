import { createClient } from "@/lib/supabase";
import { elegirFraseSinRepetir } from "@/lib/frases";
import { notificarProducto } from "@/lib/notificar";

/** Añade un producto a la cesta (o suma uno si ya está). Devuelve la frase de Rex, o null si falla. */
export async function anadirProducto(id: string, nombre: string): Promise<string | null> {
  const frase = await elegirFraseSinRepetir(id);
  const { error } = await createClient().rpc("anadir_a_cesta", {
    p_product_id: id,
    p_comentario: frase,
  });
  if (error) {
    console.error("Error al añadir a la cesta:", error);
    return null;
  }
  notificarProducto(nombre);
  return frase;
}
