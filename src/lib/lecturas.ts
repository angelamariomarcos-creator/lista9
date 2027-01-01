import { createClient } from "@/lib/supabase";

/**
 * Lo que hace falta tener a mano sin cobertura. El service worker guarda la última respuesta de cada lectura,
 * y la reconoce por su dirección: quien lea esto en la app tiene que hacerlo con estas mismas funciones.
 */
export const leerCatalogo = () => createClient().from("products").select("id, nombre, categoria, emoji, precio").order("nombre");

export const leerMiembros = () => createClient().from("family_members").select("user_id, nombre").order("created_at");

export const leerFavoritos = () => createClient().from("favoritos").select("product_id").order("creado_en", { ascending: false });

export const leerDespensa = (familia: string) =>
  createClient().from("despensa").select("id, product_id, estado, cantidad, minimo, products(nombre, emoji)").eq("family_id", familia).order("creado_en", { ascending: false });

/** Cuántas veces se ha comprado cada cosa, para acertar cuando alguien dice «leche» a secas. */
export async function leerVeces(): Promise<Map<string, number>> {
  const veces = new Map<string, number>();
  const { data, error } = await createClient().from("historial_compras").select("product_id").order("fecha", { ascending: false }).limit(500);
  if (error) console.error("Error al mirar lo que se compra más:", error);
  for (const { product_id } of data ?? []) if (product_id) veces.set(product_id, (veces.get(product_id) ?? 0) + 1);
  return veces;
}

export const leerFotos = () => createClient().from("producto_fotos").select("id, product_id, tienda, miniatura").order("creado_en");

export const leerFoto = (id: string) => createClient().from("producto_fotos").select("imagen").eq("id", id).maybeSingle();

export const leerPlatos = () =>
  createClient().from("platos").select("id, nombre, emoji, ultima_vez, plato_productos(products(id, nombre, emoji, categoria, precio))").order("nombre");
