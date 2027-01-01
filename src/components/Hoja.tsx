"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Panel que sube desde abajo, al alcance del pulgar. */
export default function Hoja({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="hoja"
      aria-label={titulo}
      // React también trae aquí el cierre de las hojas abiertas encima de esta
      onClose={(e) => e.target === ref.current && onCerrar()}
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close();
      }}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-rex text-2xl font-bold">{titulo}</h2>
        <button onClick={() => ref.current?.close()} aria-label="Cerrar" className="flex size-11 items-center justify-center rounded-full bg-papel">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
            <path d="M5 5 L19 19 M19 5 L5 19" />
          </svg>
        </button>
      </div>
      {children}
    </dialog>
  );
}
