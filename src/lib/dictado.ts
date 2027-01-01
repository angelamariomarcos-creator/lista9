import { sinTildes } from "@/lib/pasillos";
import type { Producto } from "@/lib/use-cesta";

type Nivel = "casi_sin" | "poco" | "suficiente";

/**
 * Entiende una frase dictada, que llega sin comas: «dos de tomates leche se acaba el aceite».
 * El navegador manda varias versiones de lo que ha oído: se queda la que más productos reconoce.
 * `oido` es lo que se entendió de verdad, si ha habido que adivinar. `opciones` lleva más de un producto cuando no está claro cuál es, con el más probable delante.
 */
export type Cosa = { opciones: Producto[]; cantidad: number | null; nivel: Nivel | null; minimo: number | null; oido?: string };
/** Lo que no está en el catálogo, con lo que más se le parece. */
export type Raro = { dicho: string; parecidos: Producto[] };
export type Entendido = { cosas: Cosa[]; raros: Raro[] };

type Palabra = { texto: string; llana: string; raiz: string; corte: boolean };
type Hallazgo = { opciones: Producto[]; fin: number };

const lista = (s: string) => s.split(" ");
const MUDAS = new Set(lista("de del la el los las lo en para al a"));
const ARTICULOS = new Set(lista("el la los las"));
const UNEN = new Set(lista("en con sin para al"));
const NUMEROS: Record<string, number> = {
  un: 1, una: 1, uno: 1, medio: 1, media: 1, otro: 1, otra: 1, par: 2, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6,
  siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20,
  cuarto: 1, cien: 99, ciento: 99, doscientos: 99, trescientos: 99, cuatrocientos: 99, quinientos: 99,
};
const ENVASES = new Set(
  lista(
    "kilo kilos litro litros paquete paquetes bote botes lata latas botella botellas bolsa bolsas caja cajas brik briks brick bricks bric brics sobre sobres carton cartones bandeja bandejas tarro tarros docena docenas pack packs rollo rollos lonchas garrafa garrafas barra barras tableta tabletas manojo unidad unidades cosa cosas"
  )
);
const PESOS = new Set(lista("gramo gramos mililitros centilitros gr g ml"));
const RELLENO = new Set(
  lista(
    "y e o pues tambien luego ademas eh em vale bueno venga rex por favor quiero queremos necesito necesitamos hace hacen falta faltan apunta apuntame anade anademe pon ponme mete compra comprar compres compremos trae traeme traer hay habia tengo tenemos queda quedan quedaba me nos te se ya mas aqui esta este esto estos veo unos unas que lista cesta compra nevera despensa armario casa ver solo es son si no enrique tipo marca"
  )
);
/** Detrás de un producto no cambian cuál es: «pimientos rojos». */
const ADJETIVOS = new Set(
  lista("rojo rojos roja rojas verde verdes amarillo amarillos amarilla amarillas morada moradas maduro maduros madura maduras fresco frescos fresca frescas grande grandes pequeno pequenos pequena pequenas bueno buenos buena buenas normal normales corral fina fino finas finos gorda gordo entero enteros enteras natural casero casera cocido cocidos cocida cocidas")
);

/** Cómo se dice cuánto queda. `verbo`: puede ir delante o detrás del producto. `varios`: vale para todo lo que sigue. */
const CUANTO: { dicho: string[]; nivel: Nivel; verbo?: boolean; varios?: boolean }[] = (
  [
    ...lista("mucho mucha muchos muchas").flatMap((m) => lista("queda quedan hay tengo tenemos").map((v) => [`no ${v} ${m}`, "poco"])),
    ...lista("casi apenas").flatMap((c) => lista("queda quedan hay tengo tenemos").flatMap((v) => [[`${c} no ${v}`, "casi_sin"], [`${c} ${v}`, "casi_sin"]])),
    ...lista("queda hay tengo tenemos").map((v) => [`no ${v}`, "casi_sin"]),
    ["no quedan", "casi_sin", "s"],
    ["se esta acabando", "casi_sin", "v"], ["se estan acabando", "casi_sin", "vs"], ["esta acabando", "casi_sin", "v"],
    ["se ha acabado", "casi_sin", "v"], ["se han acabado", "casi_sin", "vs"],
    ["se acaba", "casi_sin", "v"], ["se acaban", "casi_sin", "vs"], ["se acabo", "casi_sin", "v"],
    ["se termina", "casi_sin", "v"], ["se terminan", "casi_sin", "vs"], ["casi nada", "casi_sin"],
    ["hace falta", "casi_sin"], ["hacen falta", "casi_sin", "s"], ["falta", "casi_sin"], ["faltan", "casi_sin", "s"],
    ["un poco", "poco"], ["muy poco", "poco"], ["muy poca", "poco"], ...lista("poco poca pocos pocas poquito poquita").map((p) => [p, "poco"]),
    ["de sobra", "suficiente", "v"], ["un monton", "suficiente"], ...lista("mucho mucha muchos muchas bastante bastantes suficiente suficientes").map((m) => [m, "suficiente"]),
  ] as [string, Nivel, string?][]
)
  .map(([dicho, nivel, t = ""]) => ({ dicho: lista(dicho), nivel, verbo: t.includes("v"), varios: t.includes("s") }))
  .sort((a, b) => b.dicho.length - a.dicho.length);

