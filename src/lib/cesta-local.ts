import { notificarProducto } from "@/lib/notificar";
import { createClient } from "@/lib/supabase";
import type { LineaCesta, Producto } from "@/lib/use-cesta";

/**
 * La cesta que recuerda este móvil. Todo lo que se toca se apunta primero aquí y luego se manda,
 * en orden. Sin cobertura se queda apuntado y sale en cuanto vuelve la señal.
 */
type Ref = { id: string; product_id: string };
type Cambio = { op: string } & (
  | { tipo: "anadir"; product_id: string; producto: Omit<Producto, "id"> }
  | { tipo: "marcar"; linea: Ref; comprado: boolean }
  | { tipo: "cantidad"; linea: Ref; cantidad: number }
  | { tipo: "quitar"; lineas: Ref[] }
  | { tipo: "terminar" }
);
// Omit no reparte entre las variantes de una unión; esto sí
type SinOp<T> = T extends unknown ? Omit<T, "op"> : never;

export type Resultado = { estado: "hecho" | "apuntado" | "rechazado"; dato?: unknown };
export type EstadoCesta = { base: LineaCesta[] | null; cola: Cambio[]; lineas: LineaCesta[]; sinRed: boolean };

const CLAVE_BASE = "lista9-cesta";
const CLAVE_COLA = "lista9-cola:";
const ESPERA = 8000;

const VACIO: EstadoCesta = { base: null, cola: [], lineas: [], sinRed: false };
let estado: EstadoCesta | null = null;
let version = 0; // Sube con cada cambio guardado, para no pisarlo con una lectura más vieja
let lecturas = 0;
let ultimaLectura = 0;
let enviando = false;
const oyentes = new Set<() => void>();
const esperas = new Map<string, (r: Resultado) => void>();

function leer<T>(clave: string, sino: T): T {
  try {
    return (JSON.parse(localStorage.getItem(clave) ?? "null") as T | null) ?? sino;
  } catch {
    return sino;
  }
}

function guardar(clave: string, valor: unknown) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    // Sin sitio o sin permiso: vale mientras la app siga abierta
  }
}

/*
 * Cada cambio va en su propia clave, con la hora delante para saber el orden. Si fueran todos juntos,
 * dos pestañas apuntando a la vez podrían pisarse.
 */
const sinSitio = new Map<string, Cambio>(); // Los que el móvil no ha dejado guardar

let ultimaHora = 0;

function apuntar(c: Cambio) {
  ultimaHora = Math.max(Date.now(), ultimaHora + 1); // Nunca dos con la misma hora
  const clave = `${CLAVE_COLA}${String(ultimaHora).padStart(14, "0")}-${c.op}`;
  try {
    localStorage.setItem(clave, JSON.stringify(c));
  } catch {
    sinSitio.set(clave, c);
  }
}

function clavesDeCola(): string[] {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(CLAVE_COLA));
  } catch {
    return [];
  }
}

function tachar(op: string) {
  for (const clave of clavesDeCola()) if (clave.endsWith(op)) localStorage.removeItem(clave);
  for (const clave of sinSitio.keys()) if (clave.endsWith(op)) sinSitio.delete(clave);
}

function colaAhora(): Cambio[] {
  return [...clavesDeCola(), ...sinSitio.keys()].sort().flatMap((k) => sinSitio.get(k) ?? leer<Cambio | null>(k, null) ?? []);
}

export function verCesta(): EstadoCesta {
  if (!estado) {
    const base = leer<LineaCesta[] | null>(CLAVE_BASE, null);
    const cola = colaAhora();
    estado = { base, cola, lineas: cola.reduce(aplicar, base ?? []), sinRed: false };
  }
  return estado;
}

export const verCestaServidor = () => VACIO;

function poner(nuevo: Partial<Pick<EstadoCesta, "base" | "sinRed">>) {
  const antes = verCesta();
  const { base, sinRed } = { ...antes, ...nuevo };
  if (base !== antes.base) guardar(CLAVE_BASE, base);
  const cola = colaAhora();
  estado = { base, cola, sinRed, lineas: cola.reduce(aplicar, base ?? []) };
  oyentes.forEach((avisar) => avisar());
}

export function escucharLocal(avisar: () => void): () => void {
  if (oyentes.size === 0) window.addEventListener("storage", otraPestana);
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
    if (oyentes.size === 0) window.removeEventListener("storage", otraPestana);
  };
}

