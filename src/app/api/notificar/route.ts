import { NextRequest, NextResponse } from "next/server";
import { enviarAviso } from "@/lib/avisos";
import { clienteDeLaFamilia } from "@/lib/supabase-server";

/** Avisa a los demás de que alguien ha añadido algo a la cesta o, si llega `seAcaba`, de que se termina en casa. */
export async function POST(request: NextRequest) {
  const supabase = await clienteDeLaFamilia();
  if (!supabase) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const cuerpo = await request.json().catch(() => null);
  const producto = typeof cuerpo?.producto === "string" ? cuerpo.producto.trim().slice(0, 80) : "";
  const miToken = typeof cuerpo?.miToken === "string" ? cuerpo.miToken : null;
  const seAcaba = typeof cuerpo?.seAcaba === "string" ? cuerpo.seAcaba : null;
  if (!producto) {
    return NextResponse.json({ error: "Falta el producto" }, { status: 400 });
  }

  const { data: filas, error } = await supabase.from("push_tokens").select("token");
  if (error) {
    console.error("Error al leer los dispositivos:", error);
    return NextResponse.json({ error: "No se pudieron leer los dispositivos" }, { status: 500 });
  }

  let aviso = { titulo: "🦖 Lista de la Compra", texto: `Se ha añadido ${producto} a la cesta`, enlace: "/cesta" };
  if (seAcaba) {
    const { data: frase, error: errorRex } = await supabase.rpc("rex_se_acaba", { p_product_id: seAcaba });
    if (errorRex) console.error("Rex no ha encontrado qué decir:", errorRex);
    aviso = { titulo: `🦖 Se acaba: ${producto}`, texto: frase || "Rex lo ha visto con sus propios ojos.", enlace: "/despensa" };
  }

  // Se avisa a todos menos al móvil desde el que se ha hecho
  const tokens = [...new Set((filas ?? []).map((f) => f.token as string))].filter((t) => t && t !== miToken);
  const envio = await enviarAviso(tokens, aviso, request.nextUrl.origin);
  if (!envio) {
    return NextResponse.json({ error: "Avisos sin configurar" }, { status: 503 });
  }
  if (envio.caducados.length > 0) {
    await supabase.from("push_tokens").delete().in("token", envio.caducados);
  }
  return NextResponse.json({ ok: true, enviados: envio.enviados, fallidos: tokens.length - envio.enviados });
}
