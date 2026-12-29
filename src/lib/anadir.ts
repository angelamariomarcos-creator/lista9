import { createClient } from "@/lib/supabase";
import { notificarProducto } from "@/lib/notificar";

/** Añade un producto a la cesta (o suma uno si ya está). Devuelve lo que contesta Rex, o null si falla. */
export async function anadirProducto(id: string, nombre: string): Promise<string | null> {
  const { data, error } = await createClient().rpc("anadir_con_rex", { p_product_id: id });
  if (error) {
    console.error("Error al añadir a la cesta:", error);
    return null;
  }
  notificarProducto(nombre);
  const frase = data as string;
  return /[.!?…]$/.test(frase) ? frase : `${frase}.`;
}
