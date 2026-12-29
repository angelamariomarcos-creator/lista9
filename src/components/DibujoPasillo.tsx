import type { Pasillo } from "@/lib/pasillos";

export default function DibujoPasillo({ pasillo, className = "size-14" }: { pasillo: Pasillo; className?: string }) {
  if (pasillo.imagen) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={pasillo.imagen} alt="" className={`object-contain ${className}`} />;
  }
  if (pasillo.slug !== "higiene") return <span aria-hidden="true" className={className} />;
  return (
    <svg aria-hidden="true" viewBox="0 0 54 54" stroke="#1c2415" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className={className}>
      <path d="M22 8 h9 v6 h-9 z" fill="#d9361e" />
      <path d="M12 22 q0 -8 9 -8 h11 q9 0 9 8 v22 q0 6 -6 6 h-17 q-6 0 -6 -6 z" fill="#f7b6cb" />
      <path d="M22 9 h-9 v4" fill="none" />
      <circle cx="21" cy="25" r="6" fill="#fff" />
      <circle cx="32" cy="25" r="6" fill="#fff" />
      <circle cx="22" cy="26" r="1.6" fill="#1c2415" />
      <circle cx="31" cy="24" r="1.6" fill="#1c2415" />
      <path d="M17 35 q9.5 5 19 0 q-1 11 -9.5 11 q-8.5 0 -9.5 -11 z" fill="#7a1626" />
      <path d="M24 37.5 v4 h5 v-4" fill="#fff" />
    </svg>
  );
}
