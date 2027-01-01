import { useEffect, useSyncExternalStore } from "react";
import { escucharCesta } from "@/lib/cesta-en-vivo";
import { enviar, escucharLocal, hacer, recargar, verCesta, verCestaServidor, type Resultado } from "@/lib/cesta-local";

export type Producto = { id: string; nombre: string; categoria: string; emoji: string; precio: number };

export type LineaCesta = {
  id: string;
  product_id: string;
  comprado: boolean;
  cantidad: number;
  anadido_por: string | null;
  products: Omit<Producto, "id"> | null;
};

/** Lo que dice Rex cuando no puede preguntar a la base de datos. */
const SIN_COBERTURA = [
  "Sin cobertura. Lo apunto en la garra y luego lo paso a limpio.",
  "Aquí no llega la señal. En el Jurásico tampoco y mira qué bien.",
  "Apuntado. Se guardará cuando el súper nos devuelva internet.",
  "Sin internet y sin excusas. Anotado queda.",
  "Ni una rayita de cobertura. Tranquilos, mi memoria es fósil pero buena.",
  "Lo guardo yo. Hace millones de años que no pierdo una lista.",
];
let turno = -1;
function fraseSinCobertura(): string {
  if (turno < 0) turno = Math.floor(Math.random() * SIN_COBERTURA.length);
  turno = (turno + 1) % SIN_COBERTURA.length;
  return SIN_COBERTURA[turno];
}

const bien = (r: Resultado) => r.estado !== "rechazado";

/** La cesta de la familia, siempre al día, con todo lo que se puede hacer en ella. También sin cobertura. */
export function useCesta(canal: string) {
  const { base, lineas, sinRed } = useSyncExternalStore(escucharLocal, verCesta, verCestaServidor);

  useEffect(
    () =>
      escucharCesta(canal, () => {
        enviar();
        recargar();
      }),
    [canal]
  );

  /** Devuelve lo que contesta Rex, o null si no se ha podido. */
  async function anadir(p: Pick<Producto, "id" | "nombre"> & Partial<Producto>): Promise<string | null> {
    const { id, nombre, categoria = "", emoji = "🛒", precio = 0 } = p;
    const r = await hacer({ tipo: "anadir", product_id: id, producto: { nombre, categoria, emoji, precio } });
    if (r.estado === "rechazado") return null;
    if (r.estado === "apuntado" || typeof r.dato !== "string") return fraseSinCobertura();
    return /[.!?…]$/.test(r.dato) ? r.dato : `${r.dato}.`;
  }

  /** Echa varias unidades de una vez. Se ve al momento, aunque se guarde después. */
  function anadirVarios(p: Producto, cantidad: number): Promise<string | null> {
    const frase = anadir(p);
    const l = verCesta().lineas.find((x) => x.product_id === p.id && !x.comprado);
    if (cantidad > 1 && l) hacer({ tipo: "cantidad", linea: { id: l.id, product_id: p.id }, cantidad: Math.min(99, l.cantidad + cantidad - 1) });
    return frase;
  }

  const ref = (id: string) => ({ id, product_id: lineas.find((l) => l.id === id)?.product_id ?? "" });

  const quitar = async (id: string) => bien(await hacer({ tipo: "quitar", lineas: [ref(id)] }));

  async function cambiarCantidad(id: string, cantidad: number): Promise<boolean> {
    if (cantidad < 1) return quitar(id);
    if (cantidad > 99) return false;
    return bien(await hacer({ tipo: "cantidad", linea: ref(id), cantidad }));
  }

  const marcar = async (id: string, comprado: boolean) => bien(await hacer({ tipo: "marcar", linea: ref(id), comprado }));

  const vaciar = async () => bien(await hacer({ tipo: "quitar", lineas: lineas.map((l) => ref(l.id)) }));

  /** Cuántos productos se han guardado, o null si no se ha podido. */
  async function terminar(): Promise<number | null> {
    const comprados = new Set(lineas.filter((l) => l.comprado).map((l) => l.product_id)).size;
    const r = await hacer({ tipo: "terminar" });
    if (r.estado === "rechazado") return null;
    return typeof r.dato === "number" ? r.dato : comprados;
  }

  const total = lineas.reduce((acc, l) => acc + Number(l.products?.precio ?? 0) * l.cantidad, 0);
  const cargando = base === null && lineas.length === 0 && !sinRed;
  const fallo = base === null && sinRed;
  return { lineas, cargando, fallo, total, cargar: recargar, anadir, anadirVarios, quitar, cambiarCantidad, marcar, vaciar, terminar };
}
