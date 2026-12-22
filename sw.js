/* Cucharillas · Funcionamiento sin conexión
   Siempre intenta la red primero (así el contenido nuevo aparece enseguida)
   y, si no hay conexión, usa la última copia guardada. */

const VERSION = "cucharillas-v27";
const BASICOS = [
  "./", "index.html", "lectio.html", "retiro.html", "notas.html", "agenda.html", "comunidad.html", "recursos.html", "articulo.html", "devocionario.html", "rosario.html", "escapadas.html", "galeria.html", "frases.html", "ruleta.html", "entrar.html", "data/rosario.json", "js/oraciones.js", "data/devocionario.json",
  "css/estilos.css", "js/config.js", "js/app.js", "js/entradas.js", "js/videos.js", "js/ruleta-comun.js", "js/ruleta-magia.js", "js/ruleta.js", "css/ruleta.css", "fonts/berkshire-swash.woff2", "fonts/alegreya-500.woff2", "fonts/alegreya-700.woff2", "img/logo.png", "img/icono-192.png", "manifest.json"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(BASICOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.endsWith("admin.html") || url.pathname.endsWith("admin.js")) return;
  // Fotos de la galería: las gestiona el navegador directamente (su propia caché),
  // sin pasar por aquí, para no llenar el almacenamiento del móvil
  if (url.pathname.includes("/img/galeria/")) return;

  e.respondWith(
    // "no-cache": pregunta siempre al servidor si hay versión nueva (si no la hay,
    // responde enseguida sin volver a descargar). Así los cambios se ven al momento.
    fetch(url.href, { cache: "no-cache", credentials: "same-origin" }).then(r => {
      if (r.ok) {
        const copia = r.clone();
        // Guardamos sin parámetros (?t=, ?id=) para no llenar la caché
        caches.open(VERSION).then(c => c.put(url.origin + url.pathname, copia));
      }
      return r;
    }).catch(() => caches.match(url.origin + url.pathname).then(r => r || caches.match("index.html")))
  );
});
