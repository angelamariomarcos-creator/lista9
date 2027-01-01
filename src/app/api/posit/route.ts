import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { ordenPasillo } from "@/lib/pasillos";

type Linea = { id: string; nombre: string; emoji: string | null; categoria: string; cantidad: number; comprado: boolean };

const SIN_GUARDAR = { "Cache-Control": "no-store" };

const noAutorizado = () => NextResponse.json({ error: "No autorizado" }, { status: 401, headers: SIN_GUARDAR });

const conectar = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });

/** La clave del pósit, que solo sirve para ver la cesta y tachar. */
function claveDe(request: NextRequest): string | null {
  const clave = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  return /^[0-9a-f]{64}$/.test(clave) ? clave : null;
}

/** La lista para el pósit de Android. Con `?v=2` va también lo que ya está en el carro; el primer pósit no sabía tacharlo. */
export async function GET(request: NextRequest) {
  const clave = claveDe(request);
  if (!clave) return noAutorizado();

  const { data, error } = await conectar().rpc("posit_todo", { p_clave: clave });
  if (error) {
    console.error("Error al leer la lista del pósit:", error);
    return NextResponse.json({ error: "No se pudo leer la lista" }, { status: 500, headers: SIN_GUARDAR });
  }
  if (!data) return noAutorizado();

  const tacha = request.nextUrl.searchParams.get("v") === "2";
  const lista = (data as Linea[])
    .filter((l) => tacha || !l.comprado)
    .sort((a, b) => Number(a.comprado) - Number(b.comprado) || ordenPasillo(a.categoria) - ordenPasillo(b.categoria))
    .map(({ id, nombre, emoji, cantidad, comprado }) => ({ id, nombre, emoji: emoji ?? "", cantidad, comprado }));
  return NextResponse.json({ lista }, { headers: SIN_GUARDAR });
}

/** Tachar o destachar desde el pósit. */
export async function POST(request: NextRequest) {
  const clave = claveDe(request);
  if (!clave) return noAutorizado();
  const cuerpo = await request.json().catch(() => null);
  if (typeof cuerpo?.id !== "string" || !/^[0-9a-f-]{36}$/.test(cuerpo.id) || typeof cuerpo.comprado !== "boolean") {
    return NextResponse.json({ error: "Falta qué tachar" }, { status: 400, headers: SIN_GUARDAR });
  }

  const { data, error } = await conectar().rpc("posit_marcar", { p_clave: clave, p_id: cuerpo.id, p_comprado: cuerpo.comprado });
  if (error) {
    console.error("Error al tachar desde el pósit:", error);
    return NextResponse.json({ error: "No se pudo tachar" }, { status: 500, headers: SIN_GUARDAR });
  }
  return data ? NextResponse.json({ ok: true }, { headers: SIN_GUARDAR }) : noAutorizado();
}
