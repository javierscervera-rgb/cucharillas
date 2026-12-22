/* =========================================================
   CUCHARILLAS · Gestión de la ruleta mágica (solo responsables)
   ========================================================= */
(function () {
  "use strict";
  const { servidor, token, CLAVE_TOKEN, repuesto } = Ruleta;
  const { escapar, aviso, ICONOS, avatar } = App;
  const zona = document.getElementById("zona");
  let d = null, filtro = "todos", busca = "";
  const borradores = new Map(), abiertas = new Set(), vueltas = {};   // lo que se está escribiendo no se pierde al repintar

  const cabecera = `<header class="cabecera-pagina"><a class="btn-volver" href="admin.html" aria-label="Volver a Administración">${ICONOS.atras}</a><h1>Ruleta mágica</h1></header>`;

  function pintarEntrada(error) {
    zona.innerHTML = `${cabecera}
      <p class="subtitulo">Gestión, solo para responsables.</p>
      ${error ? `<div class="aviso">${escapar(error)}</div>` : ""}
      <form class="ficha"><label class="campo" for="tok" style="margin-top:0">Clave de acceso</label>
        <input id="tok" type="password" autocomplete="off" placeholder="github_pat_…">
        <p class="pista" style="margin-top:10px">Es la misma clave del panel de administración. Se guarda solo en este dispositivo.</p>
        <button class="boton ancho">Entrar</button></form>`;
    zona.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      const t = document.getElementById("tok").value.trim(); if (!t) return;
      localStorage.setItem(CLAVE_TOKEN, t); empezar();
    };
  }

  async function empezar() {
    if (!token()) return pintarEntrada();
    try { d = await servidor("adminVer"); pintar(); }
    catch (e) {
      if (e.codigo === "admin") { localStorage.removeItem(CLAVE_TOKEN); return pintarEntrada("La clave no es válida o ha caducado."); }
      zona.innerHTML = `${cabecera}<div class="aviso">No se pudo cargar: ${escapar(e.message)}</div><button class="boton ancho" id="otra">Probar otra vez</button>`;
      document.getElementById("otra").onclick = empezar;
    }
  }

  // Manda un cambio, repinta con lo que responde el servidor y avisa
  async function cambiar(accion, datos, hecho) {
    try { d = await servidor(accion, datos); pintar(); if (hecho) aviso(hecho); return true; }
    catch (e) { aviso(e.message); pintar(); return false; }
  }

  const juega = (p) => !d.fuera.includes(p.id);
  const salida = (p) => d.elegidos.includes(p.id);
  const FILTROS = { todos: ["Todos", () => true], faltan: ["Por salir", p => juega(p) && !salida(p)], ya: ["Ya han salido", p => juega(p) && salida(p)], sin: ["Sin rima propia", p => !d.rimas[p.id]] };

  function pintar() {
    const foco = document.activeElement && document.activeElement.id === "busca";
    const dentro = d.perfiles.filter(juega), ya = dentro.filter(salida).length, sin = d.perfiles.filter(p => !d.rimas[p.id]).length;
    zona.innerHTML = `${cabecera}
      <p class="subtitulo">Rimas, participantes y casillas.</p>
      <div class="ficha">
        <div class="marcador"><div class="num">${dentro.length - ya}</div><div style="flex:1"><b>por salir de ${dentro.length}</b><div class="barra"><i style="width:${dentro.length ? ya / dentro.length * 100 : 0}%"></i></div></div></div>
        <div class="fila-botones"><a class="boton" href="ruleta.html">Abrir la ruleta</a><button class="boton suave" id="reiniciar" ${ya ? "" : "disabled"}>Empezar de nuevo</button></div>
      </div>
      <div class="ficha">
        <label class="campo" for="titulo" style="margin-top:0">Título de la ruleta</label>
        <input id="titulo" maxlength="50" value="${escapar(d.titulo)}" placeholder="La ruleta mágica">
        <label class="campo" for="ritmo">Cómo va saliendo la poesía</label>
        <select id="ritmo">${[["lento", "Despacio"], ["normal", "Normal"], ["rapido", "Deprisa"], ["manual", "Verso a verso, al pulsar"]].map(([v, n]) => `<option value="${v}"${v === d.ritmo ? " selected" : ""}>${n}</option>`).join("")}</select>
        <label class="interruptor" style="margin-top:8px"><span>Abierta a todo el grupo<small>Cada uno juega su propia partida en su móvil, sin gastar las casillas de esta. Cerrada, solo la abren los responsables y nadie ve las rimas antes de tiempo.</small></span><input type="checkbox" role="switch" id="abierta" ${d.abierta ? "checked" : ""}></label>
      </div>
      <h2 class="titulo-grupo">Personas y rimas</h2>
      ${sin ? `<p class="pista">${sin === 1 ? "Falta una rima propia" : `Faltan ${sin} rimas propias`}. Mientras tanto sale una de repuesto con su nombre.</p>` : ""}
      <input id="busca" type="search" placeholder="Buscar por nombre" aria-label="Buscar por nombre" value="${escapar(busca)}" style="margin-bottom:12px">
      <div class="pestanas desplazable">${Object.entries(FILTROS).map(([k, [n]]) => `<button data-f="${k}" class="${k === filtro ? "activa" : ""}">${n}</button>`).join("")}</div>
      <div id="lista"></div>`;
    pintarLista();
    const $ = (id) => document.getElementById(id);
    $("reiniciar").onclick = () => { if (confirm("¿Tapar otra vez todas las casillas? Las rimas no se borran.")) cambiar("adminReiniciar", {}, "Todas las casillas vuelven a estar tapadas"); };
    $("titulo").onchange = (e) => cambiar("adminConfig", { titulo: e.target.value }, "Título guardado");
    $("ritmo").onchange = (e) => cambiar("adminConfig", { ritmo: e.target.value }, "Guardado");
    $("abierta").onchange = (e) => cambiar("adminConfig", { abierta: e.target.checked }, e.target.checked ? "Abierta a todo el grupo" : "Cerrada: solo responsables");
    $("busca").oninput = (e) => { busca = e.target.value; pintarLista(); };
    if (foco) { $("busca").focus(); $("busca").setSelectionRange(busca.length, busca.length); }
    zona.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { filtro = b.dataset.f; pintar(); });
  }

  const plano = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  function pintarLista() {
    const lista = d.perfiles.filter(FILTROS[filtro][1]).filter(p => plano(p.nombre).includes(plano(busca))).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    const caja = document.getElementById("lista");
    caja.innerHTML = lista.length ? "" : `<div class="vacio">${busca ? "Nadie con ese nombre." : "No hay nadie en este apartado."}</div>`;
    for (const p of lista) {
      const rima = d.rimas[p.id] || "", el = document.createElement("details");
      const est = !juega(p) ? ["no", "No participa"] : salida(p) ? ["ya", "Ya ha salido"] : ["", "Por salir"];
      el.className = "pastilla persona" + (juega(p) ? "" : " no-juega"); el.open = abiertas.has(p.id);
      el.innerHTML = `
        <summary>${avatar(p)}<div class="texto"><div class="titulo">${escapar(p.nombre)}</div><div class="detalle">${escapar(rima ? rima.split("\n")[0] : "Sin rima propia")}</div></div>
          <span class="estado ${est[0]}">${est[1]}</span><span class="flecha">${ICONOS.flecha}</span></summary>
        <div class="cuerpo">
          ${p.sobreMi || p.gustos ? `<p class="pista">${[p.sobreMi, p.gustos && "Le gusta: " + p.gustos].filter(Boolean).map(escapar).join("<br>")}</p>` : ""}
          <label class="campo" for="r-${p.id}">Su rima <small>(un verso por línea; una línea en blanco separa estrofas)</small></label>
          <textarea id="r-${p.id}" maxlength="900" placeholder="${escapar(repuesto(p))}">${escapar(borradores.has(p.id) ? borradores.get(p.id) : rima)}</textarea>
          <div class="fila-botones"><button class="boton" data-a="guardar">Guardar rima</button><button class="boton secundario" data-a="sugerir">Sugerir otra</button></div>
          <label class="interruptor"><span>Participa en la ruleta</span><input type="checkbox" role="switch" data-a="participa" ${juega(p) ? "checked" : ""}></label>
          <div class="fila-botones" style="margin-top:4px">
            <button class="boton suave" data-a="casilla" ${juega(p) ? "" : "disabled"}>${salida(p) ? "Tapar su casilla" : "Dar por salida"}</button>
            <button class="boton suave" data-a="probar" ${juega(p) ? "" : "disabled"}>Probar cómo sale</button></div>
        </div>`;
      const ta = el.querySelector("textarea"), acc = (a) => el.querySelector(`[data-a="${a}"]`);
      el.ontoggle = () => { el.open ? abiertas.add(p.id) : abiertas.delete(p.id); };
      ta.oninput = () => borradores.set(p.id, ta.value);
      const guardar = async () => {
        const texto = ta.value;
        const ok = await cambiar("adminRimas", { rimas: { [p.id]: texto } }, texto.trim() ? "Rima guardada" : "Rima borrada: saldrá una de repuesto");
        if (ok) { if (borradores.get(p.id) === texto) borradores.delete(p.id); }
        return ok;
      };
      acc("guardar").onclick = guardar;
      acc("sugerir").onclick = () => { vueltas[p.id] = (vueltas[p.id] ?? -1) + 1; ta.value = repuesto(p, vueltas[p.id]); borradores.set(p.id, ta.value); };
      acc("participa").onchange = (e) => cambiar("adminParticipa", { id: p.id, participa: e.target.checked }, e.target.checked ? "Vuelve a la ruleta" : "Ya no sale en la ruleta");
      acc("casilla").onclick = () => cambiar("adminCasilla", { id: p.id, descubierta: !salida(p) }, salida(p) ? "Casilla tapada: puede volver a salir" : "Casilla descubierta");
      acc("probar").onclick = async () => { if (ta.value !== rima && !(await guardar())) return; location.href = "ruleta.html?probar=" + p.id; };
      caja.appendChild(el);
    }
  }

  addEventListener("beforeunload", (e) => { if (d && [...borradores].some(([id, t]) => t.trim() !== (d.rimas[id] || ""))) e.preventDefault(); });
  empezar();
})();
