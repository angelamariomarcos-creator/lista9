"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Bocadillo from "@/components/Bocadillo";
import BotonVoz from "@/components/BotonVoz";
import DibujoPasillo from "@/components/DibujoPasillo";
import HojaDictar, { Micro, type Dictado } from "@/components/HojaDictar";
import HojaNuevo from "@/components/HojaNuevo";
import ListaProductos from "@/components/ListaProductos";
import Rex from "@/components/Rex";
import { euros } from "@/lib/familia";
import { PASILLOS, sinTildes } from "@/lib/pasillos";
import { useRex } from "@/lib/rex";
import { calcularSugerencias, type Sugerencia } from "@/lib/sugerencias";
import { leerCatalogo } from "@/lib/lecturas";
import { useFavoritos } from "@/lib/use-favoritos";
import { useCesta, type Producto } from "@/lib/use-cesta";
import { guardarExistencias } from "@/lib/use-despensa";
import { decir } from "@/lib/voz";

export default function Inicio() {
  const favoritos = useFavoritos();
  const cesta = useCesta("cesta-inicio");
  const frases = useRex(["inicio"]);
  const [respuesta, setRespuesta] = useState("");
  const [productos, setProductos] = useState<Producto[]>([]);
  const [sugerencias, setSugerencias] = useState<Sugerencia[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [creando, setCreando] = useState(false);
  const [dictando, setDictando] = useState(false);

  useEffect(() => {
    leerCatalogo()
      .then(({ data, error }) => {
        if (error) console.error("Error al cargar los productos:", error);
        else setProductos(data as Producto[]);
      });
    calcularSugerencias().then(setSugerencias);
  }, []);

  const texto = sinTildes(busqueda);
  const encontrados = texto ? productos.filter((p) => sinTildes(p.nombre).includes(texto)) : [];
  const pendientes = cesta.lineas.filter((l) => !l.comprado);
  const totalPendiente = pendientes.reduce((acc, l) => acc + Number(l.products?.precio ?? 0) * l.cantidad, 0);
  const unidades = pendientes.reduce((acc, l) => acc + l.cantidad, 0);
  const faltan = sugerencias.filter((s) => !cesta.lineas.some((l) => l.product_id === s.id));
  // Siempre a pares, para que no quede un hueco
  const sugeridos = faltan.slice(0, faltan.length >= 4 ? 4 : 2);

  const misFavoritos = favoritos.ids.flatMap((id) => productos.find((p) => p.id === id) ?? []);

  async function anadirSugerencia(s: Pick<Producto, "id" | "nombre">) {
    const frase = await cesta.anadir(productos.find((p) => p.id === s.id) ?? s);
    decir(frase);
    setRespuesta(frase ?? `No he podido añadir ${s.nombre}. Prueba otra vez.`);
  }

  async function estrenar(p: Producto) {
    setCreando(false);
    setProductos((prev) => (prev.some((x) => x.id === p.id) ? prev : [...prev, p]));
    setBusqueda(p.nombre);
    await anadirSugerencia(p);
  }

  async function echarDictado(cosas: Dictado[]) {
    // «Se ha acabado la leche»: a la cesta, y en casa ya no queda
    const acabados = cosas.filter((c) => c.acabado);
    if (acabados.length > 0) guardarExistencias(acabados.map((c) => ({ id: c.producto.id, cantidad: 0 })));
    const frases = await Promise.all(cosas.map((c) => cesta.anadirVarios(c.producto, c.cantidad)));
    const ultima = frases.filter(Boolean).pop() ?? null;
    if (!frases.includes(null)) decir(ultima);
    setRespuesta(frases.includes(null) ? "Algo no ha entrado en la cesta. Échale un ojo." : (ultima ?? ""));
  }

  const dice = respuesta || frases.inicio;

  return (
    <main className="pb-44">
      <header className="overflow-hidden bg-rex">
        <div className="ancho relative h-[236px]">
          <Rex className="absolute right-0.5 top-[52px] w-[156px]" />
          <div className="flex items-center justify-between px-5 pt-4 lg:px-0">
            <h1 className="font-rex text-[28px]/[34px] font-extrabold text-white lg:sr-only">La Lista 9.0</h1>
            <BotonVoz className="ml-auto mr-2" />
            <Link href="/cuenta" aria-label="Tu cuenta" className="flex size-11 items-center justify-center rounded-full border-2 border-tinta bg-mostaza">
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21 q0 -7 8 -7 q8 0 8 7" />
              </svg>
            </Link>
          </div>
          {dice && (
            <div aria-live="polite" className="absolute left-5 top-[72px] w-[calc(100%-182px)] sm:left-auto sm:right-[176px] sm:w-max sm:max-w-md">
              <Bocadillo key={dice}>{dice}</Bocadillo>
            </div>
          )}
        </div>
      </header>

      <div className="ancho px-5">
        <div className="relative z-10 -mt-7 flex h-[54px] items-center rounded-full border-2 border-tinta bg-white pl-4 pr-[3px]">
          <label className="flex h-full min-w-0 flex-1 items-center gap-2.5">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M16.5 16.5 L21 21" />
          </svg>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            aria-label="Buscar producto"
            placeholder="¿Qué falta en casa?"
            className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-gris"
          />
          </label>
          <button onClick={() => setDictando(true)} aria-label="Dictar la compra" title="Dictar la compra" className="ml-1 flex size-11 flex-none items-center justify-center rounded-full border-2 border-tinta bg-mostaza">
            <Micro />
          </button>
        </div>

        {texto ? (
          <section className="mt-5" aria-label="Resultados">
            {encontrados.length > 0 ? (
              <ListaProductos productos={encontrados} cesta={cesta} favoritos={favoritos} onRex={setRespuesta} />
            ) : (
              productos.length > 0 && <p className="pb-4 pt-6 text-center text-gris">No tenemos nada que se llame “{busqueda.trim()}”.</p>
            )}
            {productos.length > 0 && texto.length > 1 && !encontrados.some((p) => sinTildes(p.nombre) === texto) && (
              <button
                onClick={() => setCreando(true)}
                className={`mx-auto mt-3 block min-h-[52px] w-full max-w-md rounded-[18px] border-2 border-tinta px-4 py-2 font-rex text-lg font-bold [overflow-wrap:anywhere] ${encontrados.length > 0 ? "bg-white" : "bg-mostaza"}`}
              >
                Añadir “{busqueda.trim()}”
              </button>
            )}
          </section>
        ) : (
          <>
            {faltan.length > 0 && (
              <section className="mt-5">
                <h2 className="mb-1.5 font-rex text-[19px] font-bold">Rex se huele que falta</h2>
                <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                  {sugeridos.map((s) => (
                    <li key={s.id}>
                      <button onClick={() => anadirSugerencia(s)} className="flex h-full min-h-14 w-full items-center gap-2 rounded-2xl bg-white px-2.5 py-2 text-left">
                        <span aria-hidden="true" className="text-2xl">{s.emoji}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px]/[18px] font-semibold">{s.nombre}</span>
                          <span className="block text-[13px]/[16px] text-gris">{s.dias === 1 ? "Hace 1 día" : `Hace ${s.dias} días`}</span>
                        </span>
                        <span aria-hidden="true" className="font-rex text-2xl font-bold text-rex">+</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {misFavoritos.length > 0 && (
              <section className="mt-5">
                <h2 className="mb-1.5 font-rex text-[19px] font-bold">Favoritos</h2>
                <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
                  {misFavoritos.map((p) => {
                    const linea = pendientes.find((l) => l.product_id === p.id);
                    return (
                      <li key={p.id} className="flex-none">
                        <button onClick={() => anadirSugerencia(p)} aria-label={`Añadir ${p.nombre} a la cesta`} className={`flex h-14 items-center gap-2 rounded-2xl px-3 ${linea ? "bg-mostaza" : "bg-white"}`}>
                          <span aria-hidden="true" className="text-2xl">{p.emoji}</span>
                          <span className="whitespace-nowrap text-[15px] font-semibold">{p.nombre}</span>
                          <span aria-hidden="true" className={`font-rex font-bold ${linea ? "text-lg" : "text-2xl text-rex"}`}>{linea ? `×${linea.cantidad}` : "+"}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            <Link href="/cenas" className="mt-5 flex min-h-[60px] max-w-xl items-center gap-3 rounded-2xl border-2 border-tinta bg-white px-3.5">
              <span aria-hidden="true" className="text-3xl">🍳</span>
              <span className="flex-1 font-rex text-[19px] font-bold">¿Qué cenamos?</span>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 5 L16 12 L9 19" />
              </svg>
            </Link>

            <section className="mt-5">
              <h2 className="mb-1.5 font-rex text-[19px] font-bold">Pasillos</h2>
              <ul className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 sm:gap-3 lg:gap-4">
                {PASILLOS.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/pasillo/${p.slug}`} className={`flex h-[88px] flex-col items-center gap-0.5 rounded-2xl pt-1.5 lg:h-[164px] lg:justify-center lg:gap-2 lg:pt-0 ${p.fondo}`}>
                      <DibujoPasillo pasillo={p} className="size-14 lg:size-[104px]" />
                      <span className="text-[13px]/[16px] font-semibold lg:text-[17px]">{p.nombre}</span>
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/historial" className="flex h-[88px] flex-col items-center gap-0.5 rounded-2xl bg-white pt-1.5 lg:h-[164px] lg:justify-center lg:gap-2 lg:pt-0">
                    <svg aria-hidden="true" viewBox="0 0 54 54" className="size-14 lg:size-[104px]" fill="#f5c944" stroke="#1c2415" strokeWidth="2.500" strokeLinejoin="round">
                      <path d="M27 8 L33 20 L46 22 L36.500 31 L39 44 L27 38 L15 44 L17.500 31 L8 22 L21 20 Z" />
                    </svg>
                    <span className="text-[13px]/[16px] font-semibold lg:text-[17px]">Lo de siempre</span>
                  </Link>
                </li>
              </ul>
            </section>
          </>
        )}
      </div>

      {dictando && <HojaDictar modo="cesta" onGuardar={async (c) => { void echarDictado(c); return true; }} onCerrar={() => setDictando(false)} />}
      {creando && <HojaNuevo nombre={busqueda.trim()} onCreado={estrenar} onCerrar={() => setCreando(false)} />}

      <div className="pie-fijo z-20 px-5 pb-3 xl:hidden">
        <Link href="/cesta" className="mx-auto flex h-[58px] max-w-[39.5rem] items-center justify-between rounded-[18px] border-2 border-tinta bg-mostaza px-4 font-rex">
          <span className="text-lg font-bold">
            {cesta.cargando ? "Contando la cesta..." : unidades === 0 ? "La cesta está vacía" : unidades === 1 ? "1 cosa en la cesta" : `${unidades} cosas en la cesta`}
          </span>
          {unidades > 0 && <span className="text-[22px] font-extrabold">{euros(totalPendiente)}</span>}
        </Link>
      </div>
    </main>
  );
}
