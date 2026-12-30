"use client";

import { useVoz } from "@/lib/voz";

/** Enciende o apaga la voz de Rex en este móvil. `corto`: solo el dibujo donde no cabe la palabra. */
export default function BotonVoz({ className = "", corto = false }: { className?: string; corto?: boolean }) {
  const { activa, alternar } = useVoz();
  return (
    <button
      onClick={alternar}
      aria-pressed={activa}
      aria-label="Voz de Rex"
      title={activa ? "Rex habla. Toca para callarlo" : "Rex está callado. Toca para oírlo"}
      className={`flex h-11 min-w-11 flex-none items-center justify-center gap-1.5 rounded-full border-2 border-tinta font-rex text-[15px] font-bold text-tinta ${activa ? "bg-mostaza" : "bg-white"} ${corto ? "sm:px-3" : "px-3"} ${className}`}
    >
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5 V14.5 H8 L13 19 V5 L8 9.5 Z" fill="currentColor" />
        {activa ? <path d="M16.5 9 q2 3 0 6 M19.5 6.5 q4 5.5 0 11" /> : <path d="M17 9.5 L22 14.5 M22 9.5 L17 14.5" />}
      </svg>
      <span aria-hidden="true" className={corto ? "max-sm:hidden" : ""}>{activa ? "Habla" : "Dale voz"}</span>
    </button>
  );
}
