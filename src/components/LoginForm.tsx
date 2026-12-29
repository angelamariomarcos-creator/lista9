"use client";

import { useState, type FormEvent } from "react";
import Bocadillo from "@/components/Bocadillo";
import Rex from "@/components/Rex";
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
    "h-[52px] w-full rounded-xl border-2 border-linea bg-white px-4 text-base focus:border-tinta focus:outline-none";

  return (
    <main className="min-h-dvh pb-16">
      <header className="overflow-hidden bg-rex">
        <div className="relative mx-auto h-[236px] max-w-sm">
          <Rex className="absolute right-0 top-[52px] w-[156px]" />
          <h1 className="px-5 pt-4 font-rex text-[32px] font-extrabold text-white">La Lista 9.0</h1>
          <div className="absolute left-5 top-[84px] w-[190px]">
            <Bocadillo>Contraseña, que aquí no entra cualquiera.</Bocadillo>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-sm px-5 pt-6">

        {enviado ? (
          <p role="status" className="text-center text-lg">
            Te he enviado un enlace. Ábrelo en este mismo navegador.
          </p>
        ) : (
          <form onSubmit={entrar} className="space-y-4">
            <label className="block font-semibold">
              Correo
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${campo} mt-1`} />
            </label>
            <label className="block font-semibold">
              Contraseña
              <input type="password" required autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} className={`${campo} mt-1`} />
            </label>
            {error && <p role="alert" className="font-semibold text-carro-oscuro">{error}</p>}
            <button type="submit" disabled={ocupado} className="h-[58px] w-full rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-xl font-extrabold disabled:opacity-60">
              {ocupado ? "Un momento..." : "Entrar"}
            </button>
            <button type="button" onClick={pedirEnlace} disabled={ocupado} className="h-12 w-full font-semibold underline">
              No tengo contraseña: enviadme un enlace
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
