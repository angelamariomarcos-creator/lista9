"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase";

export default function CuentaPage() {
  const [clave, setClave] = useState("");
  const [repetida, setRepetida] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [guardada, setGuardada] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setError("");
    setGuardada(false);
    if (clave.length < 10) return setError("Pon al menos 10 caracteres.");
    if (clave !== repetida) return setError("Las dos contraseñas no coinciden.");

    setOcupado(true);
    const { error } = await createClient().auth.updateUser({ password: clave });
    setOcupado(false);
    if (error) {
      if (error.code === "same_password") setError("Esa ya es tu contraseña.");
      else if (error.code === "weak_password") setError("Es demasiado fácil. Prueba con otra más larga.");
      else if (error.code === "reauthentication_needed") setError("Sal, vuelve a entrar y prueba de nuevo.");
      else setError("No se ha podido guardar. Prueba otra vez.");
      return;
    }
    setClave("");
    setRepetida("");
    setGuardada(true);
  }

  const campo =
    "w-full rounded-lg bg-zinc-900 border border-zinc-800 px-4 py-3 text-base text-white mt-1 focus:outline-none focus:border-emerald-600";

  return (
    <main className="min-h-screen bg-black text-white p-4 pb-24">
      <div className="max-w-sm mx-auto">
        <h1 className="text-xl font-semibold mb-2">Tu contraseña</h1>
        <p className="text-sm text-zinc-400 mb-6">Con ella entras en cualquier móvil sin esperar ningún correo.</p>
        <form onSubmit={guardar} className="space-y-4">
          <label className="block text-sm text-zinc-400">
            Nueva contraseña
            <input type="password" required autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} className={campo} />
          </label>
          <label className="block text-sm text-zinc-400">
            Repítela
            <input type="password" required autoComplete="new-password" value={repetida} onChange={(e) => setRepetida(e.target.value)} className={campo} />
          </label>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          {guardada && <p role="status" className="text-sm text-emerald-400">🦖 Guardada. Ya puedes entrar con ella en el móvil.</p>}
          <button type="submit" disabled={ocupado} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-3 rounded-lg font-medium">
            {ocupado ? "Guardando..." : "Guardar contraseña"}
          </button>
        </form>
      </div>
    </main>
  );
}
