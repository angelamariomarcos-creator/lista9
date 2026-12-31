type Aviso = { titulo: string; texto: string; enlace: string };

/** Manda un aviso a esos móviles. Devuelve los que ya no existen; null si Firebase no está configurado. */
export async function enviarAviso(tokens: string[], aviso: Aviso, origen: string): Promise<{ enviados: number; caducados: string[] } | null> {
  if (tokens.length === 0) return { enviados: 0, caducados: [] };
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
    console.error("Falta FIREBASE_SERVICE_ACCOUNT: no se pueden enviar avisos");
    return null;
  }
  let accessToken: string;
  try {
    accessToken = await getFirebaseAccessToken();
  } catch (e) {
    console.error("FIREBASE_SERVICE_ACCOUNT no es válida:", e instanceof Error ? e.message : "");
    return null;
  }

  const caducados: string[] = [];
  const resultados = await Promise.all(
    tokens.map(async (token) => {
      try {
        const res = await fetch(`https://fcm.googleapis.com/v1/projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/messages:send`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({
            message: {
              token,
              notification: { title: aviso.titulo, body: aviso.texto },
              webpush: {
                notification: { icon: `${origen}/icono-192.png` },
                fcm_options: { link: `${origen}${aviso.enlace}` },
              },
            },
          }),
        });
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
  return { enviados: resultados.filter(Boolean).length, caducados };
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
