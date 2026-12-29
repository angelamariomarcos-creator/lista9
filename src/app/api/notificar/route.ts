import { NextRequest, NextResponse } from "next/server";
import { clienteDeLaFamilia } from "@/lib/supabase-server";

export async function POST(request: NextRequest) {
  const supabase = await clienteDeLaFamilia();
  if (!supabase) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const cuerpo = await request.json().catch(() => null);
  const producto = typeof cuerpo?.producto === "string" ? cuerpo.producto.trim().slice(0, 80) : "";
  const miToken = typeof cuerpo?.miToken === "string" ? cuerpo.miToken : null;
  if (!producto) {
    return NextResponse.json({ error: "Falta el producto" }, { status: 400 });
  }

  if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
    console.error("Falta FIREBASE_SERVICE_ACCOUNT: no se pueden enviar avisos");
    return NextResponse.json({ error: "Avisos sin configurar" }, { status: 503 });
  }

  const { data: filas, error } = await supabase.from("push_tokens").select("token");
  if (error) {
    console.error("Error al leer los dispositivos:", error);
    return NextResponse.json({ error: "No se pudieron leer los dispositivos" }, { status: 500 });
  }

  // Se avisa a todos menos al móvil que acaba de añadir el producto
  const tokens = [...new Set((filas ?? []).map((f) => f.token as string))].filter(
    (t) => t && t !== miToken
  );
  if (tokens.length === 0) {
    return NextResponse.json({ ok: true, enviados: 0, fallidos: 0 });
  }

  let accessToken: string;
  try {
    accessToken = await getFirebaseAccessToken();
  } catch (e) {
    console.error("FIREBASE_SERVICE_ACCOUNT no es válida:", e instanceof Error ? e.message : "");
    return NextResponse.json({ error: "Avisos mal configurados" }, { status: 503 });
  }

  const origen = request.nextUrl.origin;
  const caducados: string[] = [];

  const resultados = await Promise.all(
    tokens.map(async (token) => {
      try {
        const res = await fetch(
          `https://fcm.googleapis.com/v1/projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/messages:send`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              message: {
                token,
                notification: {
                  title: "🦖 Lista de la Compra",
                  body: `Se ha añadido ${producto} a la cesta`,
                },
                webpush: {
                  notification: { icon: `${origen}/icono-192.png` },
                  fcm_options: { link: `${origen}/cesta` },
                },
              },
            }),
          }
        );
        if (res.ok) return true;
        // 404 = ese móvil ya no existe o quitó el permiso
        if (res.status === 404) caducados.push(token);
        else console.error("Firebase rechazó un aviso:", res.status, await res.text());
        return false;
      } catch (e) {
        console.error("Error al enviar un aviso:", e);
        return false;
      }
    })
  );

  if (caducados.length > 0) {
    await supabase.from("push_tokens").delete().in("token", caducados);
  }

  const enviados = resultados.filter(Boolean).length;
  return NextResponse.json({ ok: true, enviados, fallidos: resultados.length - enviados });
}

async function getFirebaseAccessToken(): Promise<string> {
  const { GoogleAuth } = await import("google-auth-library");
  const auth = new GoogleAuth({
    credentials: JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT!),
    scopes: ["https://www.googleapis.com/auth/firebase.messaging"],
  });
  const token = await auth.getAccessToken();
  if (!token) throw new Error("Firebase no devolvió un token de acceso");
  return token;
}
