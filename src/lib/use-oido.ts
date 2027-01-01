import { useCallback, useEffect, useRef, useState } from "react";
import { callar } from "@/lib/voz";

type Trozo = { isFinal: boolean; 0: { transcript: string } };
type Oido = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Trozo> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type ConOido = { SpeechRecognition?: new () => Oido; webkitSpeechRecognition?: new () => Oido };

export type Problema = "no-hay" | "sin-permiso" | "sin-red" | "sin-micro";
const MUDO = 6; // Escuchas seguidas sin oír nada antes de dejarlo

/** El dictado del navegador. `alOir` recibe cada frase cuando se termina de decir. */
export function useOido(alOir: (frase: string) => void) {
  const [escuchando, setEscuchando] = useState(false);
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
    let pendiente = "";
    let hechos = 0;
    let calladas = 0;
    let inicio = Date.now();

    const soltar = (frase: string) => {
      if (!frase.trim()) return;
      calladas = -1;
      avisar.current(frase.trim());
    };
    o.onresult = (e) => {
      if (oido.current !== o) return;
      pendiente = "";
      for (let i = hechos; i < e.results.length; i++) {
        const { isFinal, 0: t } = e.results[i];
        if (seguido && isFinal) {
          soltar(pendiente + t.transcript);
          pendiente = "";
          hechos = i + 1;
        } else if (!seguido && pendiente && t.transcript.trim().startsWith(pendiente.trim())) pendiente = t.transcript;
        else pendiente += ` ${t.transcript}`;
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
      soltar(pendiente);
      pendiente = "";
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

  return { escuchando, oyendo, problema, empezar, parar };
}
