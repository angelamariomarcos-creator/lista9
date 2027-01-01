"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Bocadillo from "@/components/Bocadillo";
import BotonVoz from "@/components/BotonVoz";
import Cantidad from "@/components/Cantidad";
import CompraTerminada, { type ResumenCompra } from "@/components/CompraTerminada";
import DibujoPasillo from "@/components/DibujoPasillo";
import Fotos from "@/components/Fotos";
import Hoja from "@/components/Hoja";
import HojaFotos from "@/components/HojaFotos";
import Rex from "@/components/Rex";
import { useFotos } from "@/lib/fotos";
import { euros } from "@/lib/familia";
import { ordenPasillo, pasilloDe } from "@/lib/pasillos";
import { pedirFrases, useRex } from "@/lib/rex";
import { leerMiembros } from "@/lib/lecturas";
import { useCesta, type LineaCesta } from "@/lib/use-cesta";
import { decir } from "@/lib/voz";

/** La lista escrita, por pasillos, para mandarla por WhatsApp. Lo que ya está en el carro no va. */
function enlaceWhatsApp(grupos: ReturnType<typeof agrupar>): string {
  const pasillos = grupos.flatMap(({ pasillo, items }) => {
    const faltan = items.filter((l) => !l.comprado);
    if (faltan.length === 0) return [];
    return `*${pasillo.nombre}*\n${faltan.map((l) => `• ${l.products?.nombre}${l.cantidad > 1 ? ` (${l.cantidad})` : ""}`).join("\n")}`;
  });
  return `https://wa.me/?text=${encodeURIComponent(["🦖 Senior Rex te manda la compra:", ...pasillos, "https://lista9.vercel.app/cesta"].join("\n\n"))}`;
}

const COLORES = ["bg-[#dcebc9]", "bg-[#fadbd5]", "bg-[#d3e9f7]", "bg-[#f8e3b8]", "bg-[#e6dcf5]"];

