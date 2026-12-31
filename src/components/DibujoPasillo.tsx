import type { Pasillo } from "@/lib/pasillos";

export default function DibujoPasillo({ pasillo, className = "size-14" }: { pasillo: Pasillo; className?: string }) {
  if (!pasillo.imagen) return <span aria-hidden="true" className={className} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={pasillo.imagen} alt="" className={`object-contain ${className}`} />;
}
