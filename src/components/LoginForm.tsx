"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase";

const AVISO_ENLACE =
  "Ese enlace no ha funcionado. Ábrelo en el mismo navegador donde lo pediste, o entra con tu contraseña.";

function traducirError(codigo: string | undefined): string {
  if (codigo === "invalid_credentials") return "El correo o la contraseña no son correctos.";
  if (codigo === "over_email_send_rate_limit")
    return "Ya se han enviado demasiados correos. Espera una hora o entra con tu contraseña.";
  if (codigo === "email_not_confirmed") return "Falta confirmar este correo.";
  return "No se ha podido entrar. Revisa la conexión y prueba otra vez.";
}

export default function LoginForm({ enlaceFallido }: { enlaceFallido: boolean }) {
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState(enlaceFallido ? AVISO_ENLACE : "");

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setError("");
    setOcupado(true);
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password: clave });
    if (error) {
      setError(traducirError(error.code));
      setOcupado(false);
      return;
    }
    window.location.assign("/");
  }

  async function pedirEnlace() {
    if (!email.trim()) {
      setError("Escribe primero tu correo.");
      return;
    }
    setError("");
    setOcupado(true);
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${location.origin}/auth/callback` },
    });
    setOcupado(false);
    if (error) setError(traducirError(error.code));
    else setEnviado(true);
  }

  const campo =
    "w-full rounded-lg bg-zinc-900 border border-zinc-800 px-4 py-3 text-base focus:outline-none focus:border-emerald-600";

  return (
    <main className="min-h-screen bg-black text-white px-6 pt-12 pb-24">
      <div className="max-w-sm mx-auto">
        <p className="text-5xl text-center mb-3">🦖</p>
        <h1 className="font-brand text-3xl font-bold text-center mb-8">La Lista 9.0</h1>

        {enviado ? (
          <p role="status" className="text-center text-zinc-300">
            Te he enviado un enlace. Ábrelo en este mismo navegador.
          </p>
        ) : (
          <form onSubmit={entrar} className="space-y-4">
            <label className="block text-sm text-zinc-400">
              Correo
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${campo} mt-1 text-white`} />
            </label>
            <label className="block text-sm text-zinc-400">
              Contraseña
              <input type="password" required autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} className={`${campo} mt-1 text-white`} />
            </label>
            {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
            <button type="submit" disabled={ocupado} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-3 rounded-lg font-medium">
              {ocupado ? "Un momento..." : "Entrar"}
            </button>
            <button type="button" onClick={pedirEnlace} disabled={ocupado} className="w-full text-sm text-zinc-400 hover:text-white py-2">
              No tengo contraseña: enviadme un enlace
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
