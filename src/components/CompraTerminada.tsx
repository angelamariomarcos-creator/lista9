"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import Bocadillo from "@/components/Bocadillo";
import BotonVoz from "@/components/BotonVoz";
import { euros } from "@/lib/familia";

export type ResumenCompra = { frase?: string; guardados: number; repuestos: number; pendientes: number; total: number };

const DIENTES = "M0 0 " + Array.from({ length: 26 }, (_, i) => `L${i * 14} ${i % 2 ? 14 : 0}`).join(" ") + " L350 0 Z";

export default function CompraTerminada({ frase, guardados, repuestos, pendientes, total }: ResumenCompra) {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) video.current?.play().catch(() => {});
  }, []);

  const filas = [
    ["Guardado en el historial", guardados === 1 ? "1 producto" : `${guardados} productos`],
    ["Repuesto en la despensa", repuestos],
    ["Se queda para otro día", pendientes],
  ];

  return (
    <main className="min-h-dvh bg-mostaza px-5 pb-28 pt-3">
      <div className="mx-auto max-w-md">
        <BotonVoz className="mb-3 ml-auto" />
        <video
          ref={video}
          src="/rex/carro.mp4"
          poster="/rex/carro.webp"
          muted
          loop
          playsInline
          preload="none"
          aria-label="Senior Rex empuja el carro silbando, con un cartel que dice: trabajo en la bolsa"
          className="aspect-[13/10] w-full rounded-[20px] border-[3px] border-tinta object-cover object-bottom"
        />
        {frase && (
          <div className="relative z-10 -mt-6 ml-8 mr-2">
            <Bocadillo cola="arriba">{frase}</Bocadillo>
          </div>
        )}
        <div className="mt-6 bg-white px-5 pb-3 pt-5">
          <h1 className="font-rex text-[32px]/[36px] font-extrabold">Compra terminada</h1>
          <p className="text-gris first-letter:uppercase">{new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}</p>
          <dl className="mt-3 flex flex-col gap-1.5 border-t-2 border-dashed border-tinta pt-3 text-[17px]">
            {filas.map(([nombre, valor]) => (
              <div key={nombre} className="flex items-baseline justify-between gap-3">
                <dt>{nombre}</dt>
                <dd className="flex-none font-rex text-[19px] font-bold">{valor}</dd>
              </div>
            ))}
            <div className="mt-1.5 flex items-baseline justify-between border-t-2 border-dashed border-tinta pt-2 font-rex font-extrabold">
              <dt className="text-[22px]">Calculado</dt>
              <dd className="text-[30px]/[36px]">{euros(total)}</dd>
            </div>
          </dl>
        </div>
        <svg aria-hidden="true" viewBox="0 0 350 14" preserveAspectRatio="none" className="-mt-px h-3.5 w-full">
          <path d={DIENTES} fill="#fff" />
        </svg>
        <Link href="/tickets" className="mt-6 flex h-[60px] items-center justify-center rounded-[18px] bg-rex-oscuro font-rex text-xl font-bold text-white">
          Apuntar el ticket
        </Link>
        <Link href="/" className="mt-2 flex h-[52px] items-center justify-center text-[17px] font-semibold underline">
          Ahora no, volver al inicio
        </Link>
      </div>
    </main>
  );
}
