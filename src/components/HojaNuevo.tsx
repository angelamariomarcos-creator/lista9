"use client";

import { useState, type FormEvent } from "react";
import Hoja from "@/components/Hoja";
import { PASILLOS } from "@/lib/pasillos";
import { createClient } from "@/lib/supabase";
import type { Producto } from "@/lib/use-cesta";

type Props = { nombre: string; boton?: string; enPasillo?: string; onCreado: (p: Producto) => void; onCerrar: () => void };

/** Da de alta un producto que no estaba en el catálogo. */
export default function HojaNuevo({ nombre, boton = "Añadir a la cesta", enPasillo = "", onCreado, onCerrar }: Props) {
  const [texto, setTexto] = useState(nombre);
  const [pasillo, setPasillo] = useState(enPasillo);
  const [precio, setPrecio] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const importe = precio.trim() ? Number(precio.trim().replace(",", ".")) : null;
    if (texto.trim().length < 2) return setError("Escribe el nombre del producto.");
    if (!pasillo) return setError("Elige en qué pasillo está.");
    if (importe !== null && !(importe >= 0 && importe <= 999)) return setError("Ese precio no lo entiendo. Prueba con algo como 1,50.");
    setError("");
    setGuardando(true);
    const { data, error } = await createClient().rpc("crear_producto", { p_nombre: texto, p_categoria: pasillo, p_precio: importe });
    if (error) {
      console.error("Error al crear el producto:", error);
      setGuardando(false);
      return setError("No se ha guardado. Prueba otra vez.");
    }
    onCreado(data as Producto);
  }

  return (
    <Hoja titulo="Producto nuevo" onCerrar={onCerrar}>
      <form onSubmit={guardar} className="flex flex-col gap-4">
        <label className="font-semibold">
          Nombre
          <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={40} className="mt-1 h-12 w-full rounded-xl border-2 border-linea px-3 text-[17px] font-normal" />
        </label>
        <fieldset>
          <legend className="mb-1 font-semibold">¿En qué pasillo está?</legend>
          <div className="flex flex-wrap gap-2">
            {PASILLOS.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => setPasillo(p.nombre)}
                aria-pressed={pasillo === p.nombre}
                className={`h-11 rounded-full border-2 px-3.5 font-semibold ${pasillo === p.nombre ? "border-tinta bg-mostaza" : "border-transparent bg-papel"}`}
              >
                {p.nombre}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="font-semibold">
          Precio, si lo sabes
          <input value={precio} onChange={(e) => setPrecio(e.target.value)} inputMode="decimal" placeholder="1,50" className="mt-1 h-12 w-32 rounded-xl border-2 border-linea px-3 text-[17px] font-normal block" />
        </label>
        {error && <p role="alert" className="font-semibold text-carro-oscuro">{error}</p>}
        <button disabled={guardando} className="h-[54px] rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-lg font-extrabold disabled:opacity-60">
          {guardando ? "Añadiendo..." : boton}
        </button>
      </form>
    </Hoja>
  );
}
