import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import { escucharCesta } from "@/lib/cesta-en-vivo";
import { anadirProducto } from "@/lib/anadir";

export type Producto = { id: string; nombre: string; categoria: string; emoji: string; precio: number };

export type LineaCesta = {
  id: string;
  product_id: string;
  comprado: boolean;
  cantidad: number;
  anadido_por: string | null;
  products: Omit<Producto, "id"> | null;
};

/** La cesta de la familia, siempre al día, con todo lo que se puede hacer en ella. */
export function useCesta(canal: string) {
  const [lineas, setLineas] = useState<LineaCesta[]>([]);
  const [cargando, setCargando] = useState(true);
  const [fallo, setFallo] = useState(false);

  const cargar = useCallback(async () => {
    const { data, error } = await createClient()
      .from("cesta")
      .select("id, product_id, comprado, cantidad, anadido_por, products(nombre, emoji, categoria, precio)")
      .order("creado_en", { ascending: false });
    if (error) console.error("Error al cargar la cesta:", error);
    else setLineas(data as unknown as LineaCesta[]);
    setFallo(!!error);
    setCargando(false);
  }, []);

  useEffect(() => escucharCesta(canal, cargar), [canal, cargar]);

  async function anadir(p: Pick<Producto, "id" | "nombre">): Promise<string | null> {
    const frase = await anadirProducto(p.id, p.nombre);
    await cargar();
    return frase;
  }

  async function quitar(id: string): Promise<boolean> {
    const { error } = await createClient().from("cesta").delete().eq("id", id);
    if (error) return falla("quitar", error);
    setLineas((prev) => prev.filter((l) => l.id !== id));
    return true;
  }

  async function cambiarCantidad(id: string, cantidad: number): Promise<boolean> {
    if (cantidad < 1) return quitar(id);
    if (cantidad > 99) return false;
    const antes = lineas;
    setLineas((prev) => prev.map((l) => (l.id === id ? { ...l, cantidad } : l)));
    const { error } = await createClient().from("cesta").update({ cantidad }).eq("id", id);
    if (!error) return true;
    setLineas(antes);
    return falla("cambiar la cantidad", error);
  }

  async function marcar(id: string, comprado: boolean): Promise<boolean> {
    setLineas((prev) => prev.map((l) => (l.id === id ? { ...l, comprado } : l)));
    const { error } = await createClient().rpc("marcar_cesta", { p_id: id, p_comprado: comprado });
    if (!error) return true;
    setLineas((prev) => prev.map((l) => (l.id === id ? { ...l, comprado: !comprado } : l)));
    return falla("marcar", error);
  }

  async function vaciar(): Promise<boolean> {
    const { error } = await createClient().from("cesta").delete().in("id", lineas.map((l) => l.id));
    if (error) return falla("vaciar", error);
    setLineas([]);
    return true;
  }

  async function terminar(): Promise<number | null> {
    const { data, error } = await createClient().rpc("terminar_compra");
    if (error) {
      falla("terminar la compra", error);
      return null;
    }
    setLineas((prev) => prev.filter((l) => !l.comprado));
    return data as number;
  }

  const total = lineas.reduce((acc, l) => acc + Number(l.products?.precio ?? 0) * l.cantidad, 0);
  return { lineas, cargando, fallo, total, cargar, anadir, quitar, cambiarCantidad, marcar, vaciar, terminar };
}

function falla(accion: string, error: unknown): false {
  console.error(`Error al ${accion}:`, error);
  return false;
}
