/*
 * La Lista sin internet. Guarda la app y lo último que se vio, y lo saca cuando no hay cobertura.
 * La cesta no pasa por aquí: la lleva src/lib/cesta-local.ts, que además apunta los cambios.
 */
const APP = "lista9-app";
const DATOS = "lista9-datos"; // Se borra al salir de la cuenta
const PACIENCIA = 4000;
const PASILLOS = ["fruteria", "verdura", "panaderia", "lacteos", "carniceria", "pescaderia", "despensa", "bebidas", "limpieza", "higiene", "congelados"];
const PAGINAS = ["/", "/cesta", "/despensa", "/historial", "/cenas", ...PASILLOS.map((p) => `/pasillo/${p}`)];
const DIBUJOS = ["/rex/si.webp", "/rex/si-ojos.webp", "/rex/duda.webp", "/rex/duda-ojos.webp", "/rex/carro.webp", "/icono-192.png", ...PASILLOS.map((p) => `/pasillos/${p}.webp`)];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("message", (e) => {
  if (e.data?.tipo === "guardar-app") e.waitUntil(guardarApp().catch((error) => console.error("No se ha guardado la app:", error)));
});

async function guardarApp() {
  const caja = await caches.open(APP);
  const portada = await fetch("/", { cache: "no-store" });
  if (!portada.ok) return;
  const texto = await portada.text();
  const antes = await caja.match("/?completa");
  if (antes && (await antes.text()) === texto) return;

  // Versión nueva: todas las páginas y las piezas que usan
  const piezas = new Set(DIBUJOS);
  const paginas = [];
  for (const ruta of PAGINAS) {
    const r = await fetch(ruta, { cache: "no-store" });
    if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
    const html = await r.clone().text();
    for (const [pieza] of html.matchAll(/\/_next\/static\/[^"'\\\s?)<>]+/g)) piezas.add(pieza);
    paginas.push([ruta, r]);
  }
  for (const pieza of [...piezas].filter((p) => p.endsWith(".css"))) {
    const css = await (await traer(caja, pieza)).text();
    for (const [, url] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
      const u = new URL(url, new URL(pieza, location.origin));
      if (u.origin === location.origin && u.pathname.startsWith("/_next/")) piezas.add(u.pathname);
    }
  }
  await Promise.all([...piezas].map((p) => traer(caja, p)));
  for (const [ruta, r] of paginas) await caja.put(ruta, r);
  await caja.put("/?completa", new Response(texto));

  // Fuera las piezas de versiones viejas
  for (const guardada of await caja.keys()) {
    const { pathname } = new URL(guardada.url);
    if (pathname.startsWith("/_next/static/") && !piezas.has(pathname)) await caja.delete(guardada);
  }
}

async function traer(caja, ruta) {
  const ya = ruta.startsWith("/_next/static/") && (await caja.match(ruta));
  if (ya) return ya;
  const r = await fetch(ruta);
  if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
  await caja.put(ruta, r.clone());
  return r;
}

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || request.headers.has("range")) return;
  const url = new URL(request.url);

  if (url.origin === location.origin) {
    if (/^\/(api|auth)\//.test(url.pathname) || url.pathname.endsWith(".apk") || url.pathname.endsWith(".mp4")) return;
    if (request.mode === "navigate") e.respondWith(pagina(request, url));
    else if (request.headers.has("rsc") || url.searchParams.has("_rsc")) e.respondWith(conPaciencia(request));
    else if (url.pathname.startsWith("/_next/static/") || /^\/voz\/[0-9a-f]{8}\.mp3$/.test(url.pathname)) e.respondWith(primeroGuardado(e, url.pathname));
    else if (/^\/(rex|pasillos|voz|icono)/.test(url.pathname)) e.respondWith(guardadoYAlDia(e, url.pathname));
    return;
  }
  // Lo último que se leyó de la base de datos, menos la cesta
  if (url.hostname.endsWith(".supabase.co") && /^\/rest\/v1\/(products|favoritos|despensa|historial_compras|family_members|platos|producto_fotos)$/.test(url.pathname)) {
    // Una foto en grande no cambia nunca: guardada una vez, no se vuelve a pedir
    e.respondWith(url.searchParams.get("select") === "imagen" ? fotoGuardada(e) : datos(e, request));
  }
});

/** La red, pero sin esperar eternamente: con una rayita de cobertura es peor que sin ninguna. */
function conPaciencia(request) {
  return Promise.race([fetch(request), new Promise((_, no) => setTimeout(() => no(new Error("Sin respuesta")), PACIENCIA))]);
}

async function pagina(request, url) {
  try {
    return await conPaciencia(request);
  } catch (error) {
    const caja = await caches.open(APP);
    const guardada = await caja.match(url.pathname);
    if (guardada) return guardada;
    if (url.pathname !== "/cesta" && (await caja.match("/cesta"))) return Response.redirect("/cesta");
    throw error;
  }
}

async function primeroGuardado(e, ruta) {
  const caja = await caches.open(APP);
  const ya = await caja.match(ruta);
  if (ya) return ya;
  const r = await fetch(e.request);
  if (r.status === 200) e.waitUntil(caja.put(ruta, r.clone()));
  return r;
}

async function fotoGuardada(e) {
  const caja = await caches.open(DATOS);
  const ya = await caja.match(e.request.url, { ignoreVary: true });
  if (ya) return ya;
  const r = await fetch(e.request);
  const contenido = r.status === 200 && (await r.clone().text());
  if (contenido && contenido.includes("data:image/")) e.waitUntil(caja.put(e.request.url, r.clone()));
  return r;
}

async function guardadoYAlDia(e, ruta) {
  const caja = await caches.open(APP);
  const ya = await caja.match(ruta);
  const nueva = fetch(e.request).then((r) => {
    if (r.status === 200) e.waitUntil(caja.put(ruta, r.clone()));
    return r;
  });
  if (!ya) return nueva;
  e.waitUntil(nueva.catch(() => {}));
  return ya;
}

async function datos(e, request) {
  const caja = await caches.open(DATOS);
  try {
    const r = await conPaciencia(request);
    if (r.status === 200) e.waitUntil(caja.put(request.url, r.clone()));
    return r;
  } catch (error) {
    const guardado = await caja.match(request.url, { ignoreVary: true });
    if (guardado) return guardado;
    // Un pasillo que no se había abierto: sale del catálogo completo
    const url = new URL(request.url);
    const categoria = url.searchParams.get("categoria")?.replace(/^eq\./, "");
    const catalogo = categoria && url.pathname.endsWith("/products") && (await caja.keys()).find((k) => new URL(k.url).pathname === url.pathname && !k.url.includes("categoria=eq."));
    if (!catalogo) throw error;
    const todos = await (await caja.match(catalogo, { ignoreVary: true })).json();
    return Response.json(todos.filter((p) => p.categoria === categoria));
  }
}

// ---- Avisos ----

importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyBcHKgs-MYcGxniduWAR9T32rueaJGzZ_8",
  authDomain: "lista9-aa89a.firebaseapp.com",
  projectId: "lista9-aa89a",
  storageBucket: "lista9-aa89a.firebasestorage.app",
  messagingSenderId: "922519559675",
  appId: "1:922519559675:web:687d9bf7b906a16850ff5e"
});

// Firebase enseña el aviso y abre la cesta al tocarlo. No hay que mostrarlo
// también aquí, porque saldría duplicado.
firebase.messaging();
