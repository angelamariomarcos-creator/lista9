"use client";

import { useEffect, useRef } from "react";
import { pintorDeRex } from "@/lib/rex-vivo";
import { seguirVoz, useVoz } from "@/lib/voz";

type Props = { gesto?: "si" | "duda"; className?: string };

/** Senior Rex. Callado respira y parpadea; cuando suena su voz, habla y gesticula. */
export default function Rex({ gesto = "si", className = "" }: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const { activa } = useVoz();

  useEffect(() => {
    const c = lienzo.current;
    const v = video.current;
    if (!c || !v) return;
    let pintar: ReturnType<typeof pintorDeRex> | undefined;
    let quieto = true;

    const dejar = seguirVoz((segundo) => {
      if (segundo === null) {
        if (quieto) return;
        quieto = true;
        v.pause();
        c.style.opacity = "0";
        return;
      }
      // El vídeo va a su aire; solo se recoloca al empezar o si se despista de la voz
      if (!v.seeking && Math.abs(v.currentTime - segundo) > (quieto ? 0.05 : 0.25)) v.currentTime = segundo;
      if (quieto || v.paused) v.play().catch(() => {});
      quieto = false;
      if (v.seeking || v.readyState < 2) return;
      if (pintar === undefined) pintar = pintorDeRex(c);
      if (!pintar) return;
      pintar(v);
      c.style.opacity = "1";
    });
    return () => {
      dejar();
      v.pause();
    };
  }, []);

  return (
    <div className={`rex-asoma pointer-events-none ${className}`}>
      <div className="rex-respira relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/rex/${gesto}.webp`}
          width={532}
          height={750}
          alt={gesto === "si" ? "Senior Rex levanta el pulgar" : "Senior Rex levanta el pulgar con cara de duda"}
          className="h-auto w-full"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/rex/${gesto}-ojos.webp`} alt="" className="rex-ojos" />
        <canvas ref={lienzo} width={448} height={632} aria-hidden="true" className="absolute inset-0 size-full opacity-0 transition-opacity duration-150" />
        <video ref={video} src={activa ? "/rex/habla.mp4" : undefined} preload="auto" muted playsInline aria-hidden="true" className="absolute left-0 top-0 size-px opacity-0" />
      </div>
    </div>
  );
}
