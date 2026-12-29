import { createClient } from "@/lib/supabase";

/**
 * Llama a `recargar` cada vez que cambia la cesta en cualquier dispositivo.
 * Los móviles cortan la conexión al apagar la pantalla o cambiar de app, así que
 * también recarga al volver, al recuperar internet y al reconectar.
 * Devuelve la función que deja de escuchar.
 */
export function escucharCesta(canal: string, recargar: () => void): () => void {
  const supabase = createClient();
  recargar();

  const channel = supabase
    .channel(canal)
    .on("postgres_changes", { event: "*", schema: "public", table: "cesta" }, () => recargar())
    .subscribe((estado) => {
      if (estado === "SUBSCRIBED") recargar();
    });

  const siVisible = () => {
    if (document.visibilityState === "visible") recargar();
  };

  document.addEventListener("visibilitychange", siVisible);
  window.addEventListener("pageshow", siVisible);
  window.addEventListener("online", siVisible);
  // Red de seguridad por si el directo se cae sin avisar
  const intervalo = setInterval(siVisible, 20000);

  return () => {
    clearInterval(intervalo);
    document.removeEventListener("visibilitychange", siVisible);
    window.removeEventListener("pageshow", siVisible);
    window.removeEventListener("online", siVisible);
    supabase.removeChannel(channel);
  };
}