function otraPestana(e: StorageEvent) {
  if (e.key !== null && e.key !== CLAVE_BASE && !e.key.startsWith(CLAVE_COLA)) return;
  const { sinRed } = verCesta();
  estado = null;
  estado = { ...verCesta(), sinRed };
  oyentes.forEach((avisar) => avisar());
}

/** La línea a la que se refiere un cambio. Si se creó sin cobertura, su id definitivo es otro: se busca por producto. */
function buscar(lineas: LineaCesta[], ref: Ref, comprado?: boolean): LineaCesta | undefined {
  return (
    lineas.find((l) => l.id === ref.id) ??
    (ref.id.startsWith("nueva:") ? lineas.find((l) => l.product_id === ref.product_id && (comprado === undefined || l.comprado === comprado)) : undefined)
  );
}

/** Cómo queda la cesta después de un cambio. Hace lo mismo que las funciones de la base de datos. */
export function aplicar(lineas: LineaCesta[], c: Cambio): LineaCesta[] {
  if (c.tipo === "terminar") return lineas.filter((l) => !l.comprado);
  if (c.tipo === "anadir") {
    const ya = lineas.find((l) => l.product_id === c.product_id && !l.comprado);
    if (ya) return lineas.map((l) => (l === ya ? { ...l, cantidad: Math.min(99, l.cantidad + 1) } : l));
    return [{ id: `nueva:${c.op}`, product_id: c.product_id, comprado: false, cantidad: 1, anadido_por: null, products: c.producto }, ...lineas];
  }
  if (c.tipo === "quitar") {
    const fuera = new Set(c.lineas.map((r) => buscar(lineas, r)));
    return lineas.filter((l) => !fuera.has(l));
  }
  const linea = buscar(lineas, c.linea, c.tipo === "marcar" ? !c.comprado : undefined);
  if (!linea) return lineas;
  if (c.tipo === "cantidad") return lineas.map((l) => (l === linea ? { ...l, cantidad: c.cantidad } : l));
  if (linea.comprado === c.comprado) return lineas;
  // Al desmarcar, si ya hay otra igual pendiente, se juntan
  const gemela = c.comprado ? undefined : lineas.find((l) => l !== linea && l.product_id === linea.product_id && !l.comprado);
  if (gemela) {
    const cantidad = Math.min(99, gemela.cantidad + linea.cantidad);
    return lineas.filter((l) => l !== linea).map((l) => (l === gemela ? { ...l, cantidad } : l));
  }
  return lineas.map((l) => (l === linea ? { ...l, comprado: c.comprado } : l));
}

/** Trae la cesta de verdad. Si no hay red, se queda la que había. */
export async function recargar(): Promise<void> {
  if (!navigator.onLine) return poner({ sinRed: true });
  const alEmpezar = version;
  const lectura = ++lecturas;
  const { data, error, status } = await conLimite(
    createClient()
      .from("cesta")
      .select("id, product_id, comprado, cantidad, anadido_por, products(nombre, emoji, categoria, precio)")
      .order("creado_en", { ascending: false })
      .abortSignal(AbortSignal.timeout(ESPERA))
  );
  // Ya ha llegado otra lectura más nueva
  if (lectura < ultimaLectura) return;
  if (error) {
    console.error("Error al cargar la cesta:", error);
    poner({ sinRed: sinRespuesta(status) });
    return;
  }
  // Mientras llegaba se ha guardado algo: esta copia ya es vieja
  if (alEmpezar !== version) return recargar();
  ultimaLectura = lectura;
  poner({ base: data as unknown as LineaCesta[], sinRed: false });
}

/** Apunta un cambio y lo manda. Se resuelve cuando se guarda o, sin cobertura, cuando queda apuntado. */
export function hacer(cambio: SinOp<Cambio>): Promise<Resultado> {
  const c = { ...cambio, op: crypto.randomUUID() } as Cambio;
  apuntar(c);
  poner({});
  const resultado = new Promise<Resultado>((resolver) => esperas.set(c.op, resolver));
  if (verCesta().sinRed) resolver(c.op, { estado: "apuntado" }); // Ya se sabe que no hay red: no hace falta esperar
  enviar();
  return resultado;
}

function resolver(op: string, r: Resultado) {
  esperas.get(op)?.(r);
  esperas.delete(op);
}

