/* =========================================================
   CUCHARILLAS · Ruleta mágica: lo que comparten la ruleta y su gestión
   ========================================================= */
(function () {
  "use strict";
  const CLAVE_TOKEN = "cucharillas_admin_token";
  const token = () => { try { return localStorage.getItem(CLAVE_TOKEN) || ""; } catch (e) { return ""; } };

  async function servidor(accion, datos = {}) {
    let r;
    try {
      r = await fetch(CONFIG.urlGaleria || CONFIG.urlPerfiles, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.assign({ servicio: "ruleta", accion, ghToken: token() || undefined }, datos)) });
    } catch (e) { throw Object.assign(new Error("Sin conexión. Inténtalo de nuevo"), { codigo: "red" }); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) {
      const vieja = r.status === 400 && /Identificación/.test(j.error || "");
      throw Object.assign(new Error(vieja ? "Falta actualizar el código del servidor en Cloudflare (perfiles-worker.js)" : j.error || "Error " + r.status), { codigo: j.codigo || "" });
    }
    App.Pase.guardar(j.pase);
    return j;
  }

  function semilla(t) {
    let h = 2166136261;
    for (const c of String(t)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    return h >>> 0;
  }

  // Rimas de repuesto, para quien todavía no tiene la suya. {n} es el nombre:
  // nunca va al final de un verso que rime y no dicen si es chico o chica.
  const REPUESTO = [
    "La ruleta dio mil vueltas,\ntilín, tilón, sin parar,\ny al ver la cara de {n}\nya no quiso más girar.",
    "¡Abracadabra, cuchara,\nque se encienda la función!\nHa salido {n}, familia:\n¡que retumbe la ovación!",
    "Dice la luna lunera\nque {n} guarda un gran tesoro:\nuna risa contagiosa\nque vale su peso en oro.",
    "Busqué en el fondo del vaso\ncon mi cuchara encantada\ny salió {n} saludando\ncomo si no fuera nada.",
    "Cuando {n} llega a un sitio\nse despierta hasta el sillón,\nlas tazas bailan la jota\ny el café pide perdón.",
    "Un mago sacó un conejo,\notro mago, un calcetín,\ny el mejor ha sacado a {n}\ncon trompeta y con violín.",
    "Las estrellas esta noche\ndiscuten por alumbrar,\npero {n} les dice: «Calma,\nque ahora me toca brillar».",
    "Con tres granitos de azúcar\ny una pizca de canela\nse prepara a alguien como {n},\nque da más luz que una vela.",
    "Ni por arte ni por magia,\nni por suerte ni al azar:\n{n} sale en la ruleta\nporque le toca brillar.",
    "Cucharilla, cucharón,\n¿quién se esconde en el cajón?\nPues es {n}, que venía\na llevarse el corazón."
  ];
  const repuesto = (persona, k = 0) => REPUESTO[(semilla(persona.id) + k) % REPUESTO.length].replace("{n}", () => persona.nombre);

  window.Ruleta = { servidor, token, CLAVE_TOKEN, semilla, repuesto };
})();
