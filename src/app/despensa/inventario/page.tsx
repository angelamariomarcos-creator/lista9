"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import DibujoPasillo from "@/components/DibujoPasillo";
import { PASILLOS, pasilloDe } from "@/lib/pasillos";
import { createClient } from "@/lib/supabase";
import type { Producto } from "@/lib/use-cesta";
import { NIVELES, useDespensa } from "@/lib/use-despensa";

const CORTO = { casi_sin: "Se acaba", poco: "Poco", suficiente: "De sobra" };
const COLOR = { casi_sin: "bg-carro", poco: "bg-mostaza", suficiente: "bg-rex" };

/** Recorrer la casa pasillo a pasillo y apuntar cuánto queda de cada cosa. Aquí no se avisa a nadie. */
export default function InventarioPage() {
  const router = useRouter();
  const { lineas, cargando, ponerNivel, esperar } = useDespensa();
  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [paso, setPaso] = useState(0);
  const [error, setError] = useState("");
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    createClient()
      .from("products")
      .select("id, nombre, categoria, emoji, precio")
      .order("nombre")
      .then(({ data, error }) => {
        if (error) {
          console.error("Error al cargar los productos:", error);
          setError("No he podido cargar los productos. Recarga la página.");
        }
        setProductos((data as Producto[] | null) ?? []);
      });
  }, []);

  const pasillo = PASILLOS[paso];
  const ultimo = paso === PASILLOS.length - 1;
  const aqui = (productos ?? []).filter((p) => pasilloDe(p.categoria).slug === pasillo.slug);
  const listo = productos !== null && !cargando;

  function ir(a: number) {
    setPaso(a);
    window.scrollTo(0, 0);
  }

  async function marcar(p: Producto, clave: (typeof NIVELES)[number]["clave"]) {
    const ya = lineas.find((l) => l.product_id === p.id)?.estado === clave;
    setError("");
    if (!(await ponerNivel(p.id, ya ? null : clave))) setError(`No he podido guardar ${p.nombre}. Prueba otra vez.`);
  }

  async function terminar() {
    setSaliendo(true);
    await esperar();
    router.push("/despensa");
  }

  return (
    <main className="pb-48">
      <header className={pasillo.fondo}>
        <div className="mx-auto flex max-w-2xl items-end justify-between px-5 pt-3">
          <div className="pb-4">
            <Link href="/despensa" className="-ml-1 flex h-11 w-max items-center px-1 font-semibold underline underline-offset-2">
              Dejarlo aquí
            </Link>
            <h1 className="font-rex text-[34px]/[40px] font-extrabold">{pasillo.nombre}</h1>
            <p className="font-semibold">
              Pasillo {paso + 1} de {PASILLOS.length}. Apuntados: {lineas.length}
            </p>
          </div>
          <DibujoPasillo pasillo={pasillo} className="size-[104px]" />
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-5">
        <div className="sticky top-0 z-10 flex items-center gap-1.5 bg-papel py-2.5 pr-2.5">
          <p className="flex-1 pr-2 text-sm/[18px] text-gris">Lo que no haya, no lo toques.</p>
          {NIVELES.map((n) => (
            <span key={n.clave} aria-hidden="true" className="w-[50px] text-center text-[12px]/[14px] font-bold">
              {CORTO[n.clave]}
            </span>
          ))}
        </div>
        {error && <p role="alert" className="mb-2 rounded-2xl bg-carro px-4 py-3 font-semibold text-white">{error}</p>}
        {!listo && <p className="py-10 text-center text-gris">Abriendo armarios...</p>}
        {listo && (
          <ul className="grid gap-2">
            {aqui.map((p) => {
              const nivel = lineas.find((l) => l.product_id === p.id)?.estado;
              return (
                <li key={p.id} className="flex min-h-[62px] items-center gap-1.5 rounded-[18px] bg-white py-1.5 pl-3 pr-2.5">
                  <span aria-hidden="true" className="text-[26px]">{p.emoji}</span>
                  <p className="min-w-0 flex-1 px-1 text-base/[20px] font-semibold">{p.nombre}</p>
                  {NIVELES.map((n) => (
                    <button
                      key={n.clave}
                      onClick={() => marcar(p, n.clave)}
                      aria-pressed={nivel === n.clave}
                      aria-label={`${p.nombre}: ${n.nombre.toLowerCase()}`}
                      className={`flex h-[46px] w-[50px] flex-none flex-col-reverse items-center justify-center gap-1 rounded-xl border-2 ${nivel === n.clave ? `border-tinta ${COLOR[n.clave]}` : "border-linea bg-white"}`}
                    >
                      {Array.from({ length: n.barras }, (_, i) => (
                        <span key={i} className={`h-1.5 w-5 rounded-full ${nivel !== n.clave ? "bg-[#a9b39a]" : n.clave === "poco" ? "bg-tinta" : "bg-white"}`} />
                      ))}
                    </button>
                  ))}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="pie-fijo z-20 border-t-2 border-tinta bg-papel">
        <div className="mx-auto flex max-w-2xl gap-2 px-5 py-3">
          {paso > 0 && (
            <button onClick={() => ir(paso - 1)} className="h-[54px] flex-none rounded-[18px] border-2 border-tinta bg-white px-5 font-rex text-lg font-bold">
              Atrás
            </button>
          )}
          <button
            onClick={() => (ultimo ? terminar() : ir(paso + 1))}
            disabled={saliendo}
            className="h-[54px] flex-1 rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-lg font-extrabold"
          >
            {ultimo ? "Inventario hecho" : `Siguiente: ${PASILLOS[paso + 1].nombre}`}
          </button>
        </div>
      </div>
    </main>
  );
}
