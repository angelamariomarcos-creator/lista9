"use client";

import { useEffect, useState } from "react";
import { app, getMessaging, getToken, onMessage } from "@/lib/firebase";
import { createClient } from "@/lib/supabase";
import { CLAVE_TOKEN_PUSH } from "@/lib/notificar";

const FAMILY_ID = "a3e746d1-2cac-4f07-a988-de3678c1fe00";

async function registrarDispositivo(): Promise<() => void> {
  const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
  const messaging = getMessaging(app);

  const token = await getToken(messaging, {
    vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration: registration,
  });
  if (!token) throw new Error("Firebase no devolvió un token");

  const supabase = createClient();
  const { data: existentes, error: errorLectura } = await supabase
    .from("push_tokens")
    .select("id")
    .eq("token", token)
    .limit(1);
  if (errorLectura) throw errorLectura;

  if (existentes.length === 0) {
    const { error } = await supabase.from("push_tokens").insert({
      token,
      family_id: FAMILY_ID,
      user_agent: navigator.userAgent,
    });
    if (error) throw error;
  }

  try {
    localStorage.setItem(CLAVE_TOKEN_PUSH, token);
  } catch {}

  // Con la app abierta el navegador no enseña el aviso solo: lo mostramos nosotros
  return onMessage(messaging, (payload) => {
    registration.showNotification(payload.notification?.title ?? "🦖 Lista de la Compra", {
      body: payload.notification?.body,
      icon: "/rex-yes.png",
    });
  });
}

export default function NotificacionesSetup() {
  const [estado, setEstado] = useState<"oculto" | "preguntar" | "activando" | "error">("oculto");

  useEffect(() => {
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return;

    let activo = true;
    let dejarDeEscuchar: (() => void) | undefined;

    async function preparar() {
      const { data } = await createClient().auth.getUser();
      if (!activo || !data.user) return;

      if (Notification.permission === "default") {
        setEstado("preguntar");
      } else if (Notification.permission === "granted") {
        try {
          const parar = await registrarDispositivo();
          if (activo) dejarDeEscuchar = parar;
          else parar();
        } catch (error) {
          console.error("Error configurando notificaciones:", error);
        }
      }
    }

    preparar();
    return () => {
      activo = false;
      dejarDeEscuchar?.();
    };
  }, []);

  // El permiso se pide al tocar el botón: el iPhone no deja pedirlo de otra forma
  async function activar() {
    setEstado("activando");
    try {
      const permiso = await Notification.requestPermission();
      if (permiso === "granted") await registrarDispositivo();
      setEstado("oculto");
    } catch (error) {
      console.error("Error activando los avisos:", error);
      setEstado("error");
    }
  }

  if (estado === "oculto") return null;

  return (
    <div className="bg-emerald-950 border-b border-emerald-900 px-4 py-3 flex items-center justify-between gap-3">
      <p className="text-sm text-emerald-100">
        {estado === "error"
          ? "🦖 No he podido activar los avisos. ¿Probamos otra vez?"
          : "🦖 ¿Te aviso cuando alguien añada algo a la cesta?"}
      </p>
      <button
        onClick={activar}
        disabled={estado === "activando"}
        className="flex-shrink-0 text-sm font-medium bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white px-3 py-2 rounded-lg transition-colors"
      >
        {estado === "activando" ? "Activando..." : "Activar avisos"}
      </button>
    </div>
  );
}
