"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Contador from "@/components/Contador";
import Hoja from "@/components/Hoja";
import HojaNuevo from "@/components/HojaNuevo";
import { prepararOido, type Raro } from "@/lib/dictado";
import { leerCatalogo, leerVeces } from "@/lib/lecturas";
import type { Producto } from "@/lib/use-cesta";
import { MINIMO } from "@/lib/use-despensa";
import { useOido, type Problema } from "@/lib/use-oido";

/** `acabado`: ha dicho que ya no queda. `minimo`: solo si lo ha dicho. */
export type Dictado = { producto: Producto; cantidad: number; acabado: boolean; minimo?: number };
/** `oido`: lo que entendió el micrófono, si Rex ha tenido que adivinar. */
type Apunte = Dictado & { opciones: Producto[]; oido?: string };
type Borrador = { apuntes: Apunte[]; raros: Raro[] };
type Modo = "cesta" | "despensa";

const TEXTOS = {
  cesta: { titulo: "Dictar la compra", ejemplo: "«Leche, dos de tomates y cerveza»" },
  despensa: { titulo: "Dictar lo que hay", ejemplo: "«Dos de arroz, tres de leche, no queda aceite»" },
};
const PROBLEMAS: Record<Problema, string> = {
  "no-hay": "Este navegador no sabe escuchar. Prueba con Chrome, o escríbelo aquí.",
  "sin-permiso": "No tengo permiso para usar el micrófono. Dáselo a la página en los ajustes de Chrome, o escríbelo aquí.",
  "sin-red": "Para escucharte necesito internet. Mientras vuelve, escríbelo aquí.",
  "sin-micro": "No encuentro ningún micrófono. Escríbelo aquí.",
};

/** Si se cierra sin querer o se apaga el móvil, lo dictado sigue ahí. */
function leerBorrador(modo: Modo): Borrador {
  try {
    const b = JSON.parse(localStorage.getItem(`lista9-dictado-${modo}`) ?? "null") as Borrador | null;
    // Antes se guardaba solo lo dicho
    if (b) return { ...b, raros: b.raros.map((r) => (typeof r === "string" ? { dicho: r, parecidos: [] } : r)) };
  } catch {}
  return { apuntes: [], raros: [] };
}

function guardarBorrador(modo: Modo, b: Borrador) {
  try {
    if (b.apuntes.length + b.raros.length > 0) localStorage.setItem(`lista9-dictado-${modo}`, JSON.stringify(b));
    else localStorage.removeItem(`lista9-dictado-${modo}`);
  } catch {}
}

export function Micro({ size = 22 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="8.5" y="2.500" width="7" height="12" rx="3.500" fill="currentColor" />
      <path d="M5 11.500 q0 7 7 7 q7 0 7 -7 M12 18.500 V22" />
    </svg>
  );
}

type Props = { modo: Modo; onGuardar: (cosas: Dictado[]) => Promise<boolean>; onCerrar: () => void };

