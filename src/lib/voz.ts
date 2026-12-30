import { useSyncExternalStore } from "react";

const CLAVE = "rex-habla";
const SALUDO = "Vale, hablo. Luego no digáis que no avisé.";
const SILENCIO = "/voz/silencio.mp3";

let activa: boolean | null = null; // null: aún no se ha mirado lo que recuerda este móvil
let audio: HTMLAudioElement | null = null;
let preparado = false;
const oyentes = new Set<() => void>();

// Cuánto abre la boca en cada momento de cada audio: una cifra de 0 a 3, quince por segundo
const POR_SEGUNDO = 15;
let gestos: Record<string, string> | null = null;
let hablando = "";
let reloj = 0;
const bocas = new Set<(apertura: number) => void>();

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

function cargarGestos() {
  if (gestos) return;
  gestos = {};
  fetch("/voz/boca.json")
    .then((r) => r.json())
    .then((datos) => (gestos = datos))
    .catch(() => (gestos = null)); // Hablará sin mover la boca; se reintenta con la frase siguiente
}

function moverBoca() {
  cancelAnimationFrame(reloj);
  const sonando = audio && !audio.paused && !audio.ended;
  const apertura = sonando ? Number(gestos?.[hablando]?.[Math.floor(audio!.currentTime * POR_SEGUNDO)] ?? 0) : 0;
  bocas.forEach((mover) => mover(apertura));
  if (sonando) reloj = requestAnimationFrame(moverBoca);
}

/** Avisa de cuánto tiene que abrir la boca Rex (de 0 a 3) mientras habla. */
export function seguirBoca(mover: (apertura: number) => void): () => void {
  bocas.add(mover);
  return () => {
    bocas.delete(mover);
  };
}

function sonar(archivo: string) {
  if (!audio) {
    audio = new Audio();
    for (const cambio of ["playing", "pause", "ended"]) audio.addEventListener(cambio, moverBoca);
  }
  hablando = archivo.slice(5, -4);
  audio.src = archivo;
  // Sin audio, sin cobertura o con el sonido bloqueado, Rex se calla y ya está
  audio.play().catch(() => {});
}

/** Rex dice la frase en voz alta, si en este móvil está activada la voz. */
export function decir(frase: string | null | undefined) {
  if (!frase || !estaActiva()) return;
  cargarGestos();
  sonar(archivoDe(frase));
}

/** El iPhone solo deja sonar lo que nace de un toque: el primero deja el altavoz listo para después. */
function prepararAltavoz() {
  if (preparado || !estaActiva()) return;
  preparado = true;
  cargarGestos();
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
