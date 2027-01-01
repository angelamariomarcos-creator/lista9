import { useCallback, useEffect, useRef, useState } from "react";
import { callar } from "@/lib/voz";

type Trozo = ArrayLike<{ transcript: string }> & { isFinal: boolean };
type Oido = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Trozo> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onaudiostart: (() => void) | null;
};
type ConOido = { SpeechRecognition?: new () => Oido; webkitSpeechRecognition?: new () => Oido };

export type Problema = "no-hay" | "sin-permiso" | "sin-red" | "sin-micro";
const MUDO = 6; // Escuchas seguidas sin oír nada antes de dejarlo

/** El dictado del navegador. `alOir` recibe cada frase cuando se termina de decir, en todas las versiones que ha creído oír. */
export function useOido(alOir: (versiones: string[]) => void) {
  const [escuchando, setEscuchando] = useState(false);
  const [listo, setListo] = useState(false); // Entre frase y frase, el móvil tarda un momento en volver a oír
  const [oyendo, setOyendo] = useState("");
  const [problema, setProblema] = useState<Problema | null>(null);
  const oido = useRef<Oido | null>(null);
  const quiere = useRef(false);
  const avisar = useRef(alOir);

  useEffect(() => {
    avisar.current = alOir;
  });

  const empezar = useCallback(() => {
    if (quiere.current) return;
    const { SpeechRecognition, webkitSpeechRecognition } = window as unknown as ConOido;
    const Clase = SpeechRecognition ?? webkitSpeechRecognition;
    if (!Clase) return setProblema("no-hay");
    callar();
    quiere.current = true;
    setProblema(null);
    setEscuchando(true);

    // En el móvil escucha frase a frase: seguido, Android repite lo ya dicho
    const seguido = !/Android|iPhone|iPad/i.test(navigator.userAgent);
    const o = new Clase();
    oido.current = o;
    o.lang = "es-ES";
    o.continuous = seguido;
    o.interimResults = true;
    o.maxAlternatives = 6;
    o.onaudiostart = () => oido.current === o && setListo(true);
    let pendiente = "";
    let otras: string[] = []; // Las demás versiones de lo pendiente
    let hechos = 0;
    let calladas = 0;
    let inicio = Date.now();

    const soltar = () => {
      const versiones = [...new Set([pendiente, ...otras].map((v) => v.trim()).filter(Boolean))];
      pendiente = "";
      otras = [];
      if (versiones.length === 0) return;
      calladas = -1;
      avisar.current(versiones);
    };
    o.onresult = (e) => {
      if (oido.current !== o) return;
      pendiente = "";
      otras = [];
      for (let i = hechos; i < e.results.length; i++) {
        const [t, ...mas] = Array.from(e.results[i], (v) => v.transcript);
        // Android repite lo anterior y lo alarga
        const antes = !seguido && t.trim().startsWith(pendiente.trim()) ? "" : pendiente;
        pendiente = `${antes} ${t}`;
        otras = mas.map((v) => `${antes} ${v}`);
        if (seguido && e.results[i].isFinal) {
          soltar();
          hechos = i + 1;
        }
      }
      setOyendo(pendiente.trim());
    };
    o.onerror = ({ error }) => {
      if (oido.current !== o || error === "no-speech" || error === "aborted") return;
      quiere.current = false;
      setProblema(error === "not-allowed" || error === "service-not-allowed" ? "sin-permiso" : error === "audio-capture" ? "sin-micro" : error === "network" ? "sin-red" : "no-hay");
    };
    o.onend = () => {
      if (oido.current !== o) return;
      soltar();
      setListo(false);
      hechos = 0;
      setOyendo("");
      calladas++;
      // Si se cierra nada más abrirse, insistir sería un bucle
      if (Date.now() - inicio < 300) calladas++;
      if (quiere.current && calladas < MUDO) {
        try {
          inicio = Date.now();
          o.start();
          return;
        } catch (e) {
          console.error("El micrófono no vuelve a abrirse:", e);
        }
      }
      quiere.current = false;
      oido.current = null;
      setEscuchando(false);
    };
    try {
      o.start();
    } catch (e) {
      console.error("No se ha podido abrir el micrófono:", e);
      quiere.current = false;
      oido.current = null;
      setEscuchando(false);
      setProblema("no-hay");
    }
  }, []);

  /** Deja de escuchar. Lo que se estaba diciendo llega igual. */
  const parar = useCallback(() => {
    quiere.current = false;
    oido.current?.stop();
  }, []);

  useEffect(
    () => () => {
      const o = oido.current;
      quiere.current = false;
      oido.current = null;
      o?.abort();
    },
    []
  );

  return { escuchando, listo, oyendo, problema, empezar, parar };
}
