"use client";

import { useEffect, useRef } from "react";
import { seguirBoca } from "@/lib/voz";

type Props = { gesto?: "si" | "duda"; className?: string };

/** Senior Rex. Cuando suena su voz, mueve la boca al compás y se balancea. */
export default function Rex({ gesto = "si", className = "" }: Props) {
  const cuerpo = useRef<HTMLDivElement>(null);
  const boca = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let callar = 0;
    const dejar = seguirBoca((apertura) => {
      if (!boca.current) return;
      boca.current.style.opacity = apertura ? "1" : "0";
      if (!apertura) return;
      // Tres bocas en una tira: poco abierta, media y abierta del todo
      boca.current.style.backgroundPositionX = `${(apertura - 1) * 50}%`;
      cuerpo.current?.classList.add("rex-habla");
      clearTimeout(callar);
      callar = window.setTimeout(() => cuerpo.current?.classList.remove("rex-habla"), 500);
    });
    return () => {
      clearTimeout(callar);
      dejar();
    };
  }, []);

  return (
    <div className={`rex-asoma pointer-events-none ${className}`}>
      <div ref={cuerpo} className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/rex/${gesto}.webp`}
          alt={gesto === "si" ? "Senior Rex levanta el pulgar" : "Senior Rex cruza los dedos con cara de duda"}
          className="h-auto w-full"
        />
        <div
          ref={boca}
          aria-hidden="true"
          className="rex-boca"
          style={{ opacity: 0, backgroundImage: `url(/rex/boca-${gesto}.webp)` }}
        />
      </div>
    </div>
  );
}