type Respuesta = { error: unknown; status: number; data?: unknown };

/** Renovar la sesión sin red puede tardar medio minuto: pasado el límite, cuenta como que no hay respuesta. */
function conLimite(peticion: PromiseLike<Respuesta>): Promise<Respuesta> {
  let reloj = 0;
  const limite = new Promise<Respuesta>((r) => {
    reloj = window.setTimeout(() => r({ error: "sin respuesta", status: 0 }), ESPERA + 1000);
  });
  return Promise.race([Promise.resolve(peticion), limite]).finally(() => clearTimeout(reloj));
}

const sinRespuesta = (status: number) => status === 0 || status === 401 || status === 408 || status === 429 || status >= 500;

async function mandar(c: Cambio): Promise<Respuesta> {
  const supabase = createClient();
  const limite = AbortSignal.timeout(ESPERA);
  const base = verCesta().base ?? [];
  const nada = { error: null, status: 200 };
  switch (c.tipo) {
    case "anadir":
      return supabase.rpc("anadir_una_vez", { p_op: c.op, p_product_id: c.product_id }).abortSignal(limite);
    case "marcar": {
      const l = buscar(base, c.linea, !c.comprado);
      return l ? supabase.rpc("marcar_cesta", { p_id: l.id, p_comprado: c.comprado }).abortSignal(limite) : nada;
    }
    case "cantidad": {
      const l = buscar(base, c.linea);
      return l ? supabase.from("cesta").update({ cantidad: c.cantidad }).eq("id", l.id).abortSignal(limite) : nada;
    }
    case "quitar": {
      const ids = c.lineas.flatMap((r) => buscar(base, r)?.id ?? []);
      return ids.length > 0 ? supabase.from("cesta").delete().in("id", ids).abortSignal(limite) : nada;
    }
    case "terminar":
      return supabase.rpc("terminar_compra").abortSignal(limite);
  }
}

async function vaciarCola() {
  while (true) {
    const [c] = colaAhora();
    if (!c) break;
    const { error, status, data } = navigator.onLine ? await conLimite(mandar(c)) : { error: "sin red", status: 0, data: null };

    if (error && sinRespuesta(status)) {
      poner({ sinRed: true });
      verCesta().cola.forEach((x) => resolver(x.op, { estado: "apuntado" }));
      return;
    }
    version++;
    tachar(c.op);
    const base = leer(CLAVE_BASE, verCesta().base);
    if (error) {
      console.error(`La cesta no acepta el cambio (${c.tipo}):`, error);
      poner({ sinRed: false });
      await recargar();
      resolver(c.op, { estado: "rechazado" });
      continue;
    }
    poner({ base: aplicar(base ?? [], c), sinRed: false });
    if (c.tipo === "anadir") {
      if (data) notificarProducto(c.producto.nombre);
      // Lo que venga detrás puede referirse a esta línea: hace falta su id de verdad
      await recargar();
    }
    resolver(c.op, { estado: "hecho", dato: data });
  }
  // Lo que haya mandado otra pestaña también está hecho
  const quedan = new Set(colaAhora().map((x) => x.op));
  [...esperas.keys()].filter((op) => !quedan.has(op)).forEach((op) => resolver(op, { estado: "hecho" }));
}

/** Manda lo apuntado, de uno en uno. Si hay dos pestañas abiertas, solo trabaja una. */
export async function enviar(): Promise<void> {
  if (enviando || colaAhora().length === 0) return;
  enviando = true;
  try {
    if (navigator.locks) await navigator.locks.request("lista9-cola", vaciarCola);
    else await vaciarCola();
  } catch (e) {
    console.error("Error al mandar los cambios de la cesta:", e);
    poner({ sinRed: true });
    verCesta().cola.forEach((x) => resolver(x.op, { estado: "apuntado" }));
  } finally {
    enviando = false;
  }
  // Por si se ha tocado algo justo al terminar
  if (!verCesta().sinRed && colaAhora().length > 0) return enviar();
}

/** Al salir de la cuenta no queda nada de la cesta en el móvil. */
export function olvidarCesta() {
  try {
    localStorage.removeItem(CLAVE_BASE);
    localStorage.removeItem("lista9-dictado-cesta");
    localStorage.removeItem("lista9-dictado-despensa");
    clavesDeCola().forEach((clave) => localStorage.removeItem(clave));
  } catch {}
  estado = null;
}
