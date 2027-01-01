"use client";

import { useEffect, useState } from "react";
import Hoja from "@/components/Hoja";
import { borrarFoto, fotoGrande, type Foto } from "@/lib/fotos";

/** Las fotos en grande, para comparar con lo que hay en la estantería. */
export default function HojaFotos({ fotos, nombre, onCerrar }: { fotos: Foto[]; nombre: string; onCerrar: () => void }) {
  return (
    <Hoja titulo={nombre} onCerrar={onCerrar}>
      <ul className="grid gap-5">
        {fotos.map((f) => (
          <Grande key={f.id} foto={f} nombre={nombre} />
        ))}
      </ul>
    </Hoja>
  );
}

function Grande({ foto, nombre }: { foto: Foto; nombre: string }) {
  const [imagen, setImagen] = useState<string | null>(null);
  const [borrar, setBorrar] = useState<"" | "seguro" | "borrando">("");
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    let activo = true;
    fotoGrande(foto.id).then((i) => {
      if (!activo) return;
      if (i) setImagen(i);
      else setAviso("Sin cobertura solo tengo la foto pequeña.");
    });
    return () => {
      activo = false;
    };
  }, [foto.id]);

  async function quitar() {
    if (borrar === "") return setBorrar("seguro");
    setBorrar("borrando");
    if (!(await borrarFoto(foto.id))) {
      setBorrar("");
      setAviso("No se ha borrado. Prueba otra vez.");
    }
  }

  return (
    <li>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imagen ?? foto.miniatura} alt={`${nombre}${foto.tienda ? `, de ${foto.tienda}` : ""}`} className={`mx-auto max-h-[60vh] min-h-40 rounded-2xl border-2 border-tinta object-contain ${imagen ? "" : "w-full"}`} />
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="font-rex text-xl font-bold">{foto.tienda}</span>
        <button onClick={quitar} disabled={borrar === "borrando"} className={`h-11 flex-none rounded-full px-4 font-semibold ${borrar === "" ? "text-gris underline" : "bg-carro-oscuro text-white"}`}>
          {borrar === "" ? "Quitar foto" : borrar === "seguro" ? "Sí, quitarla" : "Quitando..."}
        </button>
      </div>
      {aviso && <p role="status" className="text-gris">{aviso}</p>}
    </li>
  );
}
