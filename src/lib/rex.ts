import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";

const rematar = (t: string) => (/[.!?…]$/.test(t) ? t : `${t}.`);

/**
 * Pide a Rex qué dice en cada sitio. La base de datos recuerda lo que ya ha dicho,
 * así que no se repite y los dos móviles ven lo mismo.
 */
export async function pedirFrases(contextos: string[]): Promise<Record<string, string>> {
  if (!navigator.onLine) return {};
  const { data, error } = await createClient().rpc("rex_dice", { p_contextos: contextos }).abortSignal(AbortSignal.timeout(6000));
  if (error) {
    console.error("Rex no contesta:", error);
    return {};
  }
  return Object.fromEntries(
    (data as { contexto: string; texto: string }[]).map((f) => [f.contexto, rematar(f.texto)])
  );
}

export function useRex(contextos: string[]): Record<string, string> {
  const [frases, setFrases] = useState<Record<string, string>>({});
  const clave = contextos.join("|");

  useEffect(() => {
    if (!clave) return;
    let activo = true;
    pedirFrases(clave.split("|")).then((nuevas) => {
      if (activo) setFrases((antes) => ({ ...antes, ...nuevas }));
    });
    return () => {
      activo = false;
    };
  }, [clave]);

  return frases;
}
