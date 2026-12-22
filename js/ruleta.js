/* =========================================================
   CUCHARILLAS · Ruleta mágica: la rueda y la escena
   Fases: cargando → lista → girando → elegido → lista … → fin
   ========================================================= */
(function () {
  "use strict";
  const { servidor, token, semilla, repuesto, Sonido, Chispas, calma } = Ruleta;
  const { escapar } = App;
  const $ = (id) => document.getElementById(id);
  const VUELTA = Math.PI * 2;
  const espera = (ms) => new Promise(ok => setTimeout(ok, ms));

  let fase = "cargando", datos = null, personas = [], elegidos = new Set(), rot = 0, luces = 0, marcada = -1;
  const fotos = new Map();
  const probar = App.parametro("probar");   // desde la gestión: enseña a una persona sin gastar su casilla

  // ---------- Partida ----------
  // Responsables: la partida oficial vive en el servidor; aquí solo se guarda lo que no llegó a enviarse.
  // Resto del grupo: cada móvil lleva la suya, que se borra cuando un responsable empieza de nuevo.
  const CLAVE = "cucharillas_ruleta";
  const leerLocal = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; } };
  const guardarLocal = (v) => { try { localStorage.setItem(CLAVE, JSON.stringify(Object.assign({ ronda: datos.ronda, oficial: datos.oficial }, v))); } catch (e) {} };
  function idsLocales() {
    const l = leerLocal();
    return l.ronda === datos.ronda && !!l.oficial === !!datos.oficial && Array.isArray(l.ids) ? l.ids : [];
  }
  async function enviarPendientes() {
    if (!datos.oficial) return;
    for (const id of idsLocales()) {
      try { await servidor("adminDescubrir", { id, ronda: datos.ronda }); }
      catch (e) { return; }
      guardarLocal({ ids: idsLocales().filter(x => x !== id) });
    }
  }
  function descubrir(p) {
    elegidos.add(p.id);
    guardarLocal({ ids: [...new Set([...idsLocales(), p.id])] });
    enviarPendientes();
  }

  async function cargar() {
    const sesion = App.Sesion.obtener();
    const d = await servidor("ver", { token: sesion ? sesion.token : undefined });
    if (d.cerrada) { mensaje("La ruleta está cerrada", "Se abre cuando os juntáis. ¡Vuelve entonces y prueba tu suerte!", `<a href="escapadas.html">Volver a Escapadas</a>`); return; }
    datos = d;
    // El orden de las casillas cambia en cada ronda: así nadie sabe qué número es quién
    personas = d.participantes.map(p => Object.assign({ orden: semilla(d.ronda + p.id) }, p)).sort((a, b) => a.orden - b.orden || (a.id < b.id ? -1 : 1));
    const valen = new Set(personas.map(p => p.id));
    elegidos = new Set([...d.elegidos, ...idsLocales()].filter(id => valen.has(id)));
    if (d.titulo) { $("titulo").textContent = d.titulo; document.title = d.titulo + " · Cucharillas"; }
    $("reinicio").hidden = false; $("gestion").hidden = !d.oficial;
    if (!personas.length) return mensaje("Todavía no hay nadie", "Cuando haya perfiles en «Todos por todos» aparecerán aquí.", `<a href="comunidad.html">Ir a Todos por todos</a>`);
    $("mensaje").hidden = true;
    personas.filter(p => elegidos.has(p.id)).forEach(foto);
    reposo(); enviarPendientes();
  }
  function mensaje(titulo, texto, accion) {
    $("mensaje").innerHTML = `<h2>${escapar(titulo)}</h2><p>${escapar(texto)}</p>${accion}`;
    $("mensaje").hidden = false;
  }
  async function empezar() {
    try { await cargar(); }
    catch (e) {
      if (e.codigo === "sesion") return App.Sesion.pedir();
      mensaje("No se ha podido abrir la ruleta", e.message, `<button type="button" id="otra-vez">Probar otra vez</button>`);
      $("otra-vez").onclick = empezar; return;
    }
    if (probar && datos && datos.oficial) {
      const p = personas.find(x => x.id === probar) || null;
      if (!p) return;
      mensaje("Prueba de " + p.nombre, "No gasta su casilla.", `<button type="button" id="ver-prueba">Empezar la prueba</button>`);
      $("ver-prueba").onclick = async () => { Sonido.despertar(); $("mensaje").hidden = true; await cargarFoto(p); presentar(p, true); };
    }
  }

  function foto(p) {
    if (!p.foto || fotos.has(p.id)) return fotos.get(p.id);
    const img = new Image();
    img.onload = () => { img.lista = true; dibujarRueda(); };
    img.src = App.urlPrivada(p.foto);
    fotos.set(p.id, img);
    return img;
  }
  const cargarFoto = (p) => {
    const img = foto(p);
    return !img || img.lista ? Promise.resolve() : Promise.race([espera(5000), new Promise(ok => { img.addEventListener("load", ok); img.addEventListener("error", ok); })]);
  };

  // ---------- Dibujo de la rueda ----------
  // La rueda se dibuja una vez en un lienzo aparte y al girar solo se rota esa imagen
  const lienzo = $("lienzo"), cx = lienzo.getContext("2d"), fija = document.createElement("canvas");
  const TONOS = [["#1f5f9e", "#0f3a69"], ["#b5333b", "#741a28"], ["#1c7f74", "#0c4c4a"], ["#d9912b", "#965612"], ["#54408f", "#2f2259"]];
  let lado = 0, escala = 1;
  const seg = () => VUELTA / personas.length;
  const clavosPorCasilla = () => Math.max(1, Math.round(26 / personas.length));

  function tono(i) {
    const n = personas.length, k = i % 5;
    // Que la última casilla no repita color con la primera
    return TONOS[i === n - 1 && k === 0 && n > 1 ? 2 : k];
  }
  function dibujarRueda() {
    if (!lado || !personas.length) return;
    fija.width = fija.height = lado * escala;
    const g = fija.getContext("2d"), c = lado / 2, R = c * .885, S = seg(), dentro = c * .3;
    g.scale(escala, escala); g.translate(c, c);
    const aro = g.createLinearGradient(-c, -c, c, c);
    [[0, "#ffe9a8"], [.25, "#c98a26"], [.5, "#fff2c4"], [.75, "#a8691a"], [1, "#f3bd48"]].forEach(([p, col]) => aro.addColorStop(p, col));
    g.fillStyle = "#0a1c36"; g.beginPath(); g.arc(0, 0, c * .985, 0, VUELTA); g.fill();
    g.lineWidth = c * .018; g.strokeStyle = aro; g.beginPath(); g.arc(0, 0, c * .976, 0, VUELTA); g.stroke();

    personas.forEach((p, i) => {
      const hecha = elegidos.has(p.id), a0 = i * S - Math.PI / 2, [claro, oscuro] = tono(i);
      const f = g.createRadialGradient(0, 0, dentro, 0, 0, R);
      if (hecha) { f.addColorStop(0, "#f7dfa0"); f.addColorStop(1, "#fff8e6"); } else { f.addColorStop(0, oscuro); f.addColorStop(1, claro); }
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a0, a0 + S); g.closePath(); g.fillStyle = f; g.fill();
      g.save(); g.rotate(a0 + S / 2); g.textBaseline = "middle";
      const ancho = 2 * R * .84 * Math.tan(Math.min(S, 2) / 2);   // sitio que hay a lo ancho de la casilla
      if (hecha) {
        const r = Math.min(ancho * .43, R * .13), x = R * .955 - r, img = fotos.get(p.id);
        g.save(); g.beginPath(); g.arc(x, 0, r, 0, VUELTA); g.fillStyle = p.color || "#e8f4fd"; g.fill(); g.clip();
        // La foto se endereza para que se vea de pie cuando la casilla está arriba
        g.translate(x, 0); g.rotate(Math.PI / 2);
        if (img && img.lista) { const l = Math.min(img.naturalWidth, img.naturalHeight); g.drawImage(img, (img.naturalWidth - l) / 2, (img.naturalHeight - l) / 2, l, l, -r, -r, r * 2, r * 2); }
        else { g.font = `${r * 1.2}px sans-serif`; g.textAlign = "center"; g.fillText(p.emoji || "🙂", 0, r * .08); }
        g.restore();
        g.lineWidth = Math.max(1, r * .1); g.strokeStyle = "#c98a26"; g.beginPath(); g.arc(x, 0, r, 0, VUELTA); g.stroke();
        const hueco = x - r * 1.25 - dentro * 1.12; let t = Math.min(ancho * .5, lado * .034);
        g.font = `700 ${t}px Alegreya, serif`; const w = g.measureText(p.nombre).width;
        if (w > hueco) { t = Math.max(6, t * hueco / w); g.font = `700 ${t}px Alegreya, serif`; }
        g.textAlign = "right"; g.fillStyle = "#3b2104"; g.fillText(p.nombre, x - r * 1.25, 0);
      } else {
        const t = Math.min(ancho * .62, lado * .06);
        g.translate(R * .86, 0); g.rotate(Math.PI / 2); g.textAlign = "center";
        g.font = `${t}px "Berkshire Swash", serif`; g.fillStyle = "#ffe9a8"; g.fillText(String(i + 1), 0, 0);
        g.restore(); g.save(); g.rotate(a0 + S / 2);
        estrella(g, R * .6, 0, Math.min(ancho * .16, lado * .014), "#ffe9a866");
      }
      g.restore();
      g.save(); g.rotate(a0); g.strokeStyle = "#ffe9a8aa"; g.lineWidth = Math.max(1, lado * .0022); g.beginPath(); g.moveTo(dentro, 0); g.lineTo(R, 0); g.stroke(); g.restore();
    });
    g.strokeStyle = aro; g.lineWidth = c * .022; g.beginPath(); g.arc(0, 0, R, 0, VUELTA); g.stroke();
    // Clavos en los bordes de las casillas: los que hacen sonar la cucharilla
    const total = personas.length * clavosPorCasilla(), r = Math.min(c * .013, R * VUELTA / total * .22);
    for (let i = 0; i < total; i++) {
      const a = i / total * VUELTA - Math.PI / 2, x = Math.cos(a) * R, y = Math.sin(a) * R, b = g.createRadialGradient(x - r * .3, y - r * .3, 0, x, y, r);
      b.addColorStop(0, "#fff"); b.addColorStop(.5, "#ffd97a"); b.addColorStop(1, "#8a5210");
      g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, VUELTA); g.fill();
    }
    pintarRueda();
  }
  function estrella(g, x, y, r, color) {
    g.fillStyle = color; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .36 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    g.fill();
  }
  function pintarRueda() {
    if (!lado || !personas.length) return;
    const c = lado / 2, S = seg();
    cx.setTransform(escala, 0, 0, escala, 0, 0); cx.clearRect(0, 0, lado, lado);
    cx.save(); cx.translate(c, c); cx.rotate(rot); cx.drawImage(fija, -c, -c, lado, lado);
    if (marcada >= 0) {
      // Todo se oscurece menos la casilla elegida
      const a0 = marcada * S - Math.PI / 2;
      cx.fillStyle = "#040c1acc"; cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, c * .885, a0 + S, a0 + VUELTA); cx.closePath(); if (personas.length > 1) cx.fill();
      cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, c * .88, a0, a0 + S); cx.closePath();
      cx.lineWidth = c * .016; cx.strokeStyle = "#fff8e6"; cx.shadowColor = "#ffd97a"; cx.shadowBlur = 30 * escala; cx.stroke();
    }
    cx.restore();
    // Bombillas del aro: fijas, la luz corre por ellas
    const N = 36;
    for (let k = 0; k < N; k++) {
      const a = k / N * VUELTA, x = c + Math.cos(a) * c * .933, y = c + Math.sin(a) * c * .933;
      const on = fase === "girando" ? (k + Math.floor(luces)) % 4 === 0 || (k + Math.floor(luces)) % 4 === 1 : (k + Math.floor(luces / 6)) % 2 === 0;
      if (on) { cx.globalAlpha = .55; const b = cx.createRadialGradient(x, y, 0, x, y, c * .05); b.addColorStop(0, "#ffe9a8"); b.addColorStop(1, "#ffd97a00"); cx.fillStyle = b; cx.fillRect(x - c * .05, y - c * .05, c * .1, c * .1); cx.globalAlpha = 1; }
      cx.fillStyle = on ? "#fffbe8" : "#8a5a1c"; cx.beginPath(); cx.arc(x, y, c * .0135, 0, VUELTA); cx.fill();
    }
  }
  function medir() {
    const r = $("rueda").clientWidth; if (!r) return;
    lado = r; escala = Math.min(2, devicePixelRatio || 1);
    lienzo.width = lienzo.height = lado * escala; dibujarRueda();
  }
  new ResizeObserver(medir).observe($("rueda"));
  document.fonts.ready.then(dibujarRueda);
  Promise.all([document.fonts.load('20px "Berkshire Swash"'), document.fonts.load("700 20px Alegreya")]).then(dibujarRueda, () => {});
  // En reposo las bombillas parpadean despacio
  setInterval(() => { if (fase !== "girando" && !document.hidden && $("elegido").hidden) { luces += 6; pintarRueda(); } }, 700);

  // ---------- La cucharilla: la empujan los clavos y vuelve como un muelle ----------
  const aguja = $("aguja");
  let ang = 0, vel = 0, clavoPrevio = 0;
  function moverAguja(dt, giro) {
    const paso = VUELTA / (personas.length * clavosPorCasilla());
    const n = Math.floor(rot / paso);
    if (n !== clavoPrevio) { clavoPrevio = n; vel = -Math.min(620, 210 + giro * 42) * Math.sign(giro || 1); Sonido.tic(Math.min(.8, .15 + 1.2 / (1 + giro))); }
    vel += (-1100 * ang - 24 * vel) * dt; ang = Math.max(-24, Math.min(24, ang + vel * dt));
    aguja.style.transform = `translateX(-50%) rotate(${ang.toFixed(2)}deg)`;
  }

  // ---------- Girar ----------
  function azar(n) {
    const tope = Math.floor(4294967296 / n) * n, v = new Uint32Array(1);
    do crypto.getRandomValues(v); while (v[0] >= tope);
    return v[0] % n;
  }
  const quedan = () => personas.filter(p => !elegidos.has(p.id));

  async function girar() {
    if (fase !== "lista") return;
    const bombo = quedan(); if (!bombo.length) return;
    fase = "girando"; Sonido.despertar(); mantenerDespierta();
    const p = bombo[azar(bombo.length)], i = personas.indexOf(p), S = seg();
    const lista = cargarFoto(p);
    $("girar").disabled = true; $("girar-texto").textContent = "¡Suerte!"; $("cuenta").textContent = "";
    document.body.classList.remove("lista"); document.body.classList.add("girando");
    Sonido.lanzar();

    const meta = -(i + .5) * S + (Math.random() - .5) * S * .66, ini = rot;
    const fin = ini + VUELTA * (calma ? 1 : 7) + ((((meta - ini) % VUELTA) + VUELTA) % VUELTA);
    const atras = calma ? 0 : .16, tAtras = calma ? 0 : .45, dura = calma ? 1.5 : 8;
    await new Promise(ok => {
      const t0 = performance.now(); let previo = t0;
      const paso = (ahora) => {
        const t = Math.max(0, (ahora - t0) / 1000), dt = Math.max(.001, Math.min(.05, (ahora - previo) / 1000)); previo = ahora;
        const antes = rot;
        if (t < tAtras) rot = ini - atras * Math.sin(t / tAtras * Math.PI / 2);     // coge impulso hacia atrás
        else { const k = Math.min(1, (t - tAtras) / dura); rot = ini - atras + (fin - ini + atras) * (1 - Math.pow(1 - k, 3.6)); }
        const giro = Math.abs(rot - antes) / dt;
        luces += .1 + Math.min(.7, giro * .06);
        // Subpasos: el muelle de la cucharilla no se descontrola si el móvil va lento
        moverAguja(Math.min(dt, .017), giro);
        const caja = lienzo.getBoundingClientRect();
        Chispas.remolino({ x: caja.left + lado / 2, y: caja.top + lado / 2, radio: lado * .47, fuerza: Math.min(1, giro / 9) });
        pintarRueda();
        if (t < tAtras + dura) requestAnimationFrame(paso); else ok();
      };
      requestAnimationFrame(paso);
    });
    Chispas.remolino(null); rot = fin % VUELTA; clavoPrevio = Math.floor(rot / (VUELTA / (personas.length * clavosPorCasilla())));
    ang = 0; vel = 0; aguja.style.transform = "translateX(-50%)";

    // Se apagan las luces y suena el redoble
    fase = "elegido"; marcada = i; pintarRueda();
    document.body.classList.remove("girando"); document.body.classList.add("suspense");
    const redoble = calma ? .6 : 1.9;
    Sonido.redoble(redoble);
    await Promise.all([espera(redoble * 1000), lista]);
    descubrir(p);
    presentar(p, false);
  }

  // ---------- La persona y su poesía ----------
  const RITMO = { lento: 640, normal: 430, rapido: 270 };
  let turno = 0, pausado = false, tocar = null, ultima = null;

  function presentar(p, prueba) {
    fase = "elegido"; ultima = { p, prueba };
    document.body.classList.remove("suspense"); marcada = -1;
    const caja = $("elegido"), img = fotos.get(p.id);
    $("foto").innerHTML = ""; $("foto").style.background = /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "";
    if (img && img.lista) { const copia = img.cloneNode(); copia.alt = ""; $("foto").appendChild(copia); } else $("foto").textContent = p.emoji || "🙂";
    let k = 0;
    $("nombre").setAttribute("aria-label", p.nombre);
    $("nombre").innerHTML = p.nombre.split(/\s+/).map(pal => `<b aria-hidden="true">${[...pal].map(l => `<span style="--i:${k++}">${escapar(l)}</span>`).join("")}</b>`).join(" ");
    $("nombre").style.fontSize = "";
    escribirPoema(p.rima || repuesto(p));
    caja.className = "elegido"; caja.hidden = false;
    ajustar();
    // Vuelve a empezar la animación de entrada, que se consumió al medir
    caja.querySelectorAll(".marco, #nombre span").forEach(el => { el.style.animation = "none"; el.offsetWidth; el.style.animation = ""; });
    $("fogonazo").classList.remove("ya"); $("fogonazo").offsetWidth; $("fogonazo").classList.add("ya");
    Sonido.revelar();
    const m = $("marco").getBoundingClientRect();
    Chispas.estallido(innerWidth / 2, m.top + m.height / 2, 380); Chispas.lluvia(120);
    const mio = ++turno;
    // Primero, un momento para el nombre y la foto; después entra la poesía
    setTimeout(() => { if (mio === turno) { caja.classList.add("con-poema"); $("seguir").focus({ preventScroll: true }); recitar(1700); } }, 3000 + Math.min(1500, k * 70));
  }

  function escribirPoema(texto) {
    let nueva = false, html = "";
    for (const linea of String(texto).replace(/\r/g, "").trim().split("\n")) {
      if (!linea.trim()) { nueva = true; continue; }
      html += `<p${nueva ? ' class="estrofa"' : ""}>${linea.trim().split(/\s+/).map(x => `<span>${escapar(x)}</span>`).join(" ")}</p>`;
      nueva = false;
    }
    $("poema").innerHTML = html;
  }

  // Busca la letra más grande con la que la poesía entra entera, sin partir versos si se puede
  function ajustar() {
    const caja = $("elegido"), hoja = $("hoja"), poema = $("poema"), con = caja.classList.contains("con-poema");
    caja.classList.add("midiendo", "con-poema");
    const cabe = (t, entero) => {
      poema.style.setProperty("--letra", t + "px");
      if (poema.offsetHeight > hoja.clientHeight) return false;
      return !entero || [...poema.children].every(v => v.offsetHeight < t * 1.36 * 1.6);
    };
    let t = 72;
    while (t > 26 && !cabe(t, true)) t -= 2;
    if (t <= 26) { t = 40; while (t > 13 && !cabe(t, false)) t--; }
    // Y el nombre, que no se salga de su lado
    const nombre = $("nombre"), columna = nombre.parentElement.clientWidth;
    nombre.style.fontSize = "";
    let n = parseFloat(getComputedStyle(nombre).fontSize);
    while (n > 20 && [...nombre.children].some(b => b.offsetWidth > columna)) { n -= 2; nombre.style.fontSize = n + "px"; }
    if (!con) caja.classList.remove("con-poema");
    caja.offsetWidth; caja.classList.remove("midiendo");
  }

  async function recitar(retraso) {
    const mio = ++turno, manual = datos.ritmo === "manual", base = RITMO[datos.ritmo] || RITMO.normal;
    const caja = $("elegido"), vivo = () => mio === turno;
    caja.classList.remove("recitado"); pausado = false; pintarPausa();
    const versos = [...$("poema").children];
    versos.forEach(v => [...v.children].forEach(s => s.classList.remove("dicha")));
    Sonido.cajaMusica(true);
    const descanso = async (ms) => { let q = ms; while (vivo() && (q > 0 || pausado)) { await espera(40); if (!pausado) q -= 40; } };
    await descanso(retraso);
    for (let i = 0; i < versos.length && vivo(); i++) {
      if (manual && i) { $("pausa").textContent = "Siguiente verso"; await new Promise(ok => { tocar = ok; }); tocar = null; if (!vivo()) return; }
      if (i && versos[i].classList.contains("estrofa")) await descanso(manual ? 0 : base * 1.6);
      if (!vivo()) return;
      Sonido.verso(i);
      for (const s of versos[i].children) {
        if (!vivo()) return;
        s.classList.add("dicha"); Chispas.destello(s, 4);
        // Las palabras largas duran más, y en las comas y los puntos se respira
        const t = s.textContent;
        await descanso((manual ? 230 : base) * (.55 + Math.min(1, t.length * .09)) + (/[.!?…:]["»)]*$/.test(t) ? base : /[,;]["»)]*$/.test(t) ? base * .5 : 0));
      }
      await descanso(manual ? 0 : base * 1.1);
    }
    if (!vivo()) return;
    Sonido.cajaMusica(false); Sonido.final(); Chispas.lluvia(200);
    const r = $("poema").getBoundingClientRect(); Chispas.estallido(r.left + r.width / 2, r.top + r.height / 2, 120, .6);
    caja.classList.add("recitado"); pintarPausa();
  }
  function pintarPausa() {
    const b = $("pausa"); b.hidden = $("elegido").classList.contains("recitado");
    b.textContent = datos.ritmo === "manual" ? "Siguiente verso" : pausado ? "Seguir recitando" : "Pausa";
  }
  function pausar() {
    if ($("pausa").hidden || !$("elegido").classList.contains("con-poema")) return;
    if (datos.ritmo === "manual") { if (tocar) tocar(); return; }
    pausado = !pausado; Sonido.cajaMusica(!pausado); pintarPausa();
  }
  async function volver() {
    const caja = $("elegido");
    if (caja.hidden || caja.classList.contains("saliendo")) return;
    turno++; if (tocar) tocar();
    Sonido.cajaMusica(false);
    if (ultima && ultima.prueba) { location.href = "gestion-ruleta.html"; return; }
    dibujarRueda(); caja.classList.add("saliendo");
    await espera(calma ? 0 : 520);
    caja.hidden = true;
    // La casilla recién descubierta brilla al volver
    const m = $("rueda").getBoundingClientRect();
    Chispas.estallido(m.left + m.width / 2, m.top + m.height * .12, 70, .35);
    reposo(); if (!$("girar").disabled) $("girar").focus({ preventScroll: true });
  }

  function reposo() {
    const n = quedan().length;
    fase = n ? "lista" : "fin"; marcada = -1;
    document.body.classList.toggle("lista", !!n);
    $("girar").disabled = !n;
    $("girar-texto").textContent = n ? "Gira" : "Fin";
    $("cuenta").textContent = !n ? "¡Ya habéis salido todos!" : n === 1 ? "Queda una casilla" : `Quedan ${n} casillas`;
    dibujarRueda();
    if (!n && elegidos.size && ultima) { Chispas.estallido(innerWidth / 2, innerHeight / 2, 350); Chispas.lluvia(400); Sonido.final(); }
  }

  // ---------- Mandos ----------
  // La pantalla no se apaga mientras se juega
  let bloqueo = null;
  async function mantenerDespierta() { try { if (navigator.wakeLock && !bloqueo) { bloqueo = await navigator.wakeLock.request("screen"); bloqueo.addEventListener("release", () => { bloqueo = null; }); } } catch (e) {} }

  $("rueda").addEventListener("click", girar);
  $("pausa").onclick = pausar;
  $("hoja").onclick = pausar;
  $("repetir").onclick = () => { if (tocar) tocar(); recitar(500); };
  $("seguir").onclick = volver;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") return volver();
    if (e.code !== "Space" || e.repeat) return;
    if (!$("mensaje").hidden) return;
    if (/^(A|BUTTON)$/.test(e.target.tagName) && e.target.id !== "girar" && !(e.target.id === "seguir" && !$("elegido").classList.contains("recitado"))) return;
    e.preventDefault();
    if ($("elegido").hidden) girar(); else if ($("elegido").classList.contains("recitado")) volver(); else pausar();
  });
  // El espacio también dispara "click" al soltarse sobre un botón: ya se ha atendido arriba
  document.addEventListener("keyup", (e) => { if (e.code === "Space" && (e.target.id === "girar" || e.target.id === "seguir")) e.preventDefault(); });

  const pintarSonido = () => { $("sonido").textContent = "Sonido: " + (Sonido.encendido ? "sí" : "no"); $("sonido").setAttribute("aria-pressed", Sonido.encendido); };
  $("sonido").onclick = () => { Sonido.cambiar(); pintarSonido(); }; pintarSonido();
  if (!document.documentElement.requestFullscreen) $("pantalla").hidden = true;
  $("pantalla").onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); };
  document.addEventListener("fullscreenchange", () => { $("pantalla").textContent = document.fullscreenElement ? "Salir de pantalla completa" : "Pantalla completa"; });

  let seguro = 0;
  $("reinicio").onclick = async (e) => {
    const b = e.currentTarget, normal = () => { clearTimeout(seguro); seguro = 0; b.classList.remove("seguro"); b.textContent = "Empezar de nuevo"; };
    if (!seguro) { b.classList.add("seguro"); b.textContent = "¿Tapar todas las casillas? Pulsa otra vez"; seguro = setTimeout(normal, 4500); return; }
    normal();
    if (fase !== "lista" && fase !== "fin") return;
    ultima = null;
    if (!datos.oficial) { guardarLocal({ ids: [] }); elegidos.clear(); return reposo(); }
    try { await servidor("adminReiniciar"); await cargar(); } catch (err) { App.aviso(err.message); }
  };
  // Al volver a esta pestaña (por ejemplo, desde la gestión) se recogen los cambios
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    if (fase === "elegido" || fase === "girando") return mantenerDespierta();
    if (fase === "lista" || fase === "fin") cargar().catch(() => {});
  });
  addEventListener("online", () => { if (datos) enviarPendientes(); });
  addEventListener("resize", () => { if (!$("elegido").hidden) ajustar(); });

  empezar();
})();
