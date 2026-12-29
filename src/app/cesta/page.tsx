"use client";

import { useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase";
import { escucharCesta } from "@/lib/cesta-en-vivo";
import CestaItem from "@/components/CestaItem";
import SeniorRexReaction from "@/components/SeniorRexReaction";

type CestaRow = {
  id: string;
  comentario_ia: string | null;
  comprado: boolean;
  cantidad: number;
  anadido_por: string | null;
  products: {
    nombre: string;
    emoji: string;
    categoria: string;
    precio: number;
  } | null;
};

const MENSAJE_WHATSAPP = "Senior Rex te manda la lista de la compra: https://lista9.vercel.app/cesta";
const LINK_WHATSAPP = `https://wa.me/?text=${encodeURIComponent(MENSAJE_WHATSAPP)}`;

export default function CestaPage() {
  const [items, setItems] = useState<CestaRow[]>([]);
  const [miembros, setMiembros] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [rexTrigger, setRexTrigger] = useState(0);
  const [terminando, setTerminando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [vaciando, setVaciando] = useState(false);
  const [modoPasillos, setModoPasillos] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    async function loadMiembros() {
      const { data } = await supabase
        .from("family_members")
        .select("user_id, nombre");

      if (data) {
        const mapa: Record<string, string> = {};
        data.forEach((m) => {
          if (m.user_id && m.nombre) mapa[m.user_id] = m.nombre;
        });
        setMiembros(mapa);
      }
    }

    async function loadCesta() {
      const { data, error } = await supabase
        .from("cesta")
        .select("id, comentario_ia, comprado, cantidad, anadido_por, products(nombre, emoji, categoria, precio)")
        .order("creado_en", { ascending: false });

      if (!error && data) {
        setItems(data as unknown as CestaRow[]);
      }
      setLoading(false);
    }

    loadMiembros();
    loadCesta();

    return escucharCesta("cesta-realtime", loadCesta);
  }, []);

  async function handleRemove(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from("cesta").delete().eq("id", id);
    if (error) {
      console.error("Error al eliminar producto:", error);
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== id));
    setRexTrigger((prev) => prev + 1);
  }

  async function handleToggle(id: string, comprado: boolean) {
    const supabase = createClient();
    const { error } = await supabase.rpc("marcar_cesta", { p_id: id, p_comprado: comprado });
    if (error) {
      console.error("Error al marcar comprado:", error);
      return;
    }
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, comprado } : i)));
  }

  async function handleCantidad(id: string, cantidad: number) {
    if (cantidad < 1 || cantidad > 99) return;
    const anterior = items.find((i) => i.id === id)?.cantidad;
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, cantidad } : i)));
    const { error } = await createClient().from("cesta").update({ cantidad }).eq("id", id);
    if (error && anterior) {
      console.error("Error al cambiar la cantidad:", error);
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, cantidad: anterior } : i)));
    }
  }

  async function handleTerminar() {
    if (!window.confirm("¿Compra terminada? Lo marcado sale de la cesta y pasa al historial. Lo pendiente se queda.")) return;

    setTerminando(true);
    const { data, error } = await createClient().rpc("terminar_compra");
    setTerminando(false);
    if (error) {
      console.error("Error al terminar la compra:", error);
      setAviso("No he podido guardar la compra. No se ha perdido nada, prueba otra vez.");
    } else {
      setItems((prev) => prev.filter((i) => !i.comprado));
      setAviso(`¡Compra terminada! ${data} ${data === 1 ? "producto guardado" : "productos guardados"} en el historial.`);
    }
    setTimeout(() => setAviso(""), 5000);
  }

  async function handleVaciar() {
    const confirmar = window.confirm(
      "¿Seguro que quieres vaciar toda la cesta? Esta acción no se puede deshacer."
    );
    if (!confirmar) return;

    setVaciando(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("cesta")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (error) console.error("Error al vaciar cesta:", error);
    else setItems([]);
    setVaciando(false);
  }

  const itemsAgrupados = items.reduce<Record<string, CestaRow[]>>((acc, item) => {
    const categoria = item.products?.categoria ?? "Otros";
    if (!acc[categoria]) acc[categoria] = [];
    acc[categoria].push(item);
    return acc;
  }, {});

  const numComprados = items.filter((i) => i.comprado).length;

  const totalPendiente = items
    .filter((i) => !i.comprado)
    .reduce((acc, i) => acc + (i.products?.precio ?? 0) * i.cantidad, 0);

  const totalComprado = items
    .filter((i) => i.comprado)
    .reduce((acc, i) => acc + (i.products?.precio ?? 0) * i.cantidad, 0);

  if (loading) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center">
        <p className="text-zinc-500">Cargando cesta...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-black text-white pb-24">
      <SeniorRexReaction trigger={rexTrigger} type="no" />

      <div className="sticky top-0 z-10 bg-black border-b border-zinc-800 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <a href="/" className="text-zinc-400 hover:text-white text-xl" aria-label="Volver al inicio">
              ←
            </a>
            <h1 className="text-xl font-semibold">
              Tu cesta{" "}
              <span className="text-zinc-500 text-sm font-normal">
                ({items.length})
              </span>
            </h1>
          </div>
          {items.length > 0 && (
            <button
              onClick={handleVaciar}
              disabled={vaciando}
              className="text-sm text-red-400 hover:text-red-300 border border-red-900 hover:border-red-700 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
            >
              {vaciando ? "Vaciando..." : "Vaciar cesta"}
            </button>
          )}
        </div>

        {items.length > 0 && (
          <div className="flex gap-2 mb-3 bg-zinc-900 rounded-xl p-3">
            <div className="flex-1 text-center">
              <p className="text-xs text-zinc-500 mb-0.5">Pendiente</p>
              <p className="text-lg font-bold text-white">{totalPendiente.toFixed(2)} €</p>
            </div>
            <div className="w-px bg-zinc-700" />
            <div className="flex-1 text-center">
              <p className="text-xs text-zinc-500 mb-0.5">Comprado</p>
              <p className="text-lg font-bold text-emerald-400">{totalComprado.toFixed(2)} €</p>
            </div>
            <div className="w-px bg-zinc-700" />
            <div className="flex-1 text-center">
              <p className="text-xs text-zinc-500 mb-0.5">Total</p>
              <p className="text-lg font-bold text-zinc-300">{(totalPendiente + totalComprado).toFixed(2)} €</p>
            </div>
          </div>
        )}

        {items.length > 0 && (
          <div className="flex gap-2 mb-3">
            <button
              onClick={() => setModoPasillos(false)}
              className={`flex-1 text-sm py-1.5 rounded-lg transition-colors ${!modoPasillos ? "bg-emerald-600 text-white" : "bg-zinc-800 text-zinc-400 hover:text-white"}`}
            >
              Por orden
            </button>
            <button
              onClick={() => setModoPasillos(true)}
              className={`flex-1 text-sm py-1.5 rounded-lg transition-colors ${modoPasillos ? "bg-emerald-600 text-white" : "bg-zinc-800 text-zinc-400 hover:text-white"}`}
            >
              🛒 Por pasillos
            </button>
          </div>
        )}

        <div className="flex gap-2">
          <a href={LINK_WHATSAPP} target="_blank" rel="noopener noreferrer" className="flex-1 text-center text-sm bg-zinc-800 hover:bg-zinc-700 text-white px-3 py-2 rounded-lg transition-colors">
            Enviar por WhatsApp
          </a>
        </div>
      </div>

      <div className="p-4 space-y-2">
        {items.length === 0 && (
          <p className="text-zinc-500 text-sm text-center mt-10">
            La cesta esta vacia. Senior Rex espera tus productos.
          </p>
        )}

        {!modoPasillos ? (
          <AnimatePresence>
            {items.map((item) => (
              <CestaItem
                key={item.id}
                item={item}
                nombreAnadido={item.anadido_por ? miembros[item.anadido_por] : undefined}
                onRemove={handleRemove}
                onToggle={handleToggle}
                onCantidad={handleCantidad}
              />
            ))}
          </AnimatePresence>
        ) : (
          <div className="space-y-4">
            {Object.entries(itemsAgrupados)
              .sort((a, b) => a[0].localeCompare(b[0]))
              .map(([categoria, catItems]) => (
                <div key={categoria}>
                  <h2 className="text-xs font-medium text-emerald-400 uppercase tracking-wide mb-2">
                    {categoria} ({catItems.length})
                  </h2>
                  <div className="space-y-2">
                    <AnimatePresence>
                      {catItems.map((item) => (
                        <CestaItem
                          key={item.id}
                          item={item}
                          nombreAnadido={item.anadido_por ? miembros[item.anadido_por] : undefined}
                          onRemove={handleRemove}
                          onToggle={handleToggle}
                onCantidad={handleCantidad}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {aviso && (
        <p role="status" className="fixed top-20 left-4 right-4 z-50 mx-auto max-w-sm text-center rounded-lg border border-emerald-900 bg-emerald-950 px-4 py-3 text-sm text-emerald-100 shadow-xl">
          🦖 {aviso}
        </p>
      )}

      {numComprados > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-20 bg-black border-t border-zinc-800 p-4">
          <button
            onClick={handleTerminar}
            disabled={terminando}
            className="block w-full max-w-md mx-auto bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white py-3 rounded-lg font-medium transition-colors"
          >
            {terminando ? "Guardando..." : `Compra terminada (${numComprados})`}
          </button>
        </div>
      )}
    </main>
  );
}