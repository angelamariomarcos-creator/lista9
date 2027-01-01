"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import BarrasNivel from "@/components/BarrasNivel";
import Bocadillo from "@/components/Bocadillo";
import BotonVoz from "@/components/BotonVoz";
import HojaDictar, { Micro, type Dictado } from "@/components/HojaDictar";
import HojaNivel from "@/components/HojaNivel";
import Rex from "@/components/Rex";
import { notificarSeAcaba } from "@/lib/notificar";
import { useRex } from "@/lib/rex";
import { useCesta } from "@/lib/use-cesta";
import { NIVELES, leerDudas, useDespensa, type Duda, type LineaDespensa, type Nivel } from "@/lib/use-despensa";
import { decir } from "@/lib/voz";

export default function DespensaPage() {
  const { lineas, cargando, ponerNivel, ponerVarios } = useDespensa();
  const cesta = useCesta("cesta-despensa");
  const [abierta, setAbierta] = useState<LineaDespensa | null>(null);
  const [dictando, setDictando] = useState(false);
  const [anadiendo, setAnadiendo] = useState(false);
  const [respuesta, setRespuesta] = useState("");
  const [dudas, setDudas] = useState<Duda[]>([]);

  useEffect(() => {
    leerDudas().then(setDudas);
  }, []);

  const seAcaban = lineas.filter((l) => l.estado === "casi_sin");
  const contexto = seAcaban.length > 0 ? "despensa_falta" : "despensa_bien";
  const frases = useRex(cargando || lineas.length === 0 ? [] : [contexto]);
  const dice = respuesta || (lineas.length === 0 && !cargando ? "Balda vacía. Haced inventario y hablamos." : frases[contexto]);

  const enCesta = (l: LineaDespensa) => cesta.lineas.some((c) => c.product_id === l.product_id && !c.comprado);
  const porAnadir = seAcaban.filter((l) => !enCesta(l));

  async function cambiar(id: string, nombre: string, nivel: Nivel | null) {
    const antes = lineas.find((l) => l.product_id === id)?.estado;
    setAbierta(null);
    setDudas((prev) => prev.filter((d) => d.product_id !== id));
    const bien = await ponerNivel(id, nivel);
    if (!bien) setRespuesta("No se ha guardado. Prueba otra vez.");
    else if (nivel === "casi_sin" && antes !== nivel) notificarSeAcaba(id, nombre);
  }

  async function guardarDictado(cosas: Dictado[]): Promise<boolean> {
    if (!(await ponerVarios(cosas))) return false;
    setRespuesta(cosas.length === 1 ? "Apuntado. Una cosa menos que recordar." : `${cosas.length} cosas apuntadas. Yo sí que tengo memoria.`);
    leerDudas().then(setDudas);
    return true;
  }

  async function anadirTodo() {
    setAnadiendo(true);
    let ultima: string | null = null;
    let fallos = 0;
    for (const l of porAnadir) {
      const frase = await cesta.anadir({ id: l.product_id, nombre: l.products?.nombre ?? "Producto" });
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
          <p className="mx-auto mb-4 max-w-md text-center text-gris">Abre la nevera y los armarios y ve diciendo lo que ves. Rex lo apunta.</p>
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
            <h2 className="font-rex text-xl font-bold">Rex sospecha</h2>
            <p className="mb-2 text-gris">Por lo que soléis comprar, esto ya tocaría.</p>
            <ul className="grid gap-2 lg:grid-cols-2">
              {dudas.slice(0, 6).map((d) => (
                <li key={d.product_id} className="flex min-h-[70px] items-center gap-2 rounded-[18px] bg-white py-2 pl-3 pr-2.5">
                  <span aria-hidden="true" className="text-3xl">{d.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[17px]/[21px] font-semibold">{d.nombre}</p>
                    <p className="text-sm text-gris">Hace {d.dias} días</p>
                  </div>
                  <button
                    onClick={() => cambiar(d.product_id, d.nombre, lineas.find((l) => l.product_id === d.product_id)?.estado ?? "suficiente")}
                    aria-label={`Queda ${d.nombre}`}
                    className="h-11 flex-none rounded-full border-2 border-tinta bg-white px-3 font-rex font-bold"
                  >
                    Queda
                  </button>
                  <button onClick={() => cambiar(d.product_id, d.nombre, "casi_sin")} aria-label={`Se acaba ${d.nombre}`} className="h-11 flex-none rounded-full border-2 border-tinta bg-mostaza px-3 font-rex font-bold">
                    Se acaba
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="flex flex-col gap-8 lg:grid lg:grid-cols-3 lg:items-start">
          {lineas.length > 0 &&
            NIVELES.map((n) => {
              const items = lineas.filter((l) => l.estado === n.clave);
              if (items.length === 0) return null;
              return (
                <section key={n.clave}>
                  <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <div className="flex items-center gap-3">
                      <h2 className="font-rex text-xl font-bold">{n.nombre}</h2>
                      <BarrasNivel barras={n.barras} />
                    </div>
                    {n.clave === "casi_sin" && (
                      <button onClick={anadirTodo} disabled={anadiendo || porAnadir.length === 0} className="h-11 flex-none whitespace-nowrap rounded-full border-2 border-tinta bg-mostaza px-4 font-rex font-bold disabled:bg-white">
                        {anadiendo ? "Añadiendo..." : porAnadir.length === 0 ? "En la cesta ✓" : "Todo a la cesta"}
                      </button>
                    )}
                  </div>
                  <ul className="grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-6 lg:grid-cols-3">
                    {items.map((l) => (
                      <li key={l.id} className="flex">
                        <button onClick={() => setAbierta(l)} aria-label={`${l.products?.nombre}: ${n.nombre.toLowerCase()}. Cambiar`} className="flex w-full flex-col items-center justify-end pt-2">
                          <span className="text-center text-[13px]/[16px] font-semibold">{l.products?.nombre}</span>
                          <span aria-hidden="true" className="text-[42px]/[50px]">{l.products?.emoji}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div aria-hidden="true" className={`h-3.5 rounded border-2 border-tinta ${n.balda}`} />
                </section>
              );
            })}
        </div>
        {lineas.length > 0 && (
          <Link href="/despensa/inventario" className="mt-8 flex h-[52px] items-center justify-center rounded-[18px] border-2 border-tinta bg-white font-rex text-lg font-bold">
            Repasar el inventario
          </Link>
        )}
      </div>

      {dictando && <HojaDictar modo="despensa" onGuardar={guardarDictado} onCerrar={() => setDictando(false)} />}

      {abierta && (
        <HojaNivel
          nombre={abierta.products?.nombre ?? "Producto"}
          actual={abierta.estado}
          onCerrar={() => setAbierta(null)}
          onElegir={(n) => cambiar(abierta.product_id, abierta.products?.nombre ?? "Producto", n)}
        />
      )}
    </main>
  );
}
