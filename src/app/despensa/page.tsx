"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Bocadillo from "@/components/Bocadillo";
import BotonVoz from "@/components/BotonVoz";
import HojaDictar, { Micro, type Dictado } from "@/components/HojaDictar";
import HojaExistencias from "@/components/HojaExistencias";
import Rex from "@/components/Rex";
import { notificarSeAcaba } from "@/lib/notificar";
import { useRex } from "@/lib/rex";
import { useCesta } from "@/lib/use-cesta";
import { falta, guardarExistencias, leerDudas, useDespensa, type Duda, type Existencias, type LineaDespensa } from "@/lib/use-despensa";
import { decir } from "@/lib/voz";

export default function DespensaPage() {
  const { lineas, cargando, de, poner, refrescar } = useDespensa();
  const cesta = useCesta("cesta-despensa");
  const [abierta, setAbierta] = useState<LineaDespensa | null>(null);
  const [dictando, setDictando] = useState(false);
  const [anadiendo, setAnadiendo] = useState(false);
  const [respuesta, setRespuesta] = useState("");
  const [dudas, setDudas] = useState<Duda[]>([]);

  useEffect(() => {
    leerDudas().then(setDudas);
  }, []);

  const porNombre = (a: LineaDespensa, b: LineaDespensa) => (a.products?.nombre ?? "").localeCompare(b.products?.nombre ?? "", "es");
  const seAcaban = lineas.filter(falta).sort(porNombre);
  const hay = lineas.filter((l) => !falta(l)).sort(porNombre);
  const baldas = [
    { nombre: "Falta", items: seAcaban, color: "bg-carro" },
    { nombre: "En casa", items: hay, color: "bg-rex" },
  ];
  const contexto = seAcaban.length > 0 ? "despensa_falta" : "despensa_bien";
  const frases = useRex(cargando || lineas.length === 0 ? [] : [contexto]);
  const dice = respuesta || (lineas.length === 0 && !cargando ? "Balda vacía. Haced inventario y hablamos." : frases[contexto]);

  const enCesta = (l: LineaDespensa) => cesta.lineas.some((c) => c.product_id === l.product_id && !c.comprado);
  const porAnadir = seAcaban.filter((l) => !enCesta(l));

  async function cambiar(p: { id: string; nombre: string; emoji: string }, e: Pick<Existencias, "cantidad"> & Partial<Existencias> | null) {
    const antes = de(p.id);
    setAbierta(null);
    setDudas((prev) => prev.filter((d) => d.product_id !== p.id));
    const bien = await poner(p, e);
    if (!bien) setRespuesta("No se ha guardado. Prueba otra vez.");
    else if (e && falta({ minimo: antes?.minimo ?? 1, ...e }) && !(antes && falta(antes))) notificarSeAcaba(p.id, p.nombre);
  }

  async function guardarDictado(cosas: Dictado[]): Promise<boolean> {
    if (!(await guardarExistencias(cosas.map((c) => ({ id: c.producto.id, cantidad: c.cantidad, minimo: c.minimo }))))) return false;
    await refrescar();
    setRespuesta(cosas.length === 1 ? "Apuntado. Una cosa menos que recordar." : `${cosas.length} cosas apuntadas. Yo sí que tengo memoria.`);
    leerDudas().then(setDudas);
    return true;
  }

  async function anadirTodo() {
    setAnadiendo(true);
    let ultima: string | null = null;
    let fallos = 0;
    for (const l of porAnadir) {
      const frase = await cesta.anadirVarios({ id: l.product_id, nombre: l.products?.nombre ?? "Producto", emoji: l.products?.emoji ?? "🛒", categoria: "", precio: 0 }, l.minimo - l.cantidad);
      if (frase) ultima = frase;
      else fallos += 1;
    }
    setAnadiendo(false);
    if (fallos === 0) decir(ultima);
    setRespuesta(fallos > 0 ? "No he podido añadirlo todo. Prueba otra vez." : (ultima ?? ""));
  }

  return (
    <main className="pb-28">
      <header className="overflow-hidden bg-rex">
        <div className="ancho relative h-[186px]">
          <Rex key={contexto} gesto={seAcaban.length > 0 ? "duda" : "si"} className="absolute right-1.5 top-2.5 w-[142px]" />
          <div className="flex items-center gap-3 px-5 pt-3.5 lg:px-0">
            <h1 className="font-rex text-[32px]/[44px] font-extrabold text-white">Despensa</h1>
            <BotonVoz corto />
          </div>
          {dice && (
            <div aria-live="polite" className="absolute left-5 top-[66px] w-[calc(100%-184px)] sm:left-auto sm:right-[178px] sm:w-max sm:max-w-md">
              <Bocadillo key={dice}>{dice}</Bocadillo>
            </div>
          )}
        </div>
      </header>

      <div className="ancho px-5 pt-5">
        {cargando && <p className="py-10 text-center text-gris">Abriendo el armario...</p>}
        {!cargando && lineas.length === 0 && (
          <p className="mx-auto mb-4 max-w-md text-center text-gris">Abre la nevera y ve diciendo lo que hay y cuántos. Si no dices cuántos, Rex apunta uno.</p>
        )}
        {!cargando && (
          <div className="mx-auto mb-8 flex max-w-md flex-col gap-2.5">
            <button onClick={() => setDictando(true)} className="flex h-[58px] items-center justify-center gap-2.5 rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-xl font-extrabold">
              <Micro />
              Dictar lo que hay
            </button>
            {lineas.length === 0 && (
              <Link href="/despensa/inventario" className="flex h-[52px] items-center justify-center rounded-[18px] border-2 border-tinta bg-white font-rex text-lg font-bold">
                Hacer inventario a mano
              </Link>
            )}
          </div>
        )}
        {dudas.length > 0 && (
          <section className="mb-8">
            <h2 className="font-rex text-xl font-bold">¿Queda de esto?</h2>
            <p className="mb-2 text-gris">Por lo que suele durar, yo diría que no.</p>
            <ul className="grid gap-2 lg:grid-cols-2">
              {dudas.slice(0, 6).map((d) => (
                <li key={d.product_id} className="flex min-h-[70px] items-center gap-2 rounded-[18px] bg-white py-2 pl-3 pr-2.5">
                  <span aria-hidden="true" className="text-3xl">{d.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[17px]/[21px] font-semibold">{d.nombre}</p>
                    <p className="text-sm text-gris">{d.dias === 1 ? "Hace 1 día" : `Hace ${d.dias} días`}</p>
                  </div>
                  <button
                    onClick={() => cambiar({ ...d, id: d.product_id }, { cantidad: de(d.product_id)?.minimo ?? 1 })}
                    aria-label={`Queda ${d.nombre}`}
                    className="h-11 flex-none rounded-full border-2 border-tinta bg-white px-3 font-rex font-bold"
                  >
                    Sí queda
                  </button>
                  <button onClick={() => cambiar({ ...d, id: d.product_id }, { cantidad: 0 })} aria-label={`No queda ${d.nombre}`} className="h-11 flex-none rounded-full border-2 border-tinta bg-mostaza px-4 font-rex font-bold">
                    No
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="flex flex-col gap-8 lg:grid lg:grid-cols-2 lg:items-start">
          {baldas.map(({ nombre, items, color }) =>
            items.length === 0 ? null : (
              <section key={nombre}>
                <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <h2 className="font-rex text-xl font-bold">{nombre}</h2>
                  {items === seAcaban && (
                    <button onClick={anadirTodo} disabled={anadiendo || porAnadir.length === 0} className="h-11 flex-none whitespace-nowrap rounded-full border-2 border-tinta bg-mostaza px-4 font-rex font-bold disabled:bg-white">
                      {anadiendo ? "Añadiendo..." : porAnadir.length === 0 ? "En la cesta ✓" : "Todo a la cesta"}
                    </button>
                  )}
                </div>
                <ul className="grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-6 lg:grid-cols-4 min-[100rem]:grid-cols-6">
                  {items.map((l) => (
                    <li key={l.id} className="flex">
                      <button onClick={() => setAbierta(l)} aria-label={`${l.products?.nombre}: hay ${l.cantidad}${l.minimo > 1 ? `, mínimo ${l.minimo}` : ""}. Cambiar`} className="flex w-full flex-col items-center justify-end pt-2">
                        <span className="text-center text-[13px]/[16px] font-semibold">{l.products?.nombre}</span>
                        <span className="relative">
                          <span aria-hidden="true" className={`block text-[42px]/[50px] ${l.cantidad === 0 ? "opacity-35 grayscale" : ""}`}>{l.products?.emoji}</span>
                          <span aria-hidden="true" className={`absolute -right-3 bottom-0.5 min-w-6 rounded-full border-2 border-tinta px-1 text-center font-rex text-sm/[20px] font-extrabold ${falta(l) ? "bg-carro text-white" : "bg-white"}`}>{l.cantidad}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <div aria-hidden="true" className={`h-3.5 rounded border-2 border-tinta ${color}`} />
              </section>
            )
          )}
        </div>
        {lineas.length > 0 && (
          <Link href="/despensa/inventario" className="mt-8 flex h-[52px] items-center justify-center rounded-[18px] border-2 border-tinta bg-white font-rex text-lg font-bold">
            Repasar el inventario
          </Link>
        )}
      </div>

      {dictando && <HojaDictar modo="despensa" onGuardar={guardarDictado} onCerrar={() => setDictando(false)} />}

      {abierta && (
        <HojaExistencias
          productId={abierta.product_id}
          nombre={abierta.products?.nombre ?? "Producto"}
          actual={abierta}
          onCerrar={() => setAbierta(null)}
          onGuardar={(e) => cambiar({ id: abierta.product_id, nombre: abierta.products?.nombre ?? "Producto", emoji: abierta.products?.emoji ?? "🛒" }, e)}
        />
      )}
    </main>
  );
}
