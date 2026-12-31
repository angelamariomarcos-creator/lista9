export const CLAVE_TOKEN_PUSH = "lista9-token-push";

/** Avisa al resto de la familia de que algo ha entrado en la cesta. */
export const notificarProducto = (producto: string) => avisar({ producto });

/** Avisa al resto de la familia de que algo se acaba en casa. */
export const notificarSeAcaba = (id: string, producto: string) => avisar({ producto, seAcaba: id });

// Si falla, no interrumpe la compra
async function avisar(datos: { producto: string; seAcaba?: string }): Promise<void> {
  try {
    let miToken: string | null = null;
    try {
      miToken = localStorage.getItem(CLAVE_TOKEN_PUSH);
    } catch {}

    const res = await fetch("/api/notificar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...datos, miToken }),
    });
    if (!res.ok) console.error("No se pudo avisar a la familia:", res.status);
  } catch (error) {
    console.error("No se pudo avisar a la familia:", error);
  }
}