/** Lo que en casa se llama de otra manera que en el catálogo. */
const APODOS: [string, string][] = [
  ["coca cola", "refresco cola"], ["cocacola", "refresco cola"], ["pepsi", "refresco cola"], ["fanta", "refresco"],
  ["cola cao", "cacao polvo"], ["colacao", "cacao polvo"], ["nesquik", "cacao polvo"],
  ["papel vater", "papel higienico"], ["papel wc", "papel higienico"], ["papel baño", "papel higienico"],
  ["papel plata", "papel aluminio"], ["papel albal", "papel aluminio"], ["albal", "papel aluminio"],
  ["papel film", "film transparente"], ["papel transparente", "film transparente"], ["rollo cocina", "papel cocina"],
  ["pasta dental", "pasta dientes"], ["dentifrico", "pasta dientes"], ["cuchillas", "maquinilla afeitar"],
  ["jamon york", "jamon cocido"], ["york", "jamon cocido"], ["barra pan", "pan barra"], ["pan bimbo", "pan molde"],
  ["lonchas queso", "queso lonchas"], ["queso lonchas", "queso lonchas"], ["latas atun", "atun lata"], ["lata atun", "atun lata"],
  ["lata mejillones", "mejillon lata"], ["latas mejillones", "mejillon lata"],
  ["espagueti", "espaguetis"], ["spaghetti", "espaguetis"], ["tallarines", "pasta"], ["nescafe", "cafe soluble"], ["nocilla", "crema cacao"], ["nutella", "crema cacao"],
  ["maicena", "harina maiz"], ["sopa sobre", "sopa sobre"], ["avecrem", "pastillas caldo"], ["kleenex", "pañuelos papel"], ["clinex", "pañuelos papel"], ["cuscus", "cuscus"],
  ["actimel", "yogur liquido"], ["philadelphia", "crema queso"], ["pure patata", "pure patatas"], ["guisqui", "whisky"],
  ["papas", "patatas"], ["bananas", "platanos"], ["mahonesa", "mayonesa"], ["habichuelas", "alubias"], ["judias blancas", "alubias"],
  ["fairy", "lavavajillas"], ["mistol", "lavavajillas"], ["lavaplatos", "lavavajillas"], ["fregasuelos", "friegasuelos"],
  ["detergente ropa", "detergente lavadora"], ["detergente", "detergente lavadora"], ["jabon ducha", "gel ducha"], ["champus", "champu"],
];

/** Singular y plural acaban iguales: tomates y tomate, limones y limón, nueces y nuez. */
function raizDe(llana: string): string {
  if (llana === "yogurt" || llana === "yogurts") return "yogur";
  if (llana.length <= 3) return llana;
  const raiz = llana.replace(/s$/, "").replace(/e$/, "");
  return raiz.replace(/z$/, "c");
}

/** Como suena: harina y «arina», vino y «bino». */
function sonido(llana: string): string {
  return llana
    .replace(/h/g, "").replace(/v/g, "b").replace(/ll/g, "y").replace(/qu/g, "k").replace(/gu(?=[ei])/g, "g")
    .replace(/g(?=[ei])/g, "j").replace(/c(?=[ei])/g, "s").replace(/[ck]/g, "k").replace(/z/g, "s").replace(/(.)\1/g, "$1").replace(/s$/, "");
}

