import { createClient } from "@/lib/supabase";

export type Sugerencia = { id: string; nombre: string; emoji: string; dias: number };

const DIA = 1000 * 60 * 60 * 24;

/** Productos que ya tocaría comprar, según cada cuánto los compráis. */
export async function calcularSugerencias(): Promise<Sugerencia[]> {
  const { data, error } = await createClient()
    .from("historial_compras")
    .select("product_id, fecha, products(nombre, emoji)")
    .order("fecha", { ascending: false });
  if (error || !data) {
    if (error) console.error("Error al calcular sugerencias:", error);
    return [];
  }

  const porProducto = new Map<string, { fechas: number[]; nombre: string; emoji: string }>();
  for (const fila of data as unknown as { product_id: string; fecha: string; products: { nombre: string; emoji: string } | null }[]) {
    if (!fila.products) continue;
    const p = porProducto.get(fila.product_id) ?? { fechas: [], ...fila.products };
    p.fechas.push(new Date(fila.fecha).getTime());
    porProducto.set(fila.product_id, p);
  }

  const ahora = Date.now();
  const salida: Sugerencia[] = [];
  for (const [id, { fechas, nombre, emoji }] of porProducto) {
    if (fechas.length < 2) continue;
    const media = (fechas[0] - fechas[fechas.length - 1]) / (fechas.length - 1) / DIA;
    const dias = (ahora - fechas[0]) / DIA;
    if (media >= 1 && dias >= media) salida.push({ id, nombre, emoji, dias: Math.round(dias) });
  }
  return salida.sort((a, b) => b.dias - a.dias);
}
