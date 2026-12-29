"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase";

type Estado = "comprobando" | "dentro" | "sin-permiso" | "error";

/** Solo enseña la app a la familia. Los datos los protege Supabase; esto evita ver una app vacía. */
export default function AccesoFamilia({ children }: { children: ReactNode }) {
  const enLogin = usePathname() === "/login";
  const [estado, setEstado] = useState<Estado>("comprobando");
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (enLogin) return;
    let activo = true;

    async function comprobar() {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      if (!activo) return;
      if (!data.session) {
        window.location.replace("/login");
        return;
      }
      setEmail(data.session.user.email ?? "");
      const { data: esFamilia, error } = await supabase.rpc("es_familia");
      if (!activo) return;
      setEstado(error ? "error" : esFamilia === true ? "dentro" : "sin-permiso");
    }

    comprobar();
    return () => {
      activo = false;
    };
  }, [enLogin]);

  if (enLogin || estado === "dentro") return <>{children}</>;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      {estado === "comprobando" && <p className="text-gris">Despertando a Rex...</p>}
      {estado === "sin-permiso" && (
        <>
          <p>Has entrado, pero esta cuenta aún no está en la familia.</p>
          <p className="text-gris">{email}</p>
        </>
      )}
      {estado === "error" && (
        <>
          <p>No he podido conectar con la lista.</p>
          <button onClick={() => window.location.reload()} className="h-12 rounded-2xl border-2 border-tinta bg-mostaza px-5 font-rex text-lg font-bold">
            Reintentar
          </button>
        </>
      )}
    </main>
  );
}
