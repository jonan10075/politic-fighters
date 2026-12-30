// Entrada: teclado (2 jugadores), mando, controles táctiles y rival controlado por la CPU.
// Un analógico y cuatro botones: △ (s1) y □ (s2) especiales · ○ puño · ✕ patada. No hay combinaciones ni más botones.
const Input = (() => {
  const keys = new Set();
  const DIRS = ['left', 'right', 'up', 'down'], BTNS = ['punch', 'kick', 's1', 's2'];
  const ALL = DIRS.concat(BTNS);
  const blank = () => Object.fromEntries(ALL.map(k => [k, false]));

  const MAP1 = {
    left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
    punch: ['KeyJ', 'KeyF'], kick: ['KeyK', 'KeyG'], s1: ['KeyU', 'KeyL', 'KeyH'], s2: ['KeyI', 'KeyO'],
  };
  const MAP1_SOLO = { // en modo 1 jugador también valen flechas + Z X C V
    left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
    punch: ['KeyZ'], kick: ['KeyX'], s1: ['KeyC'], s2: ['KeyV'],
  };
  const MAP2 = {
    left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
    punch: ['Numpad1', 'Comma'], kick: ['Numpad2', 'Period'], 
    s1: ['Numpad4', 'Numpad3', 'Slash', 'Minus'], s2: ['Numpad5', 'Numpad6', 'Semicolon', 'Quote'],
  };

  window.addEventListener('keydown', e => {
    // Enter y Espacio los gestiona el juego: que el navegador no «pulse» además el botón que tenga el foco
    // (si no, un botón de un menú ya oculto se volvía a pulsar y el juego elegía solo el personaje)
    const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    if (!typing && (e.code.startsWith('Arrow') || e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter')) e.preventDefault();
    if (!typing) keys.add(e.code);
    SFX.unlock();
  });
  window.addEventListener('keyup', e => {
    keys.delete(e.code);
    const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    if (!typing && e.code === 'Space') e.preventDefault(); // Espacio pulsa el botón al soltarse
  });
  window.addEventListener('blur', () => { keys.clear(); releaseTouch(); });

  // ---------- Táctil: analógico a la izquierda y rombo de PlayStation a la derecha ----------
  // Transparente, solo las líneas. El analógico nace donde se apoya el pulgar. A la derecha vale con tocar cerca del
  // botón, y se puede deslizar el dedo de uno a otro. Una pulsación muy corta no se pierde (latch).
  const SYM = {
    s2: '<rect x="5" y="5" width="14" height="14" rx="1"/>', kick: '<path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/>',
    s1: '<path d="M12 4.5 20 18.5H4z"/>', punch: '<circle cx="12" cy="12" r="7.5"/>',
  };
  const sym = k => `<svg viewBox="0 0 24 24" class="sy ${k}" aria-hidden="true">${SYM[k]}</svg>`;
  const touch = blank(), latch = {}, held = new Map(); // pointerId → botón
  const coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches) || /[?&]tactil\b/.test(location.search);
  let touchOn = coarse, G = null, padId = null, base = null, box = { W: 0, H: 0, rot: false };
  const el = {};
  function showTouch(on) { touchOn = on; document.body.classList.toggle('touch', on); }
  // Coordenadas dentro del juego (con el móvil en vertical, el juego se dibuja girado 90°)
  const local = e => (box.rot ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY });

  function layout(b) { // coloca el mando según el tamaño de la pantalla y las zonas seguras (muesca, barra de inicio)
    if (b) box = b;
    if (!el.zone) return;
    const { W, H, rot } = box, cs = getComputedStyle(document.getElementById('safe')), px = v => parseFloat(cs[v]) || 0;
    const sL = rot ? px('paddingTop') : px('paddingLeft'), sR = rot ? px('paddingBottom') : px('paddingRight'), sB = rot ? px('paddingLeft') : px('paddingBottom');
    const u = Math.max(54, Math.min(94, Math.min(H * 0.19, W * 0.105))), d = u * 1.04, m = 8;
    const cx = W - sR - m - u * 1.54, cy = H - Math.min(sB, 14) - m - u * 1.54;
    G = { u, R: u * 0.95, x0: sL + m + u * 1.15, y0: H - Math.min(sB, 14) - m - u * 1.15, btn: {
      s2: [cx - d, cy, u, u], kick: [cx, cy + d, u, u], s1: [cx, cy - d, u, u], punch: [cx + d, cy, u, u],
    } };
    for (const k in G.btn) {
      const [x, y, w, h] = G.btn[k];
      Object.assign(el[k].style, { left: x - w / 2 + 'px', top: y - h / 2 + 'px', width: w + 'px', height: h + 'px' });
    }
    el.touch.style.setProperty('--u', u + 'px');
    placeStick(G.x0, G.y0, 0, 0);
  }
  function placeStick(x, y, dx, dy) {
    const R = G.R;
    Object.assign(el.joy.style, { left: x - R + 'px', top: y - R + 'px', width: 2 * R + 'px', height: 2 * R + 'px' });
    el.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  function moveStick(p) {
    const R = G.R; let dx = p.x - base.x, dy = p.y - base.y;
    const len = Math.hypot(dx, dy);
    if (len > R * 1.35) { // si el pulgar se va lejos, la base lo sigue: cambiar de sentido es inmediato
      base.x += dx * (1 - R * 1.35 / len); base.y += dy * (1 - R * 1.35 / len); dx = p.x - base.x; dy = p.y - base.y;
    }
    const k = Math.min(1, R / (Math.hypot(dx, dy) || 1)), ax = Math.abs(dx), ay = Math.abs(dy);
    placeStick(base.x, base.y, dx * k, dy * k);
    // saltar y agacharse piden un gesto claro hacia arriba o abajo: andar no dispara saltos sin querer
    touch.up = dy < -R * 0.48 && ay > ax * 0.6; touch.down = dy > R * 0.48 && ay > ax * 0.8;
    const side = ax > R * 0.24 && ax > ay * 0.42;
    touch.left = side && dx < 0; touch.right = side && dx > 0;
  }
  function nearest(p, extra) {
    let best = null, bd = 1e9;
    for (const k in G.btn) {
      if (el[k].hidden) continue;
      const [x, y, w, h] = G.btn[k], d = Math.hypot((p.x - x) / (w / 2 + extra), (p.y - y) / (h / 2 + extra));
      if (d < bd) { bd = d; best = k; }
    }
    return bd <= 1 ? best : null;
  }
  function setBtn(id, k) {
    const old = held.get(id);
    if (old === k) return;
    if (k) held.set(id, k); else held.delete(id);
    if (old && ![...held.values()].includes(old)) { touch[old] = false; el[old].classList.remove('on'); }
    if (k) { touch[k] = true; latch[k] = true; el[k].classList.add('on'); if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) { /* sin vibración */ } }
  }
  function releaseTouch() {
    for (const id of [...held.keys()]) setBtn(id, null);
    for (const k in touch) touch[k] = false;
    for (const k in latch) delete latch[k];
    padId = null;
    if (G) { placeStick(G.x0, G.y0, 0, 0); el.joy.classList.remove('on'); }
  }
  // Rótulos: puño, patada y, en los especiales, el nombre del ataque que va a salir
  let spName = sp => sp.es;
  function label(k, txt) {
    const s = el[k].querySelector('span');
    if (s.textContent === txt) return;
    s.textContent = txt; s.style.fontSize = `calc(var(--u) * ${Math.min(0.155, 1.22 / Math.max(6, txt.length)).toFixed(3)})`;
  }
  function labels(def, name) {
    if (!el.zone) return;
    spName = name; label('punch', T('tPunch')); label('kick', T('tKick'));
    for (const s in SLOT) label(s, name(def.specials[SLOT[s][0]]));
    layout();
  }
  // Cuál toca ahora en cada botón y, si están todos recargándose, el relleno hasta que vuelva el primero
  function cooldowns(f, game) {
    if (!el.zone || !touchOn) return;
    for (const s in SLOT) {
      const L = SLOT[s].filter(k => f.def.specials[k]), next = f.nextSpecial(s, game);
      const left = k => Math.max(0, (f.cool[k] || 0) - game.frame), k = next || L.reduce((a, b) => (left(b) < left(a) ? b : a));
      label(s, spName(f.def.specials[k]));
      const cd = f.def.specials[k].cooldown, pct = next ? 100 : f.silenced > 0 ? 0 : cd ? Math.round(100 - left(k) / cd * 100) : 60, key = next ? 'ok' : pct;
      if (el[s].dataset.c === String(key)) continue;
      el[s].dataset.c = key; el[s].classList.toggle('wait', !next); el[s].style.setProperty('--c', pct + '%');
    }
  }
  function setupTouch(onPause) {
    for (const id of ['touch', 'joy', 'knob']) el[id] = document.getElementById(id);
    el.zone = document.getElementById('tzone');
    for (const k of BTNS) {
      const b = document.createElement('div');
      b.className = 'tb ' + k; b.innerHTML = sym(k) + '<span></span>';
      el.touch.appendChild(b); el[k] = b;
    }
    showTouch(coarse);
    window.addEventListener('touchstart', () => { if (!touchOn) { showTouch(true); layout(); } }, { passive: true });
    window.addEventListener('keydown', e => { if (!coarse && !(e.target && e.target.tagName === 'INPUT')) showTouch(false); });
    const z = el.zone;
    z.addEventListener('pointerdown', e => {
      e.preventDefault(); SFX.unlock();
      try { z.setPointerCapture(e.pointerId); } catch (err) { /* puntero sintético */ }
      const p = local(e);
      const k = p.x > box.W * 0.5 ? nearest(p, G.u * 0.35) : null;
      if (k) setBtn(e.pointerId, k);
      else if (padId === null && p.x < box.W * 0.5) {
        padId = e.pointerId; base = { x: Math.max(G.R * 0.8, p.x), y: Math.min(box.H - G.R * 0.7, p.y) };
        el.joy.classList.add('on'); moveStick(p);
      } else held.set(e.pointerId, null);
    });
    z.addEventListener('pointermove', e => {
      if (e.pointerId === padId) moveStick(local(e));
      else if (held.has(e.pointerId)) { const k = nearest(local(e), 0); if (k) setBtn(e.pointerId, k); }
    });
    const up = e => {
      if (e.pointerId === padId) {
        padId = null; for (const k of DIRS) touch[k] = false;
        placeStick(G.x0, G.y0, 0, 0); el.joy.classList.remove('on');
      } else { setBtn(e.pointerId, null); held.delete(e.pointerId); }
    };
    z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
    z.addEventListener('contextmenu', e => e.preventDefault());
    document.getElementById('pz').addEventListener('click', onPause);
    document.getElementById('fs').addEventListener('click', () => fullscreen(!document.fullscreenElement && !document.webkitFullscreenElement));
    if (!canFull()) document.getElementById('fs').hidden = true; // iPhone: Safari no lo permite
  }
  const canFull = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  function fullscreen(on) {
    const d = document.documentElement;
    try {
      if (!on) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      const r = (d.requestFullscreen || d.webkitRequestFullscreen).call(d);
      if (r && r.then) r.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {});
    } catch (e) { /* no disponible */ }
  }
  // En el móvil, el primer toque del menú pone la pantalla completa (donde el navegador deja)
  function autoFull() { if (coarse && canFull() && !document.fullscreenElement && !document.webkitFullscreenElement) fullscreen(true); }

  // ---------- Mando ----------
  // Mandos conectados, en orden: el primero es el jugador 1 y el segundo el jugador 2,
  // aunque el navegador los haya registrado en otra posición.
  function connectedPads() {
    let gps = [];
    try { gps = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { /* bloqueado por el navegador */ }
    const list = [];
    for (const g of gps || []) if (g && g.connected !== false) list.push(g);
    return list;
  }
  function pad(i) {
    const g = connectedPads()[i];
    if (!g) return null;
    const b = n => !!(g.buttons[n] && (g.buttons[n].pressed || g.buttons[n].value > 0.5));
    const ax = g.axes[0] || 0, ay = g.axes[1] || 0;
    let hl = false, hr = false, hu = false, hd = false;
    if (g.mapping !== 'standard') {
      // Mandos genéricos: cruceta en los ejes 6/7 o en un "hat" en el eje 9
      if (g.axes.length > 7) { hl = g.axes[6] < -0.5; hr = g.axes[6] > 0.5; hu = g.axes[7] < -0.5; hd = g.axes[7] > 0.5; }
      const h = g.axes[9];
      if (h !== undefined && h >= -1.05 && h <= 1.05) {
        const d = Math.round((h + 1) / (2 / 7)); // 0 arriba, 2 derecha, 4 abajo, 6 izquierda
        hu = hu || d === 7 || d === 0 || d === 1; hr = hr || (d >= 1 && d <= 3);
        hd = hd || (d >= 3 && d <= 5); hl = hl || (d >= 5 && d <= 7);
      }
    }
    return {
      left: b(14) || hl || ax < -0.45, right: b(15) || hr || ax > 0.45,
      up: b(12) || hu || ay < -0.6, down: b(13) || hd || ay > 0.6,
      punch: b(1), kick: b(0), s1: b(3), s2: b(2), start: b(9), select: b(8),
      back: b(1), // B en Xbox, círculo en PlayStation: «volver» en los menús
      // para los menús: la cruceta sola y el stick en bruto (allí se le exige más recorrido)
      dl: b(14) || hl, dr: b(15) || hr, du: b(12) || hu, dd: b(13) || hd, ax, ay,
    };
  }
  function padNames() { return connectedPads().map(g => g.id); }
  // Cómo se llama cada botón en lo que está usando el jugador (para enseñar los controles)
  function hint(k, n = 0) {
    if (n === 0 && touchOn && !padNames().length) return sym(k);
    const id = padNames()[n];
    if (id) return /xbox|xinput|045e/i.test(id) ? `<b class="sy">${{ punch: 'B', kick: 'A', s1: 'Y', s2: 'X' }[k]}</b>` : sym(k);
    return `<b class="sy">${(n ? { punch: '1', kick: '2', s1: '4', s2: '5' } : { punch: 'J', kick: 'K', s1: 'U', s2: 'I' })[k]}</b>`;
  }

  const any = (map, k) => map[k].some(c => keys.has(c));
  function read(map, extra) {
    const o = {};
    for (const k of ALL) o[k] = any(map, k) || !!(extra && any(extra, k));
    return o;
  }
  const merge = (a, b) => { if (b) for (const k in a) a[k] = a[k] || !!b[k]; return a; };

  // Estado de cada jugador humano en este frame
  function player(n, solo) {
    if (n === 0) {
      const o = read(MAP1, solo ? MAP1_SOLO : null);
      merge(o, touch); merge(o, latch);
      for (const k in latch) delete latch[k];
      return merge(o, pad(0));
    }
    return merge(read(MAP2), pad(1));
  }

  // Navegación de menús (pulsaciones sueltas)
  let prevMenu = {};
  // Stick en los menús con histéresis: hay que empujarlo bastante para que cuente y soltarlo casi del todo
  // para que vuelva a contar (un stick algo flojo ya no mueve el cursor solo ni salta dos casillas)
  const stick = { left: false, right: false, up: false, down: false };
  function stickDir(k, v) { if (!stick[k] && v > 0.7) stick[k] = true; else if (stick[k] && v < 0.3) stick[k] = false; return stick[k]; }
  function menu() {
    // En los menús vale cualquier mando
    const pads = [pad(0), pad(1)].filter(Boolean);
    const g = { s2: false, kick: false, start: false, select: false, back: false };
    for (const q of pads) merge(g, q);
    let ax = 0, ay = 0;
    for (const q of pads) { if (Math.abs(q.ax) > Math.abs(ax)) ax = q.ax; if (Math.abs(q.ay) > Math.abs(ay)) ay = q.ay; }
    const sl = stickDir('left', -ax), sr = stickDir('right', ax), su = stickDir('up', -ay), sd = stickDir('down', ay);
    const cur = {
      left: pads.some(q => q.dl) || sl || keys.has('KeyA') || keys.has('ArrowLeft'),
      right: pads.some(q => q.dr) || sr || keys.has('KeyD') || keys.has('ArrowRight'),
      up: pads.some(q => q.du) || su || keys.has('KeyW') || keys.has('ArrowUp'),
      down: pads.some(q => q.dd) || sd || keys.has('KeyS') || keys.has('ArrowDown'),
      ok: keys.has('Enter') || keys.has('Space') || keys.has('KeyJ') || keys.has('NumpadEnter') || g.kick || g.s2 || g.start,
      pause: keys.has('Escape') || keys.has('KeyP') || g.start,
      back: keys.has('Escape') || keys.has('Backspace') || g.back,
      music: keys.has('KeyM') || g.select, circle: g.back,
    };
    const out = {};
    for (const k in cur) out[k] = cur[k] && !prevMenu[k];
    prevMenu = cur;
    return out;
  }

  return { setupTouch, showTouch, layout, labels, cooldowns, releaseTouch, autoFull, player, menu, keys, padNames, hint, blank, coarse, get touchOn() { return touchOn; } };
})();