/** De 0 a 1. Perder el principio de la palabra resta poco, que es lo que más se come el micrófono. */
function parecido(a: string, b: string): number {
  if (a === b) return 1;
  let fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    fila = nueva;
  }
  let cola = 0;
  while (cola < Math.min(a.length, b.length) && a[a.length - 1 - cola] === b[b.length - 1 - cola]) cola++;
  return Math.max(1 - fila[b.length] / Math.max(a.length, b.length), cola >= 4 ? (0.95 * cola) / b.length : 0);
}

function trocear(frase: string): Palabra[] {
  const palabras: Palabra[] = [];
  for (const texto of frase.replace(/([,;.:!?¡¿]+)(?=\s|$)/g, " $1 ").split(/\s+/)) {
    const llana = sinTildes(texto).replace(/[^a-z0-9]/g, "");
    if (llana) palabras.push({ texto, llana, raiz: raizDe(llana), corte: false });
    else if (texto && palabras.length > 0) palabras[palabras.length - 1].corte = true;
  }
  return palabras;
}

type Ficha = { producto: Producto; raices: string[]; nombres: boolean[]; sonidos: string[] };

export function prepararOido(catalogo: Producto[], veces: Map<string, number>) {
  const vistos = new Set<string>();
  const fichas: Ficha[] = [];
  for (const producto of catalogo) {
    const palabras = trocear(producto.nombre);
    const clave = palabras.map((p) => p.llana).join(" ");
    if (!clave || vistos.has(clave)) continue;
    vistos.add(clave);
    const utiles = palabras.flatMap((p, i) => (MUDAS.has(p.llana) ? [] : [{ raiz: p.raiz, sonido: sonido(p.llana), nombre: i === 0 || /^del?$/.test(palabras[i - 1].llana) }]));
    if (utiles.length > 0) fichas.push({ producto, raices: utiles.map((u) => u.raiz), nombres: utiles.map((u) => u.nombre), sonidos: utiles.map((u) => u.sonido) });
  }

  /** El producto que empieza en la palabra `i`, el que más palabras seguidas aproveche. */
  function directo(ps: Palabra[], i: number): (Hallazgo & { n: number }) | null {
    let mejor = 0;
    let fin = i;
    let completo = false;
    let halladas: { f: Ficha; desde: number }[] = [];
    for (const f of fichas) {
      const desde = f.raices.indexOf(ps[i].raiz);
      if (desde === -1 || !f.nombres[desde]) continue;
      let n = 1;
      let k = desde;
      let ultimo = i;
      for (let j = i + 1; j < ps.length && !ps[ultimo].corte; j++) {
        if (MUDAS.has(ps[j].llana)) {
          if (ps[j].corte) break;
          continue;
        }
        const sigue = f.raices.indexOf(ps[j].raiz, k + 1);
        if (sigue === -1) break;
        k = sigue;
        ultimo = j;
        n++;
      }
      const entero = n === f.raices.length;
      if (n < mejor || (n === mejor && completo && !entero)) continue;
      if (n > mejor || (entero && !completo)) halladas = [];
      mejor = n;
      completo = entero;
      fin = ultimo + 1;
      halladas.push({ f, desde });
    }
    if (mejor === 0) return null;
    halladas.sort(
      (a, b) =>
        Number(a.desde > 0) - Number(b.desde > 0) ||
        (veces.get(b.f.producto.id) ?? 0) - (veces.get(a.f.producto.id) ?? 0) ||
        a.f.raices.length - b.f.raices.length ||
        a.f.producto.nombre.localeCompare(b.f.producto.nombre, "es")
    );
    return { opciones: halladas.map((h) => h.f.producto), fin, n: mejor };
  }

  function buscar(ps: Palabra[], i: number): Hallazgo | null {
    if (MUDAS.has(ps[i].llana)) return null;
    const d = directo(ps, i);
    let mejor: (Hallazgo & { n: number }) | null = d;
    for (const [dicho, es] of APODOS) {
      const partes = lista(sinTildes(dicho)).map(raizDe);
      let j = i;
      let k = 0;
      for (; j < ps.length && k < partes.length; j++) {
        if (ps[j].raiz === partes[k]) k++;
        else if (k === 0 || !MUDAS.has(ps[j].llana)) break;
        if (ps[j].corte && k < partes.length) break;
      }
      if (k < partes.length || partes.length <= (mejor?.n ?? 0)) continue;
      const r = directo(trocear(es), 0);
      if (r && r.n === lista(es).length) mejor = { opciones: r.opciones, fin: j, n: partes.length };
    }
    return mejor;
  }

  function cuantoEn(ps: Palabra[], i: number) {
    return CUANTO.find(({ dicho }) => dicho.every((d, k) => ps[i + k]?.llana === d && (k === dicho.length - 1 || !ps[i + k].corte)));
  }

  /** Lo que más se parece a algo que no está en el catálogo, de más a menos. */
  function adivinar(dicho: string, sospechosos: Set<string>): { producto: Producto; nota: number; firme: boolean }[] {
    const ps = trocear(dicho).filter((p) => !MUDAS.has(p.llana) && !UNEN.has(p.llana) && !ADJETIVOS.has(p.llana) && !ENVASES.has(p.llana));
    const oidos = ps.map((p) => sonido(p.llana));
    if (oidos.length === 0) return [];
    const media = (de: string[], en: string[]) => de.reduce((n, a) => n + a.length * Math.max(...en.map((b) => (de === oidos ? parecido(a, b) : parecido(b, a)))), 0) / de.reduce((n, a) => n + a.length, 0);
    return fichas
      .map((f) => ({
        producto: f.producto,
        // Todas las palabras tienen que tener su pareja: «zumo de manzana» no son manzanas
        firme: sospechosos.has(f.producto.id) || [...oidos.map((a) => Math.max(...f.sonidos.map((b) => parecido(a, b)))), ...f.sonidos.map((b) => Math.max(...oidos.map((a) => parecido(a, b))))].every((n) => n >= 0.6),
        nota: (media(oidos, f.sonidos) + media(f.sonidos, oidos)) / 2 + (sospechosos.has(f.producto.id) ? 0.2 : 0),
      }))
      .filter((x) => x.nota >= 0.58)
      .sort((a, b) => b.nota - a.nota || (veces.get(b.producto.id) ?? 0) - (veces.get(a.producto.id) ?? 0))
      .slice(0, 4);
  }

  function leer(frase: string): { cosas: Cosa[]; raros: { dicho: string; cantidad: number | null; nivel: Nivel | null; minimo: number | null; sitio: number }[] } {
    const ps = trocear(frase);
    const cosas: Cosa[] = [];
    const raros: ReturnType<typeof leer>["raros"] = [];
    let cantidad: number | null = null;
    let nivel: Nivel | null = null;
    let minimo: number | null = null;
    let pegado = false; // El nivel vale también para lo que venga detrás
    let raro: Palabra[] = [];
    let i = 0;

    const soltarRaro = () => {
      while (raro.length > 0 && (MUDAS.has(raro[raro.length - 1].llana) || UNEN.has(raro[raro.length - 1].llana))) raro.pop();
      if (raro.length > 0) {
        raros.push({ dicho: raro.map((p) => p.texto.replace(/[^\p{L}\p{N}]+$/u, "")).join(" "), cantidad, nivel, minimo, sitio: cosas.length });
        cantidad = null;
        minimo = null;
        if (!pegado) nivel = null;
      }
      raro = [];
    };
    const esNumero = (p: Palabra) => NUMEROS[p.llana] ?? (/^\d{1,4}$/.test(p.llana) ? Number(p.llana) : undefined);
    /** Si en `j` empieza un producto, saltando artículos, envases y números. */
    const vieneProducto = (j: number) => {
      while (j < ps.length && (MUDAS.has(ps[j].llana) || ((ENVASES.has(ps[j].llana) || esNumero(ps[j]) !== undefined) && !buscar(ps, j)))) j++;
      return j < ps.length && buscar(ps, j) !== null;
    };

    while (i < ps.length) {
      const p = ps[i];
      const corteAntes = i > 0 && ps[i - 1].corte;
      if (corteAntes) soltarRaro();

      // «leche, mínimo dos»
      if (p.llana === "minimo" || p.llana === "minima") {
        soltarRaro();
        let j = i + 1;
        while (ps[j]?.llana === "de" || ps[j]?.llana === "es") j++;
        const cuantos = ps[j] && esNumero(ps[j]);
        if (cuantos !== undefined) {
          const tope = Math.min(99, Math.max(1, cuantos));
          if (cosas.length > 0) cosas[cosas.length - 1].minimo = tope;
          else minimo = tope;
          cantidad = null;
          i = j + 1;
          continue;
        }
      }

      const cuanto = cuantoEn(ps, i);
      if (cuanto) {
        soltarRaro();
        const sigue = i + cuanto.dicho.length;
        const corta = ps[sigue - 1].corte;
        const delante = cosas.length === 0 || (cuanto.verbo ? sigue < ps.length && ARTICULOS.has(ps[sigue].llana) : !corta && vieneProducto(sigue));
        if (delante) {
          nivel = cuanto.nivel;
          pegado = Boolean(cuanto.varios);
        } else cosas[cosas.length - 1].nivel = cuanto.nivel;
        i = sigue;
        continue;
      }

      const h = buscar(ps, i);
      // «tarta de queso» no es queso: el «de» lo une a lo anterior
      if (raro.length > 0 && i > 0 && MUDAS.has(ps[i - 1].llana) && !ARTICULOS.has(ps[i - 1].llana)) {
        const hasta = h?.fin ?? i + 1;
        raro.push(...ps.slice(i, hasta));
        i = hasta;
        continue;
      }
      if (h) {
        soltarRaro();
        let fin = h.fin;
        const junto = () => fin < ps.length && !ps[fin - 1].corte;
        while (junto() && ADJETIVOS.has(ps[fin].llana) && !buscar(ps, fin)) fin++;
        if (junto() && ps[fin].llana === "de" && fin + 1 < ps.length && !cuantoEn(ps, fin) && !ADJETIVOS.has(ps[fin + 1].llana) && !RELLENO.has(ps[fin + 1].llana) && !ENVASES.has(ps[fin + 1].llana)) {
          // «leche de coco» no es leche ni es coco
          raro = ps.slice(i, fin + 1);
          i = fin + 1;
          continue;
        }
        if (junto() && UNEN.has(ps[fin].llana) && fin + 1 < ps.length && !ps.slice(fin + 1, fin + 3).some((x) => /^minim[oa]$/.test(x.llana))) {
          // «atún en aceite de oliva» es atún
          const resto = buscar(ps, fin + 1);
          fin = resto?.fin ?? fin + 2;
        }
        if (junto() && ps[fin].llana === "de" && ADJETIVOS.has(ps[fin + 1]?.llana)) fin += 2;
        cosas.push({ opciones: h.opciones, cantidad, nivel, minimo });
        cantidad = null;
        minimo = null;
        if (!pegado) nivel = null;
        i = fin;
        continue;
      }

      const numero = esNumero(p);
      if (numero !== undefined) {
        soltarRaro();
        if (!p.corte && i + 1 < ps.length) cantidad = PESOS.has(ps[i + 1].llana) ? null : Math.min(99, Math.max(1, numero));
        else if (cosas.length > 0) cosas[cosas.length - 1].cantidad = Math.min(99, Math.max(1, numero));
      } else if (RELLENO.has(p.llana)) soltarRaro();
      else if (raro.length > 0 || !(MUDAS.has(p.llana) || UNEN.has(p.llana) || ENVASES.has(p.llana) || PESOS.has(p.llana))) raro.push(p);
      i++;
    }
    soltarRaro();
    return { cosas, raros };
  }

  return function entender(versiones: string | string[]): Entendido {
    const leidas = [versiones].flat().map(leer);
    const nota = (l: (typeof leidas)[number]) =>
      l.cosas.reduce((n, c) => n + (c.opciones.length === 1 ? 2 : 1.7), 0) - l.raros.reduce((n, r) => n + trocear(r.dicho).filter((p) => !MUDAS.has(p.llana)).length, 0);
    const mejor = leidas.reduce((a, b) => (nota(b) > nota(a) ? b : a));
    const ya = new Set(mejor.cosas.flatMap((c) => c.opciones.map((o) => o.id)));
    const sospechosos = new Set(leidas.flatMap((l) => l.cosas.flatMap((c) => c.opciones.map((o) => o.id))).filter((id) => !ya.has(id)));

    const cosas = [...mejor.cosas];
    const raros: Raro[] = [];
    let colados = 0;
    for (const { dicho, sitio, ...resto } of mejor.raros) {
      const [primero, segundo, ...mas] = adivinar(dicho, sospechosos);
      if (primero && primero.firme && primero.nota >= 0.82 && primero.nota - (segundo?.nota ?? 0) >= 0.1) cosas.splice(sitio + colados++, 0, { opciones: [primero.producto], oido: dicho, ...resto });
      else raros.push({ dicho, parecidos: [primero, segundo, ...mas].filter(Boolean).slice(0, 3).map((x) => x.producto) });
    }
    return { cosas, raros };
  };
}
