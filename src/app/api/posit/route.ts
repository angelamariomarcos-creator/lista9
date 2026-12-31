import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { ordenPasillo } from "@/lib/pasillos";

type Linea = { nombre: string; emoji: string | null; categoria: string; cantidad: number };

const SIN_GUARDAR = { "Cache-Control": "no-store" };

/** Lo que falta por comprar, para el pósit de Android. Se identifica con su propia clave, que solo sirve para esto. */
export async function GET(request: NextRequest) {
  const clave = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!/^[0-9a-f]{64}$/.test(clave)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401, headers: SIN_GUARDAR });
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("posit_lista", { p_clave: clave });
  if (error) {
    console.error("Error al leer la lista del pósit:", error);
    return NextResponse.json({ error: "No se pudo leer la lista" }, { status: 500, headers: SIN_GUARDAR });
  }
  if (!data) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401, headers: SIN_GUARDAR });
  }

  const lista = (data as Linea[])
    .sort((a, b) => ordenPasillo(a.categoria) - ordenPasillo(b.categoria))
    .map(({ nombre, emoji, cantidad }) => ({ nombre, emoji: emoji ?? "", cantidad }));
  return NextResponse.json({ lista }, { headers: SIN_GUARDAR });
}
