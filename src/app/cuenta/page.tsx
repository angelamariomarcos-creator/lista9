"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import Volver from "@/components/Volver";
import { olvidarFamilia } from "@/components/AccesoFamilia";
import { olvidarCesta } from "@/lib/cesta-local";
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

  async function salir() {
    await createClient().auth.signOut();
    olvidarCesta();
    olvidarFamilia();
    if ("caches" in window) await caches.delete("lista9-datos");
    window.location.assign("/login");
  }

  const campo =
    "mt-1 h-[52px] w-full rounded-xl border-2 border-linea bg-white px-4 text-base focus:border-tinta focus:outline-none";

  return (
    <main className="px-5 pb-28 pt-3">
      <div className="mx-auto max-w-sm">
        <Volver />
        <h1 className="font-rex text-[32px]/[38px] font-extrabold">Tu cuenta</h1>
        <h2 className="mt-5 font-rex text-[19px] font-bold">Cambiar la contraseña</h2>
        <p className="mb-4 text-gris">Con ella entras en cualquier móvil sin esperar ningún correo.</p>
        <form onSubmit={guardar} className="space-y-4">
          <label className="block font-semibold">
            Nueva contraseña
            <input type="password" required autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} className={campo} />
          </label>
          <label className="block font-semibold">
            Repítela
            <input type="password" required autoComplete="new-password" value={repetida} onChange={(e) => setRepetida(e.target.value)} className={campo} />
          </label>
          {error && <p role="alert" className="font-semibold text-carro-oscuro">{error}</p>}
          {guardada && <p role="status" className="font-semibold text-rex-oscuro">🦖 Guardada. Ya puedes entrar con ella en el móvil.</p>}
          <button type="submit" disabled={ocupado} className="h-[58px] w-full rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-xl font-extrabold disabled:opacity-60">
            {ocupado ? "Guardando..." : "Guardar contraseña"}
          </button>
        </form>
        <div className="solo-android mt-8">
          <h2 className="font-rex text-[19px] font-bold">Pósit para la pantalla de inicio</h2>
          <Link href="/posit" className="mt-3 flex h-[56px] items-center justify-center rounded-[18px] border-2 border-tinta bg-white font-rex text-lg font-bold">
            Poner la lista en mi móvil
          </Link>
        </div>
        <button onClick={salir} className="mt-8 h-12 w-full font-semibold text-carro-oscuro underline">
          Salir de la cuenta
        </button>
      </div>
    </main>
  );
}
