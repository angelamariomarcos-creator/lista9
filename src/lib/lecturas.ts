import { createClient } from "@/lib/supabase";

/**
 * Lo que hace falta tener a mano sin cobertura. El service worker guarda la última respuesta de cada lectura,
 * y la reconoce por su dirección: quien lea esto en la app tiene que hacerlo con estas mismas funciones.
 */
export const leerCatalogo = () => createClient().from("products").select("id, nombre, categoria, emoji, precio").order("nombre");

export const leerMiembros = () => createClient().from("family_members").select("user_id, nombre").order("created_at");

export const leerFavoritos = () => createClient().from("favoritos").select("product_id").order("creado_en", { ascending: false });

export const leerDespensa = (familia: string) =>
  createClient().from("despensa").select("id, product_id, estado, products(nombre, emoji)").eq("family_id", familia).order("creado_en", { ascending: false });

export const leerPlatos = () =>
  createClient().from("platos").select("id, nombre, emoji, ultima_vez, plato_productos(products(id, nombre, emoji, categoria, precio))").order("nombre");
