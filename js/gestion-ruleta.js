/* =========================================================
   CUCHARILLAS · Gestión de la ruleta mágica (solo responsables)
   ========================================================= */
(function () {
  "use strict";
  const { servidor, token, CLAVE_TOKEN, repuesto } = Ruleta;
  const { escapar, aviso, ICONOS, avatar } = App;
  const zona = document.getElementById("zona");
  let d = null, filtro = "todos", busca = "";
  const borradores = new Map(), descritas = new Map(), abiertas = new Set(), vueltas = {}, sugeridas = {};   // lo que se está escribiendo no se pierde al repintar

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
  const delPerfil = (p) => [p.sobreMi, p.gustos && "Le gusta: " + p.gustos].filter(Boolean).join("\n");
  const descripcion = (p) => p.descripcion || delPerfil(p);
  const salida = (p) => d.elegidos.includes(p.id);
  const FILTROS = { todos: ["Todos", () => true], faltan: ["Por salir", p => juega(p) && !salida(p)], ya: ["Ya han salido", p => juega(p) && salida(p)], no: ["No participan", p => !juega(p)], sin: ["Sin rima propia", p => !d.rimas[p.id]] };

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
      <p class="pista" id="cuantos"></p>
      <div id="lista"></div>
      <form class="ficha" id="nuevo"><label class="campo" for="nuevo-nombre" style="margin-top:0">Añadir a alguien sin perfil <small>(luego le pones la foto y la rima)</small></label>
        <input id="nuevo-nombre" maxlength="30" placeholder="Nombre" autocomplete="off">
        <button class="boton ancho" style="margin-top:12px">Añadir a la ruleta</button></form>`;
    pintarLista();
    const $ = (id) => document.getElementById(id);
    $("reiniciar").onclick = () => { if (confirm("¿Tapar otra vez todas las casillas? Las rimas no se borran.")) cambiar("adminReiniciar", {}, "Todas las casillas vuelven a estar tapadas"); };
    $("titulo").onchange = (e) => cambiar("adminConfig", { titulo: e.target.value }, "Título guardado");
    $("ritmo").onchange = (e) => cambiar("adminConfig", { ritmo: e.target.value }, "Guardado");
    $("abierta").onchange = (e) => cambiar("adminConfig", { abierta: e.target.checked }, e.target.checked ? "Abierta a todo el grupo" : "Cerrada: solo responsables");
    $("nuevo").onsubmit = async (e) => {
      e.preventDefault();
      const nombre = $("nuevo-nombre").value.trim(); if (!nombre) return;
      const antes = new Set(d.perfiles.map(p => p.id));
      try {
        d = await servidor("adminInvitado", { nombre });
        const p = d.perfiles.find(x => !antes.has(x.id));
        filtro = "todos"; busca = ""; if (p) abiertas.add(p.id);
        pintar(); aviso(nombre + " ya está en la ruleta");
        if (p) document.getElementById("r-" + p.id).closest("details").scrollIntoView({ block: "start" });
      } catch (err) { aviso(err.message); }
    };
    $("busca").oninput = (e) => { busca = e.target.value; pintarLista(); };
    if (foco) { $("busca").focus(); $("busca").setSelectionRange(busca.length, busca.length); }
    zona.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { filtro = b.dataset.f; pintar(); });
  }

  const plano = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const primero = (p) => plano(p.nombre).trim().split(/\s+/)[0];
  function pintarCuantos() {
    const n = d.perfiles.filter(juega).length;
    document.getElementById("cuantos").innerHTML = `Participan <b>${n}</b> de ${d.perfiles.length}. Usa el interruptor de cada fila para meter o sacar a alguien.`;
  }
  // El interruptor responde al momento y los cambios se envían de uno en uno, para poder marcar a varios seguidos
  let cola = Promise.resolve(), enCola = 0;
  function participa(p, si) {
    const poner = (v) => { d.fuera = d.fuera.filter(x => x !== p.id); if (!v) d.fuera.push(p.id); };
    poner(si); pintarCuantos(); enCola++;
    cola = cola.then(async () => {
      let nuevo = null;
      try { nuevo = await servidor("adminParticipa", { id: p.id, participa: si }); }
      catch (e) { poner(!si); aviso(`No se ha guardado el cambio de ${p.nombre}: ${e.message}`); }
      if (--enCola) return;
      if (nuevo) d = nuevo;
      pintar();
    });
  }
  function pintarLista() {
    const lista = d.perfiles.filter(FILTROS[filtro][1]).filter(p => plano(p.nombre).includes(plano(busca))).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    const caja = document.getElementById("lista");
    pintarCuantos();
    caja.innerHTML = lista.length ? "" : `<div class="vacio">${busca ? "Nadie con ese nombre." : "No hay nadie en este apartado."}</div>`;
    for (const p of lista) {
      const rima = d.rimas[p.id] || "", el = document.createElement("details");
      const mismos = p.invitado ? d.perfiles.filter(x => !x.invitado && primero(x) === primero(p)) : [];
      const est = !juega(p) ? "No participa" : salida(p) ? "Ya ha salido" : "Por salir";
      el.className = "pastilla persona" + (juega(p) ? "" : " no-juega"); el.open = abiertas.has(p.id);
      el.innerHTML = `
        <summary>${avatar(p)}<div class="texto"><div class="titulo">${escapar(p.nombre)}</div><div class="detalle">${est} · ${escapar(rima ? rima.split("\n")[0] : "sin rima propia")}</div></div>
          <span class="interruptor"><input type="checkbox" role="switch" data-a="participa" aria-label="${escapar(p.nombre)} participa en la ruleta" ${juega(p) ? "checked" : ""}></span><span class="flecha">${ICONOS.flecha}</span></summary>
        <div class="cuerpo">
          ${p.invitado ? `
            ${mismos.map(x => `<div class="aviso">Hay un perfil de Cucharillas con este nombre: <b>${escapar(x.nombre)}</b>. Si es la misma persona, usa su perfil para que no salga dos veces.<button class="boton ancho" data-unir="${x.id}" style="margin-top:10px">Es la misma persona</button></div>`).join("")}
            <label class="campo" for="n-${p.id}" style="margin-top:0">Nombre</label><input id="n-${p.id}" maxlength="30" value="${escapar(p.nombre)}">
            ` : ""}
          <div class="fila-botones" style="margin-top:12px"><button class="boton secundario" data-a="foto">${ICONOS.foto} ${p.foto ? "Cambiar foto" : "Poner foto"}</button>${p.fotoRuleta ? `<button class="boton suave" data-a="sinfoto">${p.invitado ? "Quitar foto" : "Usar la de su perfil"}</button>` : ""}</div>
          ${p.invitado ? "" : `<p class="pista" style="margin:8px 0 0">La foto que pongas aquí solo sale en la ruleta. La de su perfil no cambia.</p>`}
          <input type="file" accept="image/*" data-a="archivo" hidden>
          <label class="campo" for="d-${p.id}">Descripción <small>(cómo es, qué le gusta, alguna anécdota)</small></label>
          <textarea class="corta" id="d-${p.id}" maxlength="600" placeholder="Por ejemplo: siempre llega con galletas y se sabe todas las canciones">${escapar(descritas.has(p.id) ? descritas.get(p.id) : descripcion(p))}</textarea>
          <p class="pista" style="margin:6px 0 0">De aquí sale la rima que se sugiere.${p.invitado ? "" : " Lo que cambies aquí no toca su perfil."}</p>
          <div class="fila-botones"><button class="boton secundario" data-a="describir">Guardar descripción</button>${p.descripcion && !p.invitado ? `<button class="boton suave" data-a="sindescripcion">Usar la de su perfil</button>` : ""}</div>
          <label class="campo" for="r-${p.id}">Su rima <small>(un verso por línea; una línea en blanco separa estrofas)</small></label>
          <textarea id="r-${p.id}" maxlength="900" placeholder="${escapar(repuesto(p))}">${escapar(borradores.has(p.id) ? borradores.get(p.id) : rima)}</textarea>
          <div class="fila-botones"><button class="boton" data-a="guardar">Guardar rima</button><button class="boton secundario" data-a="sugerir">Sugerir rima</button></div>
          <div class="fila-botones" style="margin-top:4px">
            <button class="boton suave" data-a="casilla" ${juega(p) ? "" : "disabled"}>${salida(p) ? "Tapar su casilla" : "Dar por salida"}</button>
            <button class="boton suave" data-a="probar" ${juega(p) ? "" : "disabled"}>Probar cómo sale</button></div>
          ${p.invitado ? `<button class="boton peligro ancho" data-a="quitar" style="margin-top:10px">Quitar de la ruleta</button>` : ""}
        </div>`;
      const ta = el.querySelector(`[id="r-${p.id}"]`), td = el.querySelector(`[id="d-${p.id}"]`), acc = (a) => el.querySelector(`[data-a="${a}"]`);
      el.ontoggle = () => { el.open ? abiertas.add(p.id) : abiertas.delete(p.id); };
      ta.oninput = () => borradores.set(p.id, ta.value);
      const guardar = async () => {
        const texto = ta.value;
        const ok = await cambiar("adminRimas", { rimas: { [p.id]: texto } }, texto.trim() ? "Rima guardada" : "Rima borrada: saldrá una de repuesto");
        if (ok) { if (borradores.get(p.id) === texto) borradores.delete(p.id); }
        return ok;
      };
      acc("guardar").onclick = guardar;
      td.oninput = () => descritas.set(p.id, td.value);
      // Si queda igual que la de su perfil no se guarda aparte: así sigue los cambios que haga en él
      const describir = async (texto, hecho) => {
        const t = texto.trim(), ok = await cambiar("adminDescripcion", { id: p.id, descripcion: t === delPerfil(p) ? "" : t }, hecho);
        if (ok && descritas.get(p.id) === texto) { descritas.delete(p.id); pintarLista(); }
        return ok;
      };
      acc("describir").onclick = () => describir(td.value, "Descripción guardada");
      if (acc("sindescripcion")) acc("sindescripcion").onclick = () => { descritas.delete(p.id); describir("", "Vuelve la descripción de su perfil"); };
      acc("sugerir").onclick = async () => {
        const poner = (t) => { borradores.set(p.id, t); const caja = document.getElementById("r-" + p.id); if (caja) caja.value = t; };
        if (ta.value.trim() && ta.value !== sugeridas[p.id] && !confirm("¿Cambiar la rima que hay escrita por una nueva? No se guarda hasta que pulses «Guardar rima».")) return;
        if (!td.value.trim()) {
          vueltas[p.id] = (vueltas[p.id] ?? -1) + 1; poner(sugeridas[p.id] = repuesto(p, vueltas[p.id]));
          return aviso("Sin descripción, la rima es general. Escribe algo y saldrá a su medida");
        }
        const b = acc("sugerir"), antes = ta.value; b.disabled = ta.readOnly = true; b.textContent = "Escribiendo…";
        try {
          const { rima: nueva } = await servidor("adminSugerir", { id: p.id, descripcion: td.value, anterior: sugeridas[p.id] === antes ? antes : "" });
          poner(sugeridas[p.id] = nueva);
        } catch (e) { aviso(e.message); }
        b.disabled = ta.readOnly = false; b.textContent = "Sugerir rima";
      };
      acc("foto").onclick = () => acc("archivo").click();
      acc("archivo").onchange = async (e) => {
        const f = e.target.files[0]; if (!f) return;
        const b = acc("foto"); b.disabled = true; b.textContent = "Guardando…";
        let foto;
        try { foto = await App.redimensionar(f, { max: 600, cuadrado: true, calidad: 0.8 }); }
        catch (err) { aviso(err.message); return pintar(); }
        cambiar("adminFoto", { id: p.id, foto: foto.split(",")[1] }, "Foto guardada");
      };
      if (acc("sinfoto")) acc("sinfoto").onclick = () => { if (confirm("¿Quitar la foto que pusiste para la ruleta?")) cambiar("adminFoto", { id: p.id }, "Foto quitada"); };
      if (p.invitado) {
        el.querySelector(`[id="n-${p.id}"]`).onchange = (e) => cambiar("adminInvitado", { id: p.id, nombre: e.target.value }, "Nombre guardado");
        acc("quitar").onclick = () => { if (confirm(`¿Quitar a ${p.nombre} de la ruleta? Se borran también su foto y su rima.`)) { borradores.delete(p.id); descritas.delete(p.id); cambiar("adminQuitarInvitado", { id: p.id }, p.nombre + " ya no está en la ruleta"); } };
        el.querySelectorAll("[data-unir]").forEach(b => b.onclick = async () => { if (await cambiar("adminQuitarInvitado", { id: p.id, perfil: b.dataset.unir }, "Hecho: sale con su perfil y su rima")) { borradores.delete(p.id); descritas.delete(p.id); } });
      }
      acc("participa").onchange = (e) => { el.classList.toggle("no-juega", !e.target.checked); participa(p, e.target.checked); };
      acc("casilla").onclick = () => cambiar("adminCasilla", { id: p.id, descubierta: !salida(p) }, salida(p) ? "Casilla tapada: puede volver a salir" : "Casilla descubierta");
      acc("probar").onclick = async () => { if (ta.value !== rima && !(await guardar())) return; location.href = "ruleta.html?probar=" + p.id; };
      caja.appendChild(el);
    }
  }

  addEventListener("beforeunload", (e) => { if (d && [...borradores].some(([id, t]) => t.trim() !== (d.rimas[id] || "")) || d && [...descritas].some(([id, t]) => { const p = d.perfiles.find(x => x.id === id); return p && t.trim() !== descripcion(p); })) e.preventDefault(); });
  empezar();
})();
