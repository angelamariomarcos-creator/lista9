"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import HojaFotos from "@/components/HojaFotos";
import { encoger, guardarFoto, useFotos, type FotoNueva } from "@/lib/fotos";

const TOPE = 6;

type Props = { productId: string; nombre: string; onPendiente?: (hay: boolean) => void };

/** Las fotos de un producto y los botones para hacer otra. `onPendiente`: hay una hecha y sin guardar. */
export default function Fotos({ productId, nombre, onPendiente }: Props) {
  const { todas, de } = useFotos();
  const [nueva, setNueva] = useState<FotoNueva | null>(null);
  const [tienda, setTienda] = useState("");
  const [estado, setEstado] = useState<"" | "abriendo" | "guardando">("");
  const [error, setError] = useState("");
  const [viendo, setViendo] = useState(false);
  const camara = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const fotos = de(productId);
  const pendiente = nueva !== null;

  useEffect(() => onPendiente?.(pendiente), [pendiente, onPendiente]);
  const tiendas = [...new Set(todas.map((f) => f.tienda).filter(Boolean))].slice(0, 6);

  async function elegir(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = ""; // Para poder elegir la misma otra vez
    if (!archivo) return;
    setError("");
    setEstado("abriendo");
    try {
      setNueva(await encoger(archivo));
      setTienda("");
    } catch (err) {
      console.error("No se ha podido abrir la foto:", err);
      setError("No he podido abrir esa foto. Prueba con otra.");
    }
    setEstado("");
  }

  async function guardar() {
    if (!nueva) return;
    setEstado("guardando");
    setError("");
    if (await guardarFoto(productId, tienda.trim(), nueva)) setNueva(null);
    else setError("No se ha guardado. Mira si hay cobertura y prueba otra vez.");
    setEstado("");
  }

  const boton = "flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl border-2 px-2 font-semibold disabled:opacity-60";
  return (
    <section aria-label={`Fotos de ${nombre}`} className="mb-4">
      <input ref={camara} type="file" accept="image/*" capture="environment" onChange={elegir} className="hidden" aria-label="Hacer foto" />
      <input ref={galeria} type="file" accept="image/*" onChange={elegir} className="hidden" aria-label="Foto de la galería" />

      {nueva ? (
        <div className="rounded-2xl bg-papel p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={nueva.imagen} alt={`Foto nueva de ${nombre}`} className="mx-auto max-h-[34vh] rounded-xl" />
          <label className="mt-3 block font-semibold">
            ¿De qué tienda es? <span className="font-normal text-gris">(si quieres)</span>
            <input value={tienda} onChange={(e) => setTienda(e.target.value)} maxLength={30} autoComplete="off" className="mt-1 h-12 w-full rounded-xl border-2 border-linea bg-white px-3 text-[17px] font-normal" />
          </label>
          {tiendas.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tiendas.map((t) => (
                <button key={t} type="button" onClick={() => setTienda(t)} aria-pressed={tienda === t} className={`h-11 rounded-full border-2 px-4 font-semibold ${tienda === t ? "border-tinta bg-mostaza" : "border-linea bg-white"}`}>
                  {t}
                </button>
              ))}
            </div>
          )}
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setNueva(null)} disabled={estado !== ""} className={`${boton} border-linea bg-white`}>
              Descartar
            </button>
            <button type="button" onClick={guardar} disabled={estado !== ""} className={`${boton} border-tinta bg-mostaza`}>
              {estado === "guardando" ? "Guardando..." : "Guardar foto"}
            </button>
          </div>
        </div>
      ) : (
        <>
          {fotos.length > 0 && (
            <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
              {fotos.map((f) => (
                <button key={f.id} type="button" onClick={() => setViendo(true)} aria-label={`Ver la foto de ${nombre}${f.tienda ? `, ${f.tienda}` : ""}`} className="w-[84px] flex-none">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f.miniatura} alt="" className="size-[84px] rounded-xl border-2 border-tinta object-cover" />
                  {f.tienda && <span className="block truncate text-center text-sm font-semibold">{f.tienda}</span>}
                </button>
              ))}
            </div>
          )}
          {fotos.length < TOPE && (
            <div className="flex gap-2">
              <button type="button" onClick={() => camara.current?.click()} disabled={estado !== ""} className={`${boton} border-tinta bg-white`}>
                <Camara />
                {estado === "abriendo" ? "Un segundo..." : fotos.length === 0 ? "Hacer foto" : "Otra foto"}
              </button>
              <button type="button" onClick={() => galeria.current?.click()} disabled={estado !== ""} className={`${boton} border-linea bg-white`}>
                De la galería
              </button>
            </div>
          )}
        </>
      )}
      {error && <p role="alert" className="mt-2 font-semibold text-carro-oscuro">{error}</p>}
      {viendo && fotos.length > 0 && <HojaFotos fotos={fotos} nombre={nombre} onCerrar={() => setViendo(false)} />}
    </section>
  );
}

function Camara() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8 H7 L9 5 H15 L17 8 H21 V19 H3 Z" />
      <circle cx="12" cy="13" r="3.500" />
    </svg>
  );
}
