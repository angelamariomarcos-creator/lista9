"use client";

import { useState } from "react";
import Hoja from "@/components/Hoja";
import type { Plato } from "@/components/HojaPlato";
import { sinTildes } from "@/lib/pasillos";
import { createClient } from "@/lib/supabase";
import type { Producto } from "@/lib/use-cesta";

const EMOJIS = ["🍽️", "🍳", "🍝", "🍲", "🥗", "🍗", "🥩", "🐟", "🍤", "🍚", "🍕", "🍔", "🌮", "🥪", "🥘", "🎃"];

type Props = { plato: Plato | null; catalogo: Producto[]; onGuardado: () => void; onCerrar: () => void };

/** Crear un plato o cambiar uno que ya existe. */
export default function HojaEditarPlato({ plato, catalogo, onGuardado, onCerrar }: Props) {
  const [nombre, setNombre] = useState(plato?.nombre ?? "");
  const [emoji, setEmoji] = useState(plato?.emoji ?? EMOJIS[0]);
  const [lleva, setLleva] = useState<Producto[]>(plato?.productos ?? []);
  const [busqueda, setBusqueda] = useState("");
  const [borrando, setBorrando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  const texto = sinTildes(busqueda.trim());
  const encontrados = texto ? catalogo.filter((p) => sinTildes(p.nombre).includes(texto) && !lleva.some((l) => l.id === p.id)).slice(0, 6) : [];

  async function terminar(accion: PromiseLike<{ error: unknown }>) {
    setError("");
    setOcupado(true);
    const { error } = await accion;
    setOcupado(false);
    if (!error) return onGuardado();
    console.error("Error al guardar el plato:", error);
    setError("No se ha guardado. Mira si tienes cobertura y prueba otra vez.");
  }

  function guardar() {
    if (nombre.trim().length < 2) return setError("Ponle un nombre al plato.");
    if (lleva.length === 0) return setError("Añade al menos un ingrediente.");
    terminar(createClient().rpc("guardar_plato", { p_id: plato?.id ?? null, p_nombre: nombre, p_emoji: emoji, p_productos: lleva.map((p) => p.id) }));
  }

  return (
    <Hoja titulo={plato ? "Cambiar el plato" : "Plato nuevo"} onCerrar={onCerrar}>
      <label className="font-semibold">
        Nombre
        <input value={nombre} onChange={(e) => {
            setNombre(e.target.value);
            setError("");
          }} maxLength={40} className="mt-1 h-12 w-full rounded-xl border-2 border-linea px-3 text-[17px] font-normal" />
      </label>
      <div role="group" aria-label="Dibujo del plato" className="mt-3 flex flex-wrap gap-1.5">
        {EMOJIS.map((e) => (
          <button key={e} type="button" onClick={() => setEmoji(e)} aria-pressed={emoji === e} className={`size-11 rounded-xl border-2 text-2xl ${emoji === e ? "border-tinta bg-mostaza" : "border-transparent bg-papel"}`}>
            {e}
          </button>
        ))}
      </div>
      <p className="mt-4 font-semibold">Ingredientes</p>
      {lleva.length > 0 && (
        <ul className="mt-1.5 flex flex-wrap gap-2">
          {lleva.map((p) => (
            <li key={p.id}>
              <button onClick={() => setLleva(lleva.filter((l) => l.id !== p.id))} aria-label={`Quitar ${p.nombre}`} className="flex h-11 items-center gap-1.5 rounded-full bg-papel px-3.5 font-semibold">
                {p.emoji} {p.nombre} <span aria-hidden="true" className="text-gris">✕</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        type="search"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        aria-label="Buscar ingrediente"
        placeholder="Busca un ingrediente"
        className="mt-2 h-12 w-full rounded-xl border-2 border-linea px-3 text-[17px]"
      />
      {encontrados.length > 0 && (
        <ul className="mt-1.5 flex flex-wrap gap-2">
          {encontrados.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => {
                  setLleva([...lleva, p]);
                  setBusqueda("");
                }}
                aria-label={`Añadir ${p.nombre} al plato`}
                className="h-11 rounded-full border-2 border-tinta bg-white px-3.5 font-semibold"
              >
                + {p.nombre}
              </button>
            </li>
          ))}
        </ul>
      )}
      {texto && encontrados.length === 0 && <p className="mt-2 text-gris">No está en el catálogo. Créalo antes desde el buscador de Inicio.</p>}
      {error && <p role="alert" className="mt-3 font-semibold text-carro-oscuro">{error}</p>}
      <button onClick={guardar} disabled={ocupado} className="mt-5 h-[56px] w-full rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-lg font-extrabold disabled:opacity-60">
        {ocupado ? "Guardando..." : "Guardar el plato"}
      </button>
      {plato && (
        <button
          onClick={() => (borrando ? terminar(createClient().from("platos").delete().eq("id", plato.id)) : setBorrando(true))}
          disabled={ocupado}
          className={`mx-auto mt-2 block h-11 rounded-full px-5 font-semibold ${borrando ? "bg-carro-oscuro text-white" : "text-carro-oscuro underline"}`}
        >
          {borrando ? "Sí, borrarlo" : "Borrar el plato"}
        </button>
      )}
    </Hoja>
  );
}
