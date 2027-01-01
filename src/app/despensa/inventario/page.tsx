"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Contador from "@/components/Contador";
import DibujoPasillo from "@/components/DibujoPasillo";
import { PASILLOS, pasilloDe } from "@/lib/pasillos";
import { leerCatalogo } from "@/lib/lecturas";
import type { Producto } from "@/lib/use-cesta";
import { falta, useDespensa } from "@/lib/use-despensa";

/** Recorrer la casa pasillo a pasillo y apuntar cuánto hay de cada cosa. Aquí no se avisa a nadie. */
export default function InventarioPage() {
  const router = useRouter();
  const { lineas, cargando, de, poner, esperar } = useDespensa();
  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [paso, setPaso] = useState(0);
  const [error, setError] = useState("");
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    leerCatalogo()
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

  async function contar(p: Producto, cantidad: number | null) {
    setError("");
    if (!(await poner(p, cantidad === null ? null : { cantidad }))) setError(`No he podido guardar ${p.nombre}. Prueba otra vez.`);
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
        <p className="py-3 text-gris">Pon cuántos hay. Un cero es que falta; lo que no uséis, no lo toques.</p>
        {error && <p role="alert" className="mb-2 rounded-2xl bg-carro px-4 py-3 font-semibold text-white">{error}</p>}
        {!listo && <p className="py-10 text-center text-gris">Abriendo armarios...</p>}
        {listo && (
          <ul className="grid gap-2">
            {aqui.map((p) => {
              const l = de(p.id);
              return (
                <li key={p.id} className="flex min-h-[62px] items-center gap-1.5 rounded-[18px] bg-white py-1.5 pl-3 pr-2.5">
                  <span aria-hidden="true" className="text-[26px]">{p.emoji}</span>
                  <p className="min-w-0 flex-1 px-1 text-base/[20px] font-semibold">{p.nombre}</p>
                  <Contador valor={l?.cantidad ?? null} etiqueta={p.nombre} falta={l && falta(l)} vacio onCambiar={(n) => contar(p, n)} />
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
