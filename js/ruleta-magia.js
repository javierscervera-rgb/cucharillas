/* =========================================================
   CUCHARILLAS · Ruleta mágica: sonido (sintetizado, sin archivos) y chispas
   ========================================================= */
(function () {
  "use strict";
  const calma = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Sonido ----------
  let ac = null, salida = null, eco = null, ruido = null, encendido = true, caja = null;
  try { encendido = localStorage.getItem("cucharillas_ruleta_sonido") !== "no"; } catch (e) {}

  // Hay que llamarla desde un toque: los navegadores no dejan sonar nada antes
  function despertar() {
    if (ac) { if (ac.state !== "running") ac.resume().catch(() => {}); return; }
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return;
    ac = new Contexto();
    ac.resume().catch(() => {});
    const limite = ac.createDynamicsCompressor();
    salida = ac.createGain(); salida.gain.value = encendido ? .9 : 0;
    salida.connect(limite).connect(ac.destination);
    ruido = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Eco de sala grande
    const largo = Math.floor(ac.sampleRate * 2.6), sala = ac.createBuffer(2, largo, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const x = sala.getChannelData(c); for (let i = 0; i < largo; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / largo, 3.2); }
    eco = ac.createConvolver(); eco.buffer = sala;
    const nivel = ac.createGain(); nivel.gain.value = .45;
    eco.connect(nivel).connect(salida);
  }
  function envolver(nodo, t, vol, ataque, dura, conEco) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + dura);
    nodo.connect(g); g.connect(salida); if (conEco) g.connect(eco);
    return t + ataque + dura + .05;
  }
  function tono(f, t, vol, dura, tipo = "sine", ataque = .005, conEco = true) {
    const o = ac.createOscillator(); o.type = tipo; o.frequency.value = f;
    o.start(t); o.stop(envolver(o, t, vol, ataque, dura, conEco));
    return o;
  }
  function campana(f, t, vol = .16, dura = 1.8) {
    tono(f, t, vol, dura); tono(f * 2.76, t, vol * .32, dura * .45); tono(f * 5.4, t, vol * .12, dura * .2);
  }
  function soplo(t, dura, vol, f0, f1, q = 1.2, ataque = dura * .5) {
    const n = ac.createBufferSource(); n.buffer = ruido; n.loop = true;
    const b = ac.createBiquadFilter(); b.type = "bandpass"; b.Q.value = q;
    b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dura);
    n.connect(b); n.start(t, Math.random()); n.stop(envolver(b, t, vol, ataque, dura - ataque, true));
  }
  const listo = () => ac && encendido && ac.state === "running";
  const nota = (m) => 440 * Math.pow(2, (m - 69) / 12);

  const Sonido = {
    get encendido() { return encendido; },
    despertar,
    cambiar() {
      encendido = !encendido; despertar();
      if (salida) salida.gain.setTargetAtTime(encendido ? .9 : 0, ac.currentTime, .05);
      try { localStorage.setItem("cucharillas_ruleta_sonido", encendido ? "si" : "no"); } catch (e) {}
      return encendido;
    },
    // Roce de la cucharilla con cada clavo
    tic(fuerza) {
      if (!listo()) return;
      const t = ac.currentTime, v = Math.min(1, .25 + fuerza);
      tono(1850 + Math.random() * 120, t, .10 * v, .06, "triangle", .001, false);
      tono(4700, t, .05 * v, .12, "sine", .001, true);
      tono(330, t, .10 * v, .05, "sine", .001, false);
    },
    lanzar() {
      if (!ac || !encendido) return;
      const t = ac.currentTime + .05;
      soplo(t, 2.2, .35, 250, 3800);
      [62, 66, 69, 74, 78, 81, 86, 90].forEach((m, i) => campana(nota(m), t + .3 + i * .075, .07, 1));
    },
    // Redoble mientras se apagan las luces
    redoble(dura) {
      if (!listo()) return;
      const t0 = ac.currentTime, total = Math.floor(dura / .045);
      for (let i = 0; i < total; i++) {
        const t = t0 + i * .045, n = ac.createBufferSource(); n.buffer = ruido;
        const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 900 + 1800 * i / total;
        n.connect(f); n.start(t, Math.random()); n.stop(envolver(f, t, .05 + .22 * Math.pow(i / total, 2), .003, .07, false));
      }
      const o = tono(nota(38), t0, .16, .3, "sine", dura, true); o.frequency.linearRampToValueAtTime(nota(50), t0 + dura);
    },
    revelar() {
      if (!listo()) return;
      const t = ac.currentTime;
      const golpe = tono(110, t, .6, 1.3, "sine", .004, true); golpe.frequency.exponentialRampToValueAtTime(42, t + .5);
      soplo(t, 2.6, .3, 7000, 3500, .5, .01);
      [50, 57, 62, 66, 69, 74].forEach(m => { tono(nota(m), t, .06, 3.2, "sawtooth", .03, true); tono(nota(m) * 1.004, t, .05, 3, "triangle", .03, true); });
      for (let i = 0; i < 22; i++) campana(nota([74, 78, 81, 86, 88, 90, 93][i % 7] + 12 * (i % 3 === 2)), t + .15 + i * .07 + Math.random() * .03, .05, 1.1);
    },
    // Una campanita al empezar cada verso
    verso(i) { if (listo()) campana(nota([74, 78, 81, 79, 76, 81, 83, 86][i % 8]), ac.currentTime, .1, 2); },
    // Caja de música muy bajita, para recitar encima
    cajaMusica(si) {
      clearInterval(caja); caja = null;
      if (!si || !ac) return;
      const ACORDES = [[62, 69, 74, 78], [59, 66, 71, 74], [55, 62, 67, 71], [57, 64, 69, 73]], ORDEN = [0, 2, 3, 1, 2, 3];
      let paso = 0, cuando = ac.currentTime + .1;
      caja = setInterval(() => {
        if (cuando < ac.currentTime) cuando = ac.currentTime + .05;
        while (cuando < ac.currentTime + .5) {
          const acorde = ACORDES[Math.floor(paso / 6) % 4];
          if (listo()) { campana(nota(acorde[ORDEN[paso % 6]] + 12), cuando, .022, 1.2); if (paso % 6 === 0) tono(nota(acorde[0] - 12), cuando, .035, 2.4, "sine", .2, true); }
          paso++; cuando += .34;
        }
      }, 150);
    },
    final() {
      if (!listo()) return;
      const t = ac.currentTime;
      [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => campana(nota(m), t + i * .09, .12, 2.2));
      // Aplausos: muchas palmadas sueltas
      for (let i = 0; i < 170; i++) {
        const u = t + .4 + Math.random() * 3.2, n = ac.createBufferSource(); n.buffer = ruido;
        const f = ac.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 900 + Math.random() * 1500; f.Q.value = 1.5;
        n.connect(f); n.start(u, Math.random()); n.stop(envolver(f, u, .13 * (1 - (u - t) / 4.2), .002, .035, i % 4 === 0));
      }
    }
  };

  // Un fallo de audio nunca debe parar el juego
  for (const [k, f] of Object.entries(Object.getOwnPropertyDescriptors(Sonido))) {
    if (typeof f.value === "function" && k !== "cambiar") Sonido[k] = (...a) => { try { return f.value(...a); } catch (e) { console.warn("Sonido:", e); } };
  }

  // ---------- Chispas ----------
  const lienzo = document.getElementById("chispas"), cx = lienzo.getContext("2d");
  let W = 0, H = 0, parts = [], estrellas = [], remolino = null, previo = performance.now();
  const COLORES = ["#ffe9a8", "#ffd97a", "#ffffff", "#8cc0f0", "#ff9e7a", "#7be0c0"];
  const brillos = COLORES.map(color => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "#fff"); r.addColorStop(.18, color); r.addColorStop(.45, color + "44"); r.addColorStop(1, color + "00");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c;
  });
  function medir() {
    const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    lienzo.width = W * d; lienzo.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0);
    estrellas = Array.from({ length: Math.min(110, Math.round(W * H / 9000)) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 2 + Math.random() * 5, f: Math.random() * 6.3, v: .5 + Math.random() * 1.6 }));
  }
  const nueva = (x, y, vx, vy, r, vida, g = 0, roce = .985) => { if (parts.length < 1400) parts.push({ x, y, vx, vy, r, vida, edad: 0, g, roce, c: Math.floor(Math.random() * brillos.length) }); };

  const Chispas = {
    estallido(x, y, n = 220, fuerza = 1) {
      if (calma) return;
      const k = Math.max(W, H) * .75 * fuerza;
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = k * (.15 + Math.random() * .85); nueva(x, y, Math.cos(a) * v, Math.sin(a) * v, 5 + Math.random() * 15, 1.2 + Math.random() * 1.8, H * .22, .965); }
    },
    lluvia(n = 160) {
      if (calma) return;
      for (let i = 0; i < n; i++) nueva(Math.random() * W, -20 - Math.random() * H * .6, (Math.random() - .5) * 40, H * (.12 + Math.random() * .16), 5 + Math.random() * 11, 5 + Math.random() * 3, 12, .998);
    },
    // Destello junto a una palabra que acaba de salir
    destello(el, n = 7) {
      if (calma) return;
      const r = el.getBoundingClientRect();
      for (let i = 0; i < n; i++) nueva(r.left + Math.random() * r.width, r.top + r.height * (.3 + Math.random() * .5), (Math.random() - .5) * 50, -15 - Math.random() * 50, 3 + Math.random() * 6, .6 + Math.random() * .8, 20);
    },
    // Polvo de estrellas alrededor de la rueda mientras gira: { x, y, radio, fuerza 0..1 }
    remolino(r) { remolino = r; }
  };
  function pintar(ahora) {
    const dt = Math.min(.05, (ahora - previo) / 1000); previo = ahora;
    cx.clearRect(0, 0, W, H);
    cx.globalCompositeOperation = "lighter";
    for (const e of estrellas) {
      cx.globalAlpha = calma ? .35 : .12 + .4 * Math.pow(.5 + .5 * Math.sin(ahora / 1000 * e.v + e.f), 2);
      cx.drawImage(brillos[e.f > 4 ? 3 : 0], e.x - e.r, e.y - e.r, e.r * 2, e.r * 2);
    }
    if (remolino && !calma) {
      for (let i = 0; i < Math.ceil(9 * remolino.fuerza); i++) {
        const a = Math.random() * 6.283, R = remolino.radio * (.98 + Math.random() * .06), v = remolino.radio * (.5 + 2.4 * remolino.fuerza);
        nueva(remolino.x + Math.cos(a) * R, remolino.y + Math.sin(a) * R, -Math.sin(a) * v + Math.cos(a) * v * .35, Math.cos(a) * v + Math.sin(a) * v * .35, 3 + Math.random() * 9, .5 + Math.random() * .9, 0, .97);
      }
    }
    const f = dt * 60;
    parts = parts.filter(p => (p.edad += dt) < p.vida && p.y < H + 30);
    for (const p of parts) {
      const roce = Math.pow(p.roce, f); p.vx *= roce; p.vy = p.vy * roce + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const q = 1 - p.edad / p.vida, r = p.r * (.4 + .6 * q);
      cx.globalAlpha = Math.min(1, q * 1.6) * (.7 + .3 * Math.sin(p.edad * 22 + p.c));
      cx.drawImage(brillos[p.c], p.x - r, p.y - r, r * 2, r * 2);
    }
    cx.globalAlpha = 1;
    requestAnimationFrame(pintar);
  }
  addEventListener("resize", medir); medir(); requestAnimationFrame(pintar);

  Object.assign(window.Ruleta, { Sonido, Chispas, calma });
})();
