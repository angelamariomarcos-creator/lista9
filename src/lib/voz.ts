import { useSyncExternalStore } from "react";

const CLAVE = "rex-habla";
const SALUDO = "Vale, hablo. Luego no digáis que no avisé.";
const SILENCIO = "/voz/silencio.mp3";

let activa: boolean | null = null; // null: aún no se ha mirado lo que recuerda este móvil
let audio: HTMLAudioElement | null = null;
let preparado = false;
const oyentes = new Set<() => void>();

/** Cada frase tiene su audio en /public/voz, con nombre sacado del propio texto (FNV-1a, sin el punto final). */
export function archivoDe(frase: string): string {
  let h = 0x811c9dc5;
  for (const c of frase.trim().replace(/\.$/, "")) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  return `/voz/${(h >>> 0).toString(16).padStart(8, "0")}.mp3`;
}

function estaActiva(): boolean {
  if (activa === null) {
    try {
      activa = localStorage.getItem(CLAVE) === "si";
    } catch {
      activa = false;
    }
  }
  return activa;
}

function sonar(archivo: string) {
  audio ??= new Audio();
  audio.src = archivo;
  // Sin audio, sin cobertura o con el sonido bloqueado, Rex se calla y ya está
  audio.play().catch(() => {});
}

/** Rex dice la frase en voz alta, si en este móvil está activada la voz. */
export function decir(frase: string | null | undefined) {
  if (frase && estaActiva()) sonar(archivoDe(frase));
}

/** El iPhone solo deja sonar lo que nace de un toque: el primero deja el altavoz listo para después. */
function prepararAltavoz() {
  if (preparado || !estaActiva()) return;
  preparado = true;
  if (!audio) sonar(SILENCIO);
}

function alternar() {
  activa = !estaActiva();
  try {
    localStorage.setItem(CLAVE, activa ? "si" : "no");
  } catch {
    // Sin memoria en el navegador, vale hasta que se cierre
  }
  if (activa) decir(SALUDO);
  else audio?.pause();
  oyentes.forEach((avisar) => avisar());
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  window.addEventListener("click", prepararAltavoz, true);
  return () => {
    oyentes.delete(avisar);
    if (oyentes.size === 0) window.removeEventListener("click", prepararAltavoz, true);
  };
}

/** Si Rex habla en este móvil. Empieza callado. */
export function useVoz() {
  return { activa: useSyncExternalStore(suscribir, estaActiva, () => false), alternar };
}
