"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Volver from "@/components/Volver";
import { FAMILY_ID, euros } from "@/lib/familia";
import { createClient } from "@/lib/supabase";

type Item = { nombre: string; categoria: string; precio: string };

const CATEGORIAS = [
  ["Despensa", "Despensa"],
  ["Fruteria", "Frutería"],
  ["Verdura", "Verdura"],
  ["Panaderia", "Panadería"],
  ["Lacteos", "Lácteos"],
  ["Carne", "Carnicería"],
  ["Pescado", "Pescadería"],
  ["Congelados", "Congelados"],
  ["Bebidas", "Bebidas"],
  ["Limpieza", "Limpieza"],
  ["Higiene", "Higiene"],
  ["Otros", "Otros"],
];

const vacio = (): Item => ({ nombre: "", categoria: "Despensa", precio: "" });
const aNumero = (s: string) => parseFloat(s.replace(",", ".")) || 0;
const CAMPO = "h-12 rounded-xl border-2 border-linea bg-white px-3 text-base focus:border-tinta focus:outline-none";

export default function TicketsPage() {
  const router = useRouter();
  const [foto, setFoto] = useState<File | null>(null);
  const [items, setItems] = useState<Item[]>([vacio()]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const total = items.reduce((acc, i) => acc + aNumero(i.precio), 0);
  const cambiar = (n: number, campo: keyof Item, valor: string) =>
    setItems((prev) => prev.map((item, i) => (i === n ? { ...item, [campo]: valor } : item)));

  async function guardar() {
    if (total <= 0) return setError("Pon al menos un precio.");
    setGuardando(true);
    setError("");
    const supabase = createClient();

    let imagen: string | null = null;
    if (foto) {
      const extension = foto.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "") || "jpg";
      const { data, error } = await supabase.storage.from("tickets").upload(`${crypto.randomUUID()}.${extension}`, foto);
      if (error) {
        console.error("Error al subir la foto:", error);
        setGuardando(false);
        return setError("No se ha podido subir la foto. Prueba otra vez o quítala.");
      }
      imagen = data.path;
    }

    const { data: ticket, error: errorTicket } = await supabase
      .from("tickets")
      .insert({ family_id: FAMILY_ID, imagen_url: imagen, total })
      .select("id")
      .single();
    if (errorTicket) {
      console.error("Error al guardar el ticket:", errorTicket);
      setGuardando(false);
      return setError("No se ha guardado el ticket. Prueba otra vez.");
    }

    const { error: errorItems } = await supabase.from("ticket_items").insert(
      items
        .filter((i) => i.nombre.trim() || aNumero(i.precio) > 0)
        .map((i) => ({ ticket_id: ticket.id, nombre_producto: i.nombre.trim() || "Sin nombre", categoria: i.categoria, precio: aNumero(i.precio) }))
    );
    if (errorItems) console.error("Error al guardar el detalle:", errorItems);
    router.push("/gastos");
  }

  return (
    <main className="mx-auto max-w-2xl px-5 pb-28 pt-3">
      <Volver />
      <h1 className="font-rex text-[32px]/[38px] font-extrabold">Apuntar un ticket</h1>
      <p className="mb-5 text-gris">Pon cada producto o solo el total de cada pasillo.</p>

      <ul className="flex flex-col gap-3">
        {items.map((item, n) => (
          <li key={n} className="rounded-[18px] bg-white p-3">
            <div className="flex gap-2">
              <input aria-label={`Producto ${n + 1}`} placeholder="Producto" value={item.nombre} onChange={(e) => cambiar(n, "nombre", e.target.value)} className={`${CAMPO} min-w-0 flex-1`} />
              {items.length > 1 && (
                <button onClick={() => setItems((prev) => prev.filter((_, i) => i !== n))} aria-label={`Quitar producto ${n + 1}`} className="size-12 flex-none font-rex text-xl font-bold text-carro-oscuro">
                  ✕
                </button>
              )}
            </div>
            <div className="mt-2 flex gap-2">
              <select aria-label={`Pasillo ${n + 1}`} value={item.categoria} onChange={(e) => cambiar(n, "categoria", e.target.value)} className={`${CAMPO} min-w-0 flex-1`}>
                {CATEGORIAS.map(([valor, nombre]) => (
                  <option key={valor} value={valor}>{nombre}</option>
                ))}
              </select>
              <input aria-label={`Precio ${n + 1}`} inputMode="decimal" placeholder="0,00 €" value={item.precio} onChange={(e) => cambiar(n, "precio", e.target.value)} className={`${CAMPO} w-28 text-right`} />
            </div>
          </li>
        ))}
      </ul>
      <button onClick={() => setItems((prev) => [...prev, vacio()])} className="mt-2 h-12 font-semibold underline">
        Añadir otra línea
      </button>

      <label className="mt-3 block font-semibold">
        Foto del ticket, si quieres guardarla
        <input
          type="file"
          accept="image/*"
          onChange={(e) => setFoto(e.target.files?.[0] ?? null)}
          className="mt-1.5 block w-full text-gris file:mr-3 file:h-11 file:rounded-full file:border-2 file:border-solid file:border-tinta file:bg-white file:px-4 file:font-semibold file:text-tinta"
        />
      </label>

      <div className="mt-6 flex items-baseline justify-between border-t-2 border-dashed border-tinta pt-3 font-rex font-extrabold">
        <span className="text-[22px]">Total</span>
        <span className="text-[30px]">{euros(total)}</span>
      </div>
      {error && <p role="alert" className="mt-1 font-semibold text-carro-oscuro">{error}</p>}
      <button onClick={guardar} disabled={guardando} className="mt-3 h-[58px] w-full rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-xl font-extrabold disabled:opacity-60">
        {guardando ? "Guardando..." : "Guardar ticket"}
      </button>
    </main>
  );
}
