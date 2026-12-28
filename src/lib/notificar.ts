export const CLAVE_TOKEN_PUSH = "lista9-token-push";

/** Avisa al resto de la familia. Si falla, no interrumpe la compra. */
export async function notificarProducto(producto: string): Promise<void> {
  try {
    let miToken: string | null = null;
    try {
      miToken = localStorage.getItem(CLAVE_TOKEN_PUSH);
    } catch {}

    const res = await fetch("/api/notificar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ producto, miToken }),
    });
    if (!res.ok) console.error("No se pudo avisar a la familia:", res.status);
  } catch (error) {
    console.error("No se pudo avisar a la familia:", error);
  }
}
