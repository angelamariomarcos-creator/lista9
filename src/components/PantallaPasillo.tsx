"use client";

import { useEffect, useState } from "react";
import Bocadillo from "@/components/Bocadillo";
import BotonVoz from "@/components/BotonVoz";
import DibujoPasillo from "@/components/DibujoPasillo";
import ListaProductos from "@/components/ListaProductos";
import Rex from "@/components/Rex";
import Volver from "@/components/Volver";
import { pasilloDe } from "@/lib/pasillos";
import { useRex } from "@/lib/rex";
import { createClient } from "@/lib/supabase";
import { useFavoritos } from "@/lib/use-favoritos";
import { useCesta, type Producto } from "@/lib/use-cesta";

export default function PantallaPasillo({ slug }: { slug: string }) {
  const pasillo = pasilloDe(slug);
  const favoritos = useFavoritos();
  const cesta = useCesta("cesta-pasillo");
  const frases = useRex([pasillo.nombre]);
  const [respuesta, setRespuesta] = useState("");
  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    createClient()
      .from("products")
      .select("id, nombre, categoria, emoji, precio")
      .eq("categoria", pasillo.nombre)
      .order("nombre")
      .then(({ data, error }) => {
        if (error) console.error("Error al cargar el pasillo:", error);
        setFallo(!!error);
        setProductos((data as Producto[] | null) ?? []);
      });
  }, [pasillo.nombre]);

  const dice = respuesta || frases[pasillo.nombre];

  return (
    <main className="pb-56">
      <header className={pasillo.fondo}>
        <div className="ancho flex items-end justify-between px-5 pt-3">
          <div className="pb-4">
            <Volver />
            <h1 className="font-rex text-[38px]/[42px] font-extrabold">{pasillo.nombre}</h1>
          </div>
          <div className="flex flex-col items-end">
            <BotonVoz />
            <DibujoPasillo pasillo={pasillo} className="size-[124px]" />
          </div>
        </div>
      </header>

      <div className="ancho px-5 pt-4">
        {productos === null && <p className="py-10 text-center text-gris">Colocando el pasillo...</p>}
        {fallo && <p className="py-10 text-center">No he podido cargar el pasillo. Recarga la página.</p>}
        {productos && <ListaProductos productos={productos} cesta={cesta} favoritos={favoritos} onRex={setRespuesta} />}
      </div>

      {dice && (
        <div className="pointer-events-none pie-fijo z-20 h-[132px] overflow-hidden">
          <Rex className="absolute left-2 top-1 w-[112px]" />
          <div aria-live="polite" className="absolute bottom-6 left-[142px] right-5 max-w-sm">
            <Bocadillo key={dice} cola="izquierda" className="shadow-[0_4px_0_#1c2415]">
              {dice}
            </Bocadillo>
          </div>
        </div>
      )}
    </main>
  );
}
