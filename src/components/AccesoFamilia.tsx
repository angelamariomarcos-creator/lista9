"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import SalidaDeEmergencia from "@/components/SalidaDeEmergencia";
import { createClient } from "@/lib/supabase";

type Estado = "comprobando" | "dentro" | "sin-permiso" | "error";

const CLAVE = "lista9-familia";
const INTENTOS = 3;
const ESPERA = 5000;

/** Con mala cobertura una petición puede quedarse esperando para siempre: pasado un rato, se da por perdida. */
function conLimite<T>(tarea: PromiseLike<T>, que: string): Promise<T> {
  let reloj = 0;
  const limite = new Promise<never>((_, fallar) => {
    reloj = window.setTimeout(() => fallar(new Error(`${que}: sin respuesta`)), ESPERA);
  });
  return Promise.race([Promise.resolve(tarea), limite]).finally(() => clearTimeout(reloj));
}

/** Este móvil ya entró antes: la app se abre al momento, también sin cobertura, y se comprueba por detrás. */
function conocido(): boolean {
  try {
    return localStorage.getItem(CLAVE) === "si";
  } catch {
    return false;
  }
}

function recordar() {
  try {
    localStorage.setItem(CLAVE, "si");
  } catch {}
}

export function olvidarFamilia() {
  try {
    localStorage.removeItem(CLAVE);
  } catch {}
}

/** Devuelve si es de la familia y su correo, o null si no ha iniciado sesión. */
async function quienEntra(): Promise<{ esFamilia: boolean; email: string } | null> {
  const supabase = createClient();
  const { data, error: sinSesion } = await conLimite(supabase.auth.getSession(), "sesión");
  if (sinSesion && isAuthRetryableFetchError(sinSesion)) throw sinSesion;
  if (!data.session) return null;
  const { data: esFamilia, error } = await conLimite(supabase.rpc("es_familia"), "familia");
  if (error) throw new Error(`familia: ${error.message}`);
  return { esFamilia: esFamilia === true, email: data.session.user.email ?? "" };
}

/** Solo enseña la app a la familia. Los datos los protege Supabase; esto evita ver una app vacía. */
export default function AccesoFamilia({ children }: { children: ReactNode }) {
  const enLogin = usePathname() === "/login";
  const [estado, setEstado] = useState<Estado>("comprobando");
  const [email, setEmail] = useState("");
  const [detalle, setDetalle] = useState("");

  useEffect(() => {
    if (enLogin) return;
    let activo = true;

    async function comprobar() {
      const yaEntro = conocido();
      if (yaEntro) setEstado("dentro");
      for (let intento = 1; activo; intento++) {
        try {
          const persona = await quienEntra();
          if (!activo) return;
          if (!persona) {
            olvidarFamilia();
            window.location.replace("/login");
            return;
          }
          setEmail(persona.email);
          if (persona.esFamilia) recordar();
          else olvidarFamilia();
          setEstado(persona.esFamilia ? "dentro" : "sin-permiso");
          return;
        } catch (e) {
          console.error("No se ha podido comprobar quién entra:", e);
          if (intento < INTENTOS) continue;
          if (!activo || yaEntro) return;
          setDetalle(e instanceof Error ? e.message : "");
          setEstado("error");
          return;
        }
      }
    }

    comprobar();
    return () => {
      activo = false;
    };
  }, [enLogin]);

  if (enLogin || estado === "dentro") return <>{children}</>;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      {estado === "comprobando" && (
        <>
          <p className="text-gris">Despertando a Rex...</p>
          {/* Si la app no llega ni a arrancar, esto aparece solo, sin necesitar código */}
          <div className="arranque-lento">
            <SalidaDeEmergencia />
          </div>
        </>
      )}
      {estado === "sin-permiso" && (
        <>
          <p>Has entrado, pero esta cuenta aún no está en la familia.</p>
          <p className="text-gris">{email}</p>
        </>
      )}
      {estado === "error" && <SalidaDeEmergencia detalle={detalle} />}
    </main>
  );
}
