"use client";

import { useEffect, useState } from "react";
import BotonFavorito from "@/components/BotonFavorito";
import Bocadillo from "@/components/Bocadillo";
import BotonVoz from "@/components/BotonVoz";
import Rex from "@/components/Rex";
import Volver from "@/components/Volver";
import { useRex } from "@/lib/rex";
import { createClient } from "@/lib/supabase";
import { useFavoritos } from "@/lib/use-favoritos";
import { useCesta } from "@/lib/use-cesta";
import { decir } from "@/lib/voz";

type Fila = { id: string; nombre: string; emoji: string; veces: number; ultima: string };

export default function HistorialPage() {
  const favoritos = useFavoritos();
  const cesta = useCesta("cesta-historial");
  const frases = useRex(["historial"]);
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [miembros, setMiembros] = useState<{ user_id: string; nombre: string }[]>([]);
  const [respuesta, setRespuesta] = useState("");
  const [anadiendo, setAnadiendo] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("historial_compras")
      .select("product_id, fecha, products(nombre, emoji)")
      .order("fecha", { ascending: false })
      .then(({ data, error }) => {
        if (error) console.error("Error al cargar el historial:", error);
        const conteo = new Map<string, Fila>();
        for (const h of (data ?? []) as unknown as { product_id: string; fecha: string; products: { nombre: string; emoji: string } | null }[]) {
          if (!h.products) continue;
          const f = conteo.get(h.product_id) ?? { id: h.product_id, ...h.products, veces: 0, ultima: h.fecha };
          f.veces += 1;
          conteo.set(h.product_id, f);
        }
        setFilas([...conteo.values()].sort((a, b) => b.veces - a.veces));
      });
    supabase
      .from("family_members")
      .select("user_id, nombre")
      .then(({ data }) => setMiembros((data ?? []).filter((m) => m.user_id && m.nombre)));
  }, []);

  async function anadir(f: Fila) {
    setAnadiendo(f.id);
    const frase = await cesta.anadir(f);
    decir(frase);
    setAnadiendo(null);
    setRespuesta(frase ?? `No he podido añadir ${f.nombre}. Prueba otra vez.`);
  }

  const pedidos = miembros
    .map((m) => ({ ...m, total: cesta.lineas.filter((l) => l.anadido_por === m.user_id).reduce((acc, l) => acc + l.cantidad, 0) }))
    .sort((a, b) => b.total - a.total);
  const maximo = Math.max(...pedidos.map((p) => p.total), 1);
  const dice = respuesta || frases.historial;

  return (
    <main className="pb-28">
      <header className="overflow-hidden bg-rex">
        <div className="ancho relative h-[196px] px-5 pt-2 text-white">
          <Rex className="absolute right-1 top-8 w-[142px]" />
          <div className="flex items-center gap-2">
            <Volver claro />
            <BotonVoz />
          </div>
          <h1 className="font-rex text-[28px]/[32px] font-extrabold">Lo de siempre</h1>
          {dice && (
            <div aria-live="polite" className="absolute left-5 top-[92px] w-[calc(100%-184px)] sm:left-auto sm:right-[178px] sm:w-max sm:max-w-md">
              <Bocadillo key={dice}>{dice}</Bocadillo>
            </div>
          )}
        </div>
      </header>

      <div className="ancho px-5 pt-5">
        {pedidos.some((p) => p.total > 0) && (
          <section className="mb-6">
            <h2 className="mb-2 font-rex text-[19px] font-bold">Quién llena la cesta</h2>
            <ul className="flex flex-col gap-2">
              {pedidos.map((p) => (
                <li key={p.user_id}>
                  <div className="flex justify-between font-semibold"><span>{p.nombre}</span><span>{p.total}</span></div>
                  <div className="h-3 overflow-hidden rounded-full bg-[#dde3d2]"><div className="h-full rounded-full bg-rex" style={{ width: `${(p.total / maximo) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <h2 className="mb-2 font-rex text-[19px] font-bold">Lo que más compráis</h2>
        {filas === null && <p className="py-8 text-center text-gris">Buscando tickets viejos...</p>}
        {filas?.length === 0 && <p className="py-8 text-center text-gris">Cuando terminéis una compra, aparecerá aquí.</p>}
        <ol className="grid gap-2 lg:grid-cols-2 min-[112rem]:grid-cols-3">
          {filas?.map((f) => {
            const linea = cesta.lineas.find((l) => l.product_id === f.id && !l.comprado);
            return (
              <li key={f.id} className="flex min-h-[68px] items-center gap-3 rounded-[18px] bg-white py-2 pl-3.5 pr-2.5">
                <BotonFavorito nombre={f.nombre} emoji={f.emoji} favorito={favoritos.ids.includes(f.id)} onAlternar={() => favoritos.alternar(f.id)} />
                <div className="min-w-0 flex-1">
                  <p className="text-[17px]/[21px] font-semibold">{f.nombre}</p>
                  <p className="text-sm text-gris">
                    {f.veces === 1 ? "1 vez" : `${f.veces} veces`}, la última el {new Date(f.ultima).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}
                  </p>
                </div>
                <button onClick={() => anadir(f)} disabled={anadiendo === f.id} aria-label={`Añadir ${f.nombre} a la cesta`} className={`flex h-12 min-w-12 flex-none items-center justify-center rounded-full px-3 font-rex font-bold disabled:opacity-50 ${linea ? "border-2 border-tinta bg-mostaza text-xl" : "bg-rex text-3xl text-white"}`}>
                  {linea ? `×${linea.cantidad}` : "+"}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </main>
  );
}