/** Se dice en voz alta, se repasa lo que ha entendido y se guarda todo de una vez. */
export default function HojaDictar({ modo, onGuardar, onCerrar }: Props) {
  const [catalogo, setCatalogo] = useState<{ productos: Producto[]; veces: Map<string, number> } | null>(null);
  const [{ apuntes, raros }, setBorrador] = useState(() => ({ ...leerBorrador(modo), raros: [] as Raro[] }));
  const [enEspera, setEnEspera] = useState<string[][]>(() => leerBorrador(modo).raros.map((r) => [r.dicho])); // Dicho antes de tener el catálogo
  const [creando, setCreando] = useState<string | null>(null);
  const [escrito, setEscrito] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const textos = TEXTOS[modo];

  const entender = useMemo(() => catalogo && prepararOido(catalogo.productos, catalogo.veces), [catalogo]);

  function cambiar(f: (b: Borrador) => Borrador) {
    setBorrador((prev) => {
      const nuevo = f(prev);
      guardarBorrador(modo, nuevo);
      return nuevo;
    });
  }

  function apuntar(versiones: string[]) {
    if (!entender) return setEnEspera((prev) => [...prev, versiones]);
    const { cosas, raros: nuevosRaros } = entender(versiones);
    setError("");
    cambiar((b) => {
      let lista = b.apuntes;
      for (const c of cosas) {
        const ya = lista.find((a) => a.producto.id === c.opciones[0].id || (c.opciones.length > 1 && c.opciones.some((o) => o.id === a.producto.id)));
        const acabado = c.nivel === "casi_sin";
        const cuantos = modo === "despensa" && acabado ? 0 : (c.cantidad ?? (modo === "despensa" && c.nivel === "suficiente" ? 2 : null));
        const apunte: Apunte = ya
          ? { ...ya, cantidad: cuantos ?? ya.cantidad, acabado, minimo: c.minimo ?? ya.minimo, oido: c.oido }
          : { producto: c.opciones[0], opciones: c.opciones, cantidad: cuantos ?? 1, acabado, minimo: c.minimo ?? undefined, oido: c.oido };
        lista = [apunte, ...lista.filter((a) => a !== ya)];
      }
      return { apuntes: lista, raros: [...nuevosRaros, ...b.raros.filter((r) => !nuevosRaros.some((n) => n.dicho === r.dicho))] };
    });
  }

  const { escuchando, listo, oyendo, problema, empezar, parar } = useOido(apuntar);

  useEffect(() => {
    empezar();
    Promise.all([leerCatalogo(), leerVeces()]).then(([{ data, error }, veces]) => {
      if (error) {
        console.error("Error al cargar los productos:", error);
        setError("No he podido cargar los productos. Cierra esto y prueba otra vez.");
      } else setCatalogo({ productos: data as Producto[], veces });
    });
  }, [empezar]);

  useEffect(() => {
    if (!entender || enEspera.length === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEnEspera([]);
    enEspera.forEach(apuntar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entender, enEspera]);

  const retocar = (id: string, cambio: Partial<Apunte>) => cambiar((b) => ({ ...b, apuntes: b.apuntes.map((a) => (a.producto.id === id ? { ...a, ...cambio } : a)) }));
  const quitar = (id: string) => cambiar((b) => ({ ...b, apuntes: b.apuntes.filter((a) => a.producto.id !== id) }));
  const olvidar = (raro: string) => cambiar((b) => ({ ...b, raros: b.raros.filter((r) => r.dicho !== raro) }));

  function elegir(id: string, producto: Producto) {
    cambiar((b) => ({
      ...b,
      apuntes: b.apuntes.filter((a) => a.producto.id === id || a.producto.id !== producto.id).map((a) => (a.producto.id === id ? { ...a, producto, opciones: [producto] } : a)),
    }));
  }

  function estrenar(p: Producto) {
    setCreando(null);
    setCatalogo((prev) => prev && { ...prev, productos: [...prev.productos.filter((x) => x.id !== p.id), p] });
    if (creando !== null) acertar(creando, p);
  }

  /** Lo que no se había entendido era esto. */
  function acertar(dicho: string, p: Producto) {
    cambiar((b) => ({
      apuntes: b.apuntes.some((a) => a.producto.id === p.id) ? b.apuntes : [{ producto: p, opciones: [p], cantidad: 1, acabado: false }, ...b.apuntes],
      raros: b.raros.filter((r) => r.dicho !== dicho),
    }));
  }

  function escribir(e: FormEvent) {
    e.preventDefault();
    if (!escrito.trim()) return;
    apuntar([escrito]);
    setEscrito("");
  }

  async function guardar() {
    parar();
    setGuardando(true);
    setError("");
    const bien = await onGuardar(apuntes);
    if (!bien) {
      setGuardando(false);
      return setError("No se ha guardado. Lo dictado sigue aquí: prueba otra vez.");
    }
    guardarBorrador(modo, { apuntes: [], raros: [] });
    onCerrar();
  }

  const n = apuntes.length;
  const cosas = n === 1 ? "1 cosa" : `${n} cosas`;

  return (
    <>
    <Hoja titulo={textos.titulo} onCerrar={onCerrar}>
      <div className="flex items-center gap-4">
        <button
          onClick={escuchando ? parar : empezar}
          aria-pressed={escuchando}
          aria-label={escuchando ? "Dejar de escuchar" : "Escuchar"}
          className={`flex size-[76px] flex-none items-center justify-center rounded-full border-2 border-tinta ${escuchando ? `bg-carro text-white ${listo ? "escucha" : "opacity-50"}` : "bg-mostaza"}`}
        >
          <Micro size={36} />
        </button>
        <div aria-live="polite" className="min-w-0 flex-1">
          <p className="font-rex text-xl/[24px] font-bold">{escuchando ? (oyendo ? "Oigo..." : listo ? "Te escucho" : "Un segundo...") : "Toca para hablar"}</p>
          <p className="mt-0.5 text-[16px]/[21px] text-gris [overflow-wrap:anywhere]">{oyendo || (n === 0 ? `Di algo como ${textos.ejemplo}` : "Di varias cosas seguidas. Si sale «Un segundo», espera.")}</p>
        </div>
      </div>

      {problema && (
        <form onSubmit={escribir} className="mt-4">
          <p role="alert" className="mb-2 font-semibold">{PROBLEMAS[problema]}</p>
          <div className="flex gap-2">
            <input value={escrito} onChange={(e) => setEscrito(e.target.value)} aria-label="Escribe lo que dirías" placeholder="leche, dos de tomates..." className="h-12 min-w-0 flex-1 rounded-xl border-2 border-linea px-3 text-[17px]" />
            <button className="h-12 flex-none rounded-xl border-2 border-tinta bg-mostaza px-4 font-rex font-bold">Apuntar</button>
          </div>
        </form>
      )}

      {n > 0 && (
        <ul className="mt-5 grid gap-2" aria-label="Lo que he apuntado">
          {apuntes.map(({ producto: p, opciones, cantidad, minimo, acabado, oido }) => (
            <li key={p.id} className="rounded-2xl bg-papel py-1.5 pl-3 pr-1">
              <div className="flex min-h-12 items-center gap-2.5">
                <span aria-hidden="true" className="text-[26px]">{p.emoji}</span>
                <span className="min-w-0 flex-1 text-[17px]/[21px] font-semibold">
                  {p.nombre}
                  {modo === "despensa" && minimo !== undefined && <span className="block text-sm font-normal text-gris">Mínimo {minimo}</span>}
                  {oido && <span className="block text-sm font-normal text-gris">Oí «{oido}»</span>}
                  {modo === "cesta" && acabado && <span className="block text-sm font-normal text-gris">En casa no queda</span>}
                </span>
                <Contador valor={cantidad} etiqueta={p.nombre} min={modo === "cesta" ? 1 : 0} falta={modo === "despensa" && cantidad < (minimo ?? MINIMO)} onCambiar={(c) => retocar(p.id, { cantidad: c ?? 0 })} />
                <Fuera etiqueta={`Quitar ${p.nombre}`} onClick={() => quitar(p.id)} />
              </div>
              {opciones.length > 1 && (
                <div role="group" aria-label="¿Cuál de estos?" className="mb-2 mr-2 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[15px] font-semibold text-gris">¿Cuál?</span>
                  {opciones.map((o) => (
                    <button key={o.id} onClick={() => elegir(p.id, o)} className={`h-11 rounded-full border-2 px-3 text-[15px] font-semibold ${o.id === p.id ? "border-tinta bg-mostaza" : "border-linea bg-white"}`}>
                      {o.nombre}
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {raros.length > 0 && (
        <section className="mt-5" aria-label="Sin entender">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-rex text-lg font-bold">Esto no lo he pillado</h3>
            {raros.length > 1 && (
              <button onClick={() => cambiar((b) => ({ ...b, raros: [] }))} className="h-11 px-2 font-semibold text-gris underline">
                Quitar todo
              </button>
            )}
          </div>
          <ul className="mt-1 grid gap-2">
            {raros.map(({ dicho, parecidos }) => (
              <li key={dicho} className="rounded-2xl bg-papel pb-2 pl-3.5 pr-1">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">«{dicho}»</span>
                  <Fuera etiqueta={`Olvidar ${dicho}`} onClick={() => olvidar(dicho)} />
                </div>
                <div className="flex flex-wrap gap-1.5 pr-2">
                  {parecidos.map((p) => (
                    <button key={p.id} onClick={() => acertar(dicho, p)} className="h-11 rounded-full border-2 border-tinta bg-mostaza px-3 text-[15px] font-semibold">
                      {p.emoji} {p.nombre}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      parar();
                      setCreando(dicho);
                    }}
                    aria-label={`Crear ${dicho}`}
                    className="h-11 rounded-full border-2 border-linea bg-white px-3 text-[15px] font-semibold"
                  >
                    {parecidos.length > 0 ? "Es otra cosa" : "Crear producto"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {error && <p role="alert" className="mt-4 font-semibold text-carro-oscuro">{error}</p>}
      {n > 0 && (
        <div className="sticky -bottom-[calc(1.5rem+env(safe-area-inset-bottom))] -mb-[calc(1.5rem+env(safe-area-inset-bottom))] mt-3 bg-white pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-2">
          {raros.length > 0 && <p className="mb-1.5 text-center text-[15px] text-gris">{raros.length === 1 ? "1 cosa sin pillar, al final de la lista" : `${raros.length} cosas sin pillar, al final de la lista`}</p>}
          <button onClick={guardar} disabled={guardando || oyendo !== ""} className="h-[58px] w-full rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-xl font-extrabold disabled:bg-papel">
            {guardando ? "Guardando..." : oyendo ? "Te estoy oyendo..." : modo === "cesta" ? `Echar ${cosas} a la cesta` : `Guardar ${cosas} en la despensa`}
          </button>
        </div>
      )}
    </Hoja>
      {creando !== null && <HojaNuevo nombre={creando.charAt(0).toUpperCase() + creando.slice(1, 40)} boton="Crear y apuntar" enPasillo={modo === "despensa" ? "Despensa" : ""} onCreado={estrenar} onCerrar={() => setCreando(null)} />}
    </>
  );
}

function Fuera({ etiqueta, onClick }: { etiqueta: string; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={etiqueta} className="flex size-11 flex-none items-center justify-center rounded-full text-gris">
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round">
        <path d="M5 5 L19 19 M19 5 L5 19" />
      </svg>
    </button>
  );
}
