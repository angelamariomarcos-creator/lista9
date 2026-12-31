export type Pasillo = { slug: string; nombre: string; imagen: string | null; fondo: string };

const azul = "bg-[#d3e9f7]";
const rosa = "bg-[#fadbd5]";
const verde = "bg-[#dcebc9]";
const crema = "bg-[#f8e3b8]";

/** En el orden en que se recorre el súper: lo congelado, al final. */
export const PASILLOS: Pasillo[] = [
  { slug: "fruteria", nombre: "Frutería", imagen: "/pasillos/fruteria.webp", fondo: rosa },
  { slug: "verdura", nombre: "Verdura", imagen: "/pasillos/verdura.webp", fondo: verde },
  { slug: "panaderia", nombre: "Panadería", imagen: "/pasillos/panaderia.webp", fondo: crema },
  { slug: "lacteos", nombre: "Lácteos", imagen: "/pasillos/lacteos.webp", fondo: azul },
  { slug: "carniceria", nombre: "Carnicería", imagen: "/pasillos/carniceria.webp", fondo: rosa },
  { slug: "pescaderia", nombre: "Pescadería", imagen: "/pasillos/pescaderia.webp", fondo: azul },
  { slug: "despensa", nombre: "Despensa", imagen: "/pasillos/despensa.webp", fondo: crema },
  { slug: "bebidas", nombre: "Bebidas", imagen: "/pasillos/bebidas.webp", fondo: crema },
  { slug: "limpieza", nombre: "Limpieza", imagen: "/pasillos/limpieza.webp", fondo: verde },
  { slug: "higiene", nombre: "Higiene", imagen: "/pasillos/higiene.webp", fondo: rosa },
  { slug: "congelados", nombre: "Congelados", imagen: "/pasillos/congelados.webp", fondo: azul },
];

export const sinTildes = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Las categorías de los tickets tienen nombres algo distintos. */
const ALIAS: Record<string, string> = { carne: "carniceria", pescado: "pescaderia" };

export function pasilloDe(categoria: string): Pasillo {
  const clave = sinTildes(categoria);
  return (
    PASILLOS.find((p) => p.slug === (ALIAS[clave] ?? clave)) ?? {
      slug: clave,
      nombre: categoria,
      imagen: null,
      fondo: "bg-white",
    }
  );
}

export function ordenPasillo(categoria: string): number {
  const i = PASILLOS.findIndex((p) => p.slug === pasilloDe(categoria).slug);
  return i === -1 ? PASILLOS.length : i;
}