// ---------- Rival controlado por la CPU ----------
// Distancias de la CPU a la escala del juego (640x360, personajes de unos 200 px)
const CPU_S = 1.8;
// Dificultad de la CPU (Opciones). «hard» es como jugaba siempre; «medium» (la de serie) y «easy» bloquean menos,
// esquivan menos proyectiles, encadenan menos combos, piensan más despacio y a veces se quedan parados.
const CPU_DIFF = {
  // medidas CPU contra CPU (60 combates): media gana el 13 % a la difícil; fácil, casi nunca a la media
  easy:   { block: 0.5,  proj: 0.5,  combo: 0.3,  slow: 1.55, hesitate: 0.22, jk: 0.5 },
  medium: { block: 0.8,  proj: 0.78, combo: 0.55, slow: 1.2,  hesitate: 0.08, jk: 0.8 },
  hard:   { block: 1,    proj: 1,    combo: 1,    slow: 1,    hesitate: 0,    jk: 1 },
};
class CPU {
  constructor(level = 0.6, diff = 'hard') {
    this.d = CPU_DIFF[diff] || CPU_DIFF.hard;
    this.level = level; this.hold = 0; this.intent = 'wait';
    this.blockT = 0; this.blockLow = false; this.press = null; this.projSeen = null; this.projAct = 0;
    this.reactWait = 0;
  }
  think(me, opp, game) {
    const o = { left: false, right: false, up: false, down: false, punch: false, kick: false, s1: false, s2: false, sp: null };
    if (!me.canAct() && me.state !== 'attack') { this.press = null; }
    const dx = opp.x - me.x, dist = Math.abs(dx);
    const toward = dx > 0 ? 'right' : 'left', away = dx > 0 ? 'left' : 'right';

    // Mantener bloqueo decidido
    if (this.blockT > 0) { this.blockT--; o[away] = true; o.down = this.blockLow; return o; }

    // Reaccionar a un ataque rival
    if (opp.state === 'attack' && opp.move && opp.moveF === 2 && dist < 110 * CPU_S && me.canAct()) {
      if (Math.random() < (0.35 + this.level * 0.35) * this.d.block) {
        this.blockT = opp.move.startup + opp.move.active + 6;
        this.blockLow = opp.move.level === 'low';
        o[away] = true; o.down = this.blockLow; return o;
      }
    }

    // Proyectiles que vienen hacia mí
    const proj = game.projectiles.find(p => p.owner !== me && Math.sign(p.vx) === Math.sign(me.x - p.x));
    if (proj && Math.abs(proj.x - me.x) < 120 * CPU_S) {
      if (this.projSeen !== proj) { this.projSeen = proj; this.projAct = Math.random(); }
      if (this.projAct < 0.4 * this.d.proj) { o.up = true; o[toward] = true; }
      else if (this.projAct < 0.8 * this.d.proj && Math.abs(proj.x - me.x) < 70 * CPU_S) { o[away] = true; }
      return o;
    }

    // Si su puño ha conectado, a veces encadena la patada (combo)
    if (me.state === 'attack' && me.hitDone && me.moveKey === 'punch') {
      if (this.comboTry === undefined) this.comboTry = Math.random() < 0.55 * this.d.combo;
      if (this.comboTry) { o.kick = !this.comboPressed; this.comboPressed = true; return o; }
    } else { this.comboTry = undefined; this.comboPressed = false; }

    // Saltando hacia el rival: patada al caer
    if (me.state !== 'jump') this.jkTry = undefined;
    else if (this.jkTry === undefined) this.jkTry = Math.random() < this.d.jk; // una vez por salto
    if (me.state === 'jump' && this.jkTry && me.vy < 1 && dist < 70 * CPU_S) { o.kick = true; return o; }

    if (--this.hold <= 0) this.pick(me, opp, dist, game);
    const it = this.intent;
    if (it === 'approach') o[toward] = true;
    else if (it === 'retreat') o[away] = true;
    else if (it === 'crouch') o.down = true;
    else if (it === 'jumpIn') { if (this.hold > 20) { o.up = true; o[toward] = true; } }
    else if (it === 'block') { o[away] = true; }
    else if (this.press) {
      if (this.press.startsWith('sp_')) { // especial: su botón
        o.sp = this.hold > 8 ? this.press.slice(3) : null;
      }
      else if (this.press === 'lowPunch') { o.down = true; o.punch = this.hold > 8; }
      else if (this.press === 'lowKick') { o.down = true; o.kick = this.hold > 8; }
      else o[this.press] = this.hold > 8;
    }
    return o;
  }
  pick(me, opp, dist, game) {
    // en fácil y media, a veces se queda pensando
    if (Math.random() < this.d.hesitate) { this.press = null; this.intent = 'wait'; this.hold = 14 + (Math.random() * 22 | 0); return; }
    const r = Math.random(), S = me.def.specials || {};
    // especiales disponibles ahora mismo, agrupados por para qué sirven
    const ok = Object.keys(S).filter(k => me.canSpecial(game, k));
    const of = t => ok.filter(k => (S[k].ai || 'any') === t);
    const one = list => (list.length ? 'sp_' + list[Math.random() * list.length | 0] : null);
    const zone = one(of('zone')), rush = one(of('rush')), close = one(of('close')), any = one(of('any')), anti = one(of('anti'));
    let it = 'wait', hold = 12 + (Math.random() * 14 | 0);
    this.press = null;
    const go = p => { if (p) { it = 'attack'; this.press = p; return true; } return false; };
    if (anti && opp.state === 'jump' && dist < 110 * CPU_S && Math.random() < 0.5) go(anti);
    else if (dist < 48 * CPU_S) {
      if (r < 0.24) go('punch');
      else if (r < 0.40) go('kick');
      else if (r < 0.56) go('lowKick');
      else if (r < 0.64 && go(close || anti)) { /* especial de cerca */ }
      else if (r < 0.70 && go(any)) { /* ayudante o efecto */ }
      else if (r < 0.82) it = 'retreat';
      else if (r < 0.90) it = 'block';
      else it = 'wait';
    } else if (dist < 125 * CPU_S) {
      if (r < 0.40) it = 'approach';
      else if (r < 0.50) { it = 'jumpIn'; hold = 40; }
      else if (r < 0.58 && go(rush || close)) { /* carga */ }
      else if (r < 0.64 && go(zone)) { /* proyectil */ }
      else if (r < 0.70 && go(any)) { /* ayudante o efecto */ }
      else if (r < 0.76) go('kick');
      else if (r < 0.84) it = 'retreat';
      else it = 'wait';
    } else {
      if (r < 0.40 && go(zone)) { /* proyectil de lejos */ }
      else if (r < 0.52 && go(any)) { /* ayudante o efecto */ }
      else if (r < 0.62 && go(rush)) { /* carga desde lejos */ }
      else if (r < 0.88) it = 'approach';
      else { it = 'jumpIn'; hold = 40; }
    }
    if (this.press) hold = 10;
    else hold = Math.round(hold * this.d.slow);
    this.intent = it; this.hold = hold;
  }
}
