import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { enviarAviso } from "@/lib/avisos";

/** Lo llama la base de datos a las 9 con una clave de un solo uso, que da el mensaje y a qué móviles va. */
export async function POST(request: NextRequest) {
  const cuerpo = await request.json().catch(() => null);
  const clave = typeof cuerpo?.clave === "string" ? cuerpo.clave : "";
  if (!/^[0-9a-f]{64}$/.test(clave)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("recoger_aviso", { p_clave: clave });
  if (error) {
    console.error("Error al recoger el aviso diario:", error);
    return NextResponse.json({ error: "No se pudo leer el aviso" }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { texto, tokens } = data as { texto: string; tokens: string[] };
  const envio = await enviarAviso(tokens, { titulo: "🦖 Rex pasa revista", texto, enlace: "/despensa" }, request.nextUrl.origin);
  if (!envio) {
    return NextResponse.json({ error: "Avisos sin configurar" }, { status: 503 });
  }
  return NextResponse.json({ ok: true, enviados: envio.enviados });
}