export default function CestaPage() {
  const cesta = useCesta("cesta-compra");
  const [miembros, setMiembros] = useState<{ id: string; nombre: string }[]>([]);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [mirando, setMirando] = useState<LineaCesta | null>(null);
  const fotos = useFotos();
  const [vaciando, setVaciando] = useState(false);
  const [terminando, setTerminando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [resumen, setResumen] = useState<ResumenCompra | null>(null);

  useEffect(() => {
    leerMiembros()
      .then(({ data }) => {
        if (data) setMiembros(data.filter((m) => m.user_id && m.nombre).map((m) => ({ id: m.user_id, nombre: m.nombre })));
      });
  }, []);

  const { lineas } = cesta;
  const grupos = agrupar(lineas);
  const vacia = !cesta.cargando && !cesta.fallo && lineas.length === 0;
  const frases = useRex(vacia ? ["cesta_vacia"] : grupos.map((g) => `cesta:${g.pasillo.nombre}`));

  if (resumen) return <CompraTerminada {...resumen} />;

  const hechos = lineas.filter((l) => l.comprado);
  const linea = lineas.find((l) => l.id === abierta);

  async function probar(accion: Promise<boolean>) {
    setAviso("");
    if (!(await accion)) setAviso("No se ha guardado. Prueba otra vez.");
  }

  async function terminar() {
    setTerminando(true);
    setAviso("");
    const total = hechos.reduce((acc, l) => acc + Number(l.products?.precio ?? 0) * l.cantidad, 0);
    const guardados = await cesta.terminar();
    if (guardados === null) {
      setTerminando(false);
      setAviso("No he podido guardar la compra. No se ha perdido nada, prueba otra vez.");
      return;
    }
    const { compra = "Sin cobertura, pero la compra está hecha. En cuanto haya señal lo dejo todo guardado." } = await pedirFrases(["compra"]);
    decir(compra);
    window.scrollTo(0, 0);
    setResumen({ frase: compra, guardados, pendientes: lineas.length - hechos.length, total });
  }

  return (
    <main className={hechos.length > 0 ? "pb-48" : "pb-28"}>
      <header className="sticky top-0 z-10 bg-rex text-white">
        <div className="ancho px-5 pb-4 pt-3">
          <div className="flex items-center justify-between">
            <h1 className="font-rex text-[32px]/[44px] font-extrabold">Cesta</h1>
            <div className="flex items-center gap-2">
              <BotonVoz />
              {lineas.length > 0 && (
                <a href={enlaceWhatsApp(grupos)} target="_blank" rel="noopener noreferrer" aria-label="Enviar la lista por WhatsApp" className="flex size-11 items-center justify-center rounded-full bg-rex-oscuro">
                  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 15 V3 M7 8 L12 3 L17 8 M5 13 V21 H19 V13" />
                  </svg>
                </a>
              )}
            </div>
          </div>
          {lineas.length > 0 && (
            <>
              <div className="flex items-baseline justify-between">
                <span className="text-[17px] font-semibold">{hechos.length} de {lineas.length} en el carro</span>
                <span className="font-rex text-[26px] font-extrabold">{euros(cesta.total)}</span>
              </div>
              <div role="progressbar" aria-label="Compra hecha" aria-valuemin={0} aria-valuemax={lineas.length} aria-valuenow={hechos.length} className="mt-1 h-4 overflow-hidden rounded-lg border-2 border-tinta bg-white">
                <div className="h-full bg-mostaza transition-[width] motion-reduce:transition-none" style={{ width: `${(hechos.length / lineas.length) * 100}%` }} />
              </div>
            </>
          )}
        </div>
      </header>

      <div className="ancho px-5 pt-4">
        {cesta.cargando && <p className="py-10 text-center text-gris">Trayendo el carro...</p>}
        {cesta.fallo && lineas.length === 0 && (
          <p className="py-10 text-center">
            No he podido cargar la cesta.{" "}
            <button onClick={cesta.cargar} className="font-semibold underline">Reintentar</button>
          </p>
        )}
        {vacia && (
          <div className="pt-6">
            <div className="relative mb-6 h-[204px] overflow-hidden border-b-2 border-tinta">
              <Rex gesto="duda" className="absolute left-0 top-0 w-[150px]" />
              {frases.cesta_vacia && (
                <div className="absolute left-[176px] right-0 top-10">
                  <Bocadillo cola="izquierda">{frases.cesta_vacia}</Bocadillo>
                </div>
              )}
            </div>
            <Link href="/" className="flex h-[58px] items-center justify-center rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-xl font-extrabold">
              Añadir productos
            </Link>
          </div>
        )}

        <div className="gap-6 lg:columns-2 min-[100rem]:columns-3">
          {grupos.map(({ pasillo, items }) => (
            <section key={pasillo.slug} className="mb-4 break-inside-avoid lg:mb-6">
              <div className="mb-1.5 flex items-center gap-2.5">
                <DibujoPasillo pasillo={pasillo} className="size-[50px] flex-none" />
                <div className="min-w-0">
                  <h2 className="font-rex text-xl/[23px] font-bold">{pasillo.nombre}</h2>
                  <p className="text-sm/[18px] text-[#3c4634]">{frases[`cesta:${pasillo.nombre}`]}</p>
                </div>
              </div>
              <ul className="overflow-hidden rounded-[18px] bg-white">
                {items.map((l) => {
                  const nombre = l.products?.nombre ?? "Producto";
                  const quien = miembros.findIndex((m) => m.id === l.anadido_por);
                  const suyas = fotos.de(l.product_id);
                  return (
                    <li key={l.id} className="flex items-center border-b border-linea last:border-0">
                      <button onClick={() => probar(cesta.marcar(l.id, !l.comprado))} aria-pressed={l.comprado} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-3.5 text-left">
                        <span className={`flex size-[30px] flex-none items-center justify-center rounded-[10px] border-2 border-tinta ${l.comprado ? "bg-rex" : "bg-white"}`}>
                          {l.comprado && (
                            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M4 13 L10 19 L20 6" />
                            </svg>
                          )}
                        </span>
                        <span className={`min-w-0 flex-1 text-[17px]/[21px] font-semibold ${l.comprado ? "text-gris line-through" : ""}`}>{nombre}</span>
                        {quien >= 0 && (
                          <span title={`Lo pidió ${miembros[quien].nombre}`} className={`flex size-[26px] flex-none items-center justify-center rounded-full text-[13px] font-bold ${COLORES[quien % COLORES.length]}`}>
                            <span aria-hidden="true">{miembros[quien].nombre[0]}</span>
                            <span className="sr-only">Lo pidió {miembros[quien].nombre}</span>
                          </span>
                        )}
                      </button>
                      {suyas.length > 0 && (
                        <button onClick={() => setMirando(l)} aria-label={`Ver la foto de ${nombre}`} className="relative ml-2 flex-none">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={suyas[0].miniatura} alt="" className="size-11 rounded-[10px] border-2 border-tinta object-cover" />
                          {suyas.length > 1 && <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full border-2 border-tinta bg-mostaza px-0.5 text-center text-xs font-bold">{suyas.length}</span>}
                        </button>
                      )}
                      <button onClick={() => setAbierta(l.id)} aria-label={`${nombre}: ${l.cantidad}. Cambiar cantidad o quitar`} className="flex min-h-14 min-w-14 flex-none items-center justify-center px-2">
                        <span className="rounded-lg bg-papel px-2 py-0.5 font-rex text-lg font-extrabold">×{l.cantidad}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        {lineas.length > 0 && (
          <button onClick={() => setVaciando(true)} className="mx-auto mt-6 block h-11 px-4 font-semibold text-gris underline">
            Vaciar la cesta
          </button>
        )}
      </div>

      {(hechos.length > 0 || aviso) && (
        <div className="pie-fijo z-20 bg-papel px-5 py-2.5">
          <div className="mx-auto max-w-[39.5rem]">
            {aviso && <p role="alert" className="pb-2 text-center font-semibold text-carro-oscuro">{aviso}</p>}
            {hechos.length > 0 && (
              <button onClick={terminar} disabled={terminando} className="h-[58px] w-full rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-xl font-extrabold disabled:opacity-60">
                {terminando ? "Guardando la compra..." : "Compra terminada"}
              </button>
            )}
          </div>
        </div>
      )}

      {linea && (
        <Hoja titulo={linea.products?.nombre ?? "Producto"} onCerrar={() => setAbierta(null)}>
          {linea.product_id && <Fotos key={linea.product_id} productId={linea.product_id} nombre={linea.products?.nombre ?? "Producto"} />}
          <div className="flex items-center justify-between">
            <span className="text-lg">{euros(Number(linea.products?.precio ?? 0) * linea.cantidad)}</span>
            <Cantidad cantidad={linea.cantidad} nombre={linea.products?.nombre ?? "producto"} onCambiar={(n) => probar(cesta.cambiarCantidad(linea.id, n))} />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(`${linea.products?.nombre ?? ""} precio supermercado`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-[52px] items-center justify-center rounded-2xl bg-papel font-semibold"
            >
              Buscar precio
            </a>
            <button onClick={() => probar(cesta.quitar(linea.id))} className="h-[52px] rounded-2xl bg-papel font-semibold text-carro-oscuro">
              Quitar de la cesta
            </button>
          </div>
        </Hoja>
      )}

      {mirando && fotos.de(mirando.product_id).length > 0 && (
        <HojaFotos fotos={fotos.de(mirando.product_id)} nombre={mirando.products?.nombre ?? "Producto"} onCerrar={() => setMirando(null)} />
      )}

      {vaciando && (
        <Hoja titulo="¿Vaciar la cesta?" onCerrar={() => setVaciando(false)}>
          <p className="mb-5 text-lg">Se borran los {lineas.length} productos de los dos móviles y no se guardan en el historial.</p>
          <button
            onClick={() => {
              setVaciando(false);
              probar(cesta.vaciar());
            }}
            className="h-[58px] w-full rounded-[18px] bg-carro-oscuro font-rex text-xl font-bold text-white"
          >
            Vaciar la cesta
          </button>
        </Hoja>
      )}
    </main>
  );
}

function agrupar(lineas: LineaCesta[]) {
  const mapa = new Map<string, LineaCesta[]>();
  for (const l of lineas) {
    const categoria = l.products?.categoria ?? "Otros";
    mapa.set(categoria, [...(mapa.get(categoria) ?? []), l]);
  }
  return [...mapa]
    .sort((a, b) => ordenPasillo(a[0]) - ordenPasillo(b[0]))
    .map(([categoria, items]) => ({ pasillo: pasilloDe(categoria), items }));
}
