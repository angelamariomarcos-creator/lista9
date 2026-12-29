import type { ReactNode } from "react";

type Props = { children: ReactNode; cola?: "derecha" | "izquierda" | "arriba"; className?: string };

const COLAS = {
  derecha: "right-[-23px] top-5",
  izquierda: "left-[-23px] top-5 -scale-x-100",
  arriba: "right-12 top-[-24px] -rotate-90",
};

/** Todo lo que dice Rex va en un bocadillo de tebeo. */
export default function Bocadillo({ children, cola = "derecha", className = "" }: Props) {
  return (
    <div
      className={`bocadillo relative rounded-[20px] border-2 border-tinta bg-white px-3.5 py-2.5 font-rex text-[17px]/[21px] text-pretty font-semibold text-tinta ${className}`}
    >
      {children}
      <svg aria-hidden="true" width="26" height="24" viewBox="0 0 26 24" className={`absolute ${COLAS[cola]}`}>
        <path d="M0 2 L24 9 L0 20" fill="#fff" stroke="#1c2415" strokeWidth="2" strokeLinejoin="round" />
        <path d="M0 3 L0 19" stroke="#fff" strokeWidth="4" />
      </svg>
    </div>
  );
}
