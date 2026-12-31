"use client";

import { useEffect, useState } from "react";
import { app, getMessaging, getToken, onMessage } from "@/lib/firebase";
import { createClient } from "@/lib/supabase";
import { FAMILY_ID } from "@/lib/familia";
import { CLAVE_TOKEN_PUSH } from "@/lib/notificar";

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
      icon: "/icono-192.png",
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
    <div className="flex items-center justify-between gap-3 bg-mostaza px-5 py-2.5">
      <p className="font-semibold">
        {estado === "error"
          ? "No he podido activar los avisos. ¿Probamos otra vez?"
          : "¿Te aviso de lo que se añade a la cesta y de lo que se acaba en casa?"}
      </p>
      <button
        onClick={activar}
        disabled={estado === "activando"}
        className="h-11 flex-none rounded-full bg-tinta px-4 font-semibold text-white disabled:opacity-60"
      >
        {estado === "activando" ? "Activando..." : "Activar avisos"}
      </button>
    </div>
  );
}
