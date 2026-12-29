import Link from "next/link";

export default function Volver({ claro = false }: { claro?: boolean }) {
  return (
    <Link href="/" aria-label="Volver al inicio" className={`-ml-2.5 flex size-11 items-center justify-center ${claro ? "text-white" : ""}`}>
      <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 4 L7 12 L15 20" />
      </svg>
    </Link>
  );
}
