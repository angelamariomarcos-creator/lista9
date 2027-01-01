import { useEffect, useSyncExternalStore } from "react";
import { leerFoto, leerFotos } from "@/lib/lecturas";
import { createClient } from "@/lib/supabase";

export type Foto = { id: string; product_id: string; tienda: string; miniatura: string };
export type FotoNueva = { miniatura: string; imagen: string };

const NINGUNA: Foto[] = [];
let fotos = NINGUNA;
let leidas = 0;
const grandes = new Map<string, Promise<string | null>>();
const oyentes = new Set<() => void>();

function poner(nuevas: Foto[]) {
  fotos = nuevas;
  oyentes.forEach((f) => f());
}

export async function cargarFotos(): Promise<void> {
  if (Date.now() - leidas < 60_000) return;
  leidas = Date.now();
  const { data, error } = await leerFotos();
  if (error) {
    leidas = 0;
    console.error("Error al cargar las fotos:", error);
  } else poner(data as Foto[]);
}

/** La foto en grande. Una foto no cambia nunca, así que se pide una sola vez. */
export function fotoGrande(id: string): Promise<string | null> {
  const ya = grandes.get(id);
  if (ya) return ya;
  const pedida = Promise.resolve(leerFoto(id)).then(({ data, error }) => {
    if (!error && data) return data.imagen as string;
    console.error("Error al cargar la foto:", error);
    grandes.delete(id);
    return null;
  });
  grandes.set(id, pedida);
  return pedida;
}

export async function guardarFoto(productId: string, tienda: string, { miniatura, imagen }: FotoNueva): Promise<boolean> {
  const { data, error } = await createClient().from("producto_fotos").insert({ product_id: productId, tienda, miniatura, imagen }).select("id").single();
  if (error) {
    console.error("Error al guardar la foto:", error);
    return false;
  }
  grandes.set(data.id, Promise.resolve(imagen));
  poner([...fotos, { id: data.id, product_id: productId, tienda, miniatura }]);
  return true;
}

export async function borrarFoto(id: string): Promise<boolean> {
  const { error } = await createClient().from("producto_fotos").delete().eq("id", id);
  if (error) {
    console.error("Error al borrar la foto:", error);
    return false;
  }
  grandes.delete(id);
  poner(fotos.filter((f) => f.id !== id));
  return true;
}

/** Encoge la foto antes de subirla. De paso pierde los datos del móvil, como dónde se hizo. */
export async function encoger(archivo: File): Promise<FotoNueva> {
  const original = await createImageBitmap(archivo);
  const pintar = (ancho: number, alto: number, escala: number, calidad: number) => {
    const lienzo = document.createElement("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;
    const pincel = lienzo.getContext("2d")!;
    pincel.imageSmoothingQuality = "high";
    pincel.fillStyle = "#fff";
    pincel.fillRect(0, 0, ancho, alto);
    const [w, h] = [original.width * escala, original.height * escala];
    pincel.drawImage(original, (ancho - w) / 2, (alto - h) / 2, w, h);
    return lienzo.toDataURL("image/jpeg", calidad);
  };
  const escala = Math.min(1, 1000 / Math.max(original.width, original.height));
  const imagen = pintar(Math.max(1, Math.round(original.width * escala)), Math.max(1, Math.round(original.height * escala)), escala, 0.75);
  const miniatura = pintar(120, 120, 120 / Math.min(original.width, original.height), 0.65);
  original.close();
  return { miniatura, imagen };
}

const escuchar = (f: () => void) => {
  oyentes.add(f);
  return () => void oyentes.delete(f);
};

/** Con `pedir` a false solo mira las que ya se han cargado. */
export function useFotos(pedir = true) {
  const todas = useSyncExternalStore(escuchar, () => fotos, () => NINGUNA);
  useEffect(() => {
    if (pedir) void cargarFotos();
  }, [pedir]);
  return { todas, de: (productId: string | null) => todas.filter((f) => f.product_id === productId) };
}
