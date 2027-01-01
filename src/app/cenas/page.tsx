"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Bocadillo from "@/components/Bocadillo";
import BotonVoz from "@/components/BotonVoz";
import HojaEditarPlato from "@/components/HojaEditarPlato";
import HojaPlato, { type Donde, type Plato } from "@/components/HojaPlato";
import Rex from "@/components/Rex";
import Volver from "@/components/Volver";
import { leerCatalogo, leerPlatos } from "@/lib/lecturas";
import { useRex } from "@/lib/rex";
import { createClient } from "@/lib/supabase";
import { useCesta, type Producto } from "@/lib/use-cesta";
import { useDespensa } from "@/lib/use-despensa";
import { decir } from "@/lib/voz";

type Fila = Omit<Plato, "productos"> & { plato_productos: { products: Producto | null }[] };

const juntar = (nombres: string[]) => (nombres.length > 1 ? `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}` : nombres[0]);

/** Los platos de la casa, primero los que se pueden hacer con lo que hay. */
export default function CenasPage() {
  const cesta = useCesta("cesta-cenas");
  const despensa = useDespensa();
  const frases = useRex(["cenas"]);
  const [platos, setPlatos] = useState<Plato[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [catalogo, setCatalogo] = useState<Producto[]>([]);
  const [respuesta, setRespuesta] = useState("");
  const [abierto, setAbierto] = useState<Plato | null>(null);
  const [editando, setEditando] = useState<Plato | "nuevo" | null>(null);
  const [anterior, setAnterior] = useState("");

  const cargar = useCallback(
    () =>
      leerPlatos().then(({ data, error }) => {
        setFallo(!!error);
        if (error) return console.error("Error al cargar los platos:", error);
        setPlatos((data as unknown as Fila[]).map(({ plato_productos, ...p }) => ({ ...p, productos: plato_productos.flatMap((x) => x.products ?? []) })));
      }),
    []
  );

  useEffect(() => {
    cargar();
    leerCatalogo().then(({ data }) => setCatalogo((data as Producto[] | null) ?? []));
  }, [cargar]);

  function donde(id: string): Donde {
    if (cesta.lineas.some((l) => l.product_id === id)) return "cesta";
    return despensa.lineas.some((l) => l.product_id === id && l.estado !== "casi_sin") ? "casa" : "falta";
  }
  const queFalta = (p: Plato) => p.productos.filter((x) => donde(x.id) === "falta");
  const ordenados = [...(platos ?? [])].sort(
    (a, b) => queFalta(a).length - queFalta(b).length || (a.ultima_vez ?? "").localeCompare(b.ultima_vez ?? "") || a.nombre.localeCompare(b.nombre)
  );

  /** Rex elige entre los que están más a mano, sin repetir el que acaba de decir. */
  function elegir() {
    const candidatos = ordenados.filter((p) => p.id !== anterior).slice(0, 5);
    const plato = candidatos[Math.floor(Math.random() * candidatos.length)];
    if (!plato) return;
    setAnterior(plato.id);
    setAbierto(plato);
  }

  async function echar(plato: Plato, productos: Producto[]) {
    setAbierto(null);
    setPlatos((prev) => prev?.map((p) => (p.id === plato.id ? { ...p, ultima_vez: new Date().toISOString() } : p)) ?? null);
    createClient()
      .from("platos")
      .update({ ultima_vez: new Date().toISOString() })
      .eq("id", plato.id)
      .then(({ error }) => {
        if (error) console.error("No se ha apuntado cuándo se cenó:", error);
      });
    if (productos.length === 0) return setRespuesta(`Marchando: ${plato.nombre.toLowerCase()}. Ya no hay excusa.`);

    let ultima: string | null = null;
    let fallos = 0;
    for (const p of productos) {
      const frase = await cesta.anadir(p);
      if (frase) ultima = frase;
      else fallos += 1;
    }
    if (fallos > 0) return setRespuesta("No he podido echarlo todo a la cesta. Prueba otra vez.");
    decir(ultima);
    setRespuesta(ultima ?? "");
  }

  const dice = respuesta || frases.cenas;

  return (
    <main className="pb-28">
      <header className="overflow-hidden bg-rex">
        <div className="ancho relative h-[200px]">
          <Rex className="absolute right-1.5 top-6 w-[142px]" />
          <div className="flex items-center gap-2 px-3.5 pt-2 lg:px-0">
            <Volver claro />
            <BotonVoz />
          </div>
          <h1 className="px-5 font-rex text-[28px]/[34px] font-extrabold text-white lg:px-0">¿Qué cenamos?</h1>
          {dice && (
            <div aria-live="polite" className="absolute left-5 top-[96px] w-[calc(100%-184px)] sm:left-auto sm:right-[178px] sm:w-max sm:max-w-md">
              <Bocadillo key={dice}>{dice}</Bocadillo>
            </div>
          )}
        </div>
      </header>

      <div className="ancho px-5 pt-5">
        {platos === null && !fallo && <p className="py-10 text-center text-gris">Mirando qué hay...</p>}
        {platos === null && fallo && (
          <p className="py-10 text-center">
            No he podido cargar los platos.{" "}
            <button onClick={cargar} className="font-semibold underline">Reintentar</button>
          </p>
        )}
        {platos !== null && (
          <>
            {platos.length > 0 && (
              <button onClick={elegir} className="h-[58px] w-full max-w-md rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-xl font-extrabold">
                Que elija Rex
              </button>
            )}
            {!despensa.cargando && despensa.lineas.length === 0 && (
              <p className="mt-3 text-gris">
                No sé qué hay en casa.{" "}
                <Link href="/despensa/inventario" className="font-semibold text-tinta underline">Haced inventario</Link> y os diré qué podéis cenar sin comprar nada.
              </p>
            )}
            <ul className="mt-5 grid gap-2 sm:grid-cols-2 lg:gap-3">
              {ordenados.map((p) => {
                const falta = queFalta(p).map((x) => x.nombre);
                const porComprar = p.productos.some((x) => donde(x.id) === "cesta");
                return (
                  <li key={p.id}>
                    <button onClick={() => setAbierto(p)} className="flex h-full min-h-[72px] w-full items-center gap-3 rounded-[18px] bg-white px-3.5 py-2.5 text-left">
                      <span aria-hidden="true" className="text-4xl">{p.emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[17px]/[21px] font-semibold">{p.nombre}</span>
                        <span className={`block text-[15px]/[20px] ${falta.length === 0 && !porComprar ? "font-semibold text-rex-oscuro" : "text-gris"}`}>
                          {falta.length === 0 ? (porComprar ? "Lo que falta ya está en la cesta" : "Listo para hacer") : falta.length <= 2 ? `Falta: ${juntar(falta)}` : `Faltan ${falta.length} cosas`}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <button onClick={() => setEditando("nuevo")} className="mt-5 h-[52px] w-full max-w-md rounded-[18px] border-2 border-tinta bg-white font-rex text-lg font-bold">
              Añadir un plato nuestro
            </button>
          </>
        )}
      </div>

      {abierto && (
        <HojaPlato
          key={abierto.id}
          plato={abierto}
          donde={donde}
          onAnadir={(productos) => echar(abierto, productos)}
          onEditar={() => {
            setEditando(abierto);
            setAbierto(null);
          }}
          onCerrar={() => setAbierto(null)}
        />
      )}
      {editando && (
        <HojaEditarPlato
          plato={editando === "nuevo" ? null : editando}
          catalogo={catalogo}
          onGuardado={() => {
            setEditando(null);
            cargar();
          }}
          onCerrar={() => setEditando(null)}
        />
      )}
    </main>
  );
}
