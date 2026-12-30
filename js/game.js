// Bucle principal, rondas, HUD, menús, colisiones y cámara.
const $ = id => document.getElementById(id);
const overlap = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
const pick = v => (Array.isArray(v) ? v[Math.random() * v.length | 0] : v);
// Frases del locutor y la interfaz (en inglés, como el resto de textos del juego)
const SUBS = {
  'K.O.': ['Seen for sentence.', 'Case closed. For now.', 'Pending appeal.', 'Knocked out. Inclusively.'],
  'TIME!': ['Both fighters remain "en funciones".', 'Slower than a corruption trial.', 'Time is a social construct. Still: time.'],
  DRAW: ['Grand coalition formed.', 'Nobody wins. Very Spanish.', 'Both fighters feel equally offended.'],
  FINAL: ['Loser gets a gestora.', 'Winner takes the Falcon.'],
  PERFECT: ['Not a single imputation this round.', 'Zero microaggressions received.'],
};
const TIPS = ['TIP: Chistorra = 500 · Sol = 200 · Lechuga = 100. Official UCO exchange rate.',
  'TIP: Press ← → ← → to change your opinion. Sánchez does it without pressing anything.',
  'LOADING... still faster than a corruption trial.',
  'TIP: Fights are free. Except in EL REVUELTO: 98,611 € per episode. You paid.',
  'TIP: Mash the specials: each tap is a different one. Hold back to block, like any good spokesperson.',
  'Chiquito: the only fighter with zero imputations. Jarl!',
  'TIP: This game uses inclusive violence. Everybody gets hit equally.',
  'TIP: Offended? Press START to open a safe space. It is the pause menu.',
  'TIP: Every K.O. passed a gender-impact report. It cost a subsidy. You paid.',
  'TIP: Do not say "fighters". Say "fighteres".'];
const BLANK = Input.blank();
// Solo entran los personajes cuya hoja de sprites ya está montada (art/<id>/<id>.js)
const ROSTER = Object.keys(FIGHTERS).filter(id => window.SPRITES && SPRITES[id]);
const GRID_COLS = 6;
const STAGES = ['congreso', 'hemiciclo', 'moncloa', 'plato', 'sol', 'cloacas', 'carcel', 'revuelto', 'podcast', 'super', 'hormiguera', 'galapagar', 'oval', 'calle', 'stream', 'zasca'];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Velocidad del juego: de 1 a 1,50; por defecto 1,30 (se guarda con una clave nueva para estrenar el valor por defecto)
const SPEEDS = [1, 1.1, 1.2, 1.3, 1.4, 1.5];
const DIFFS = ['easy', 'medium', 'hard']; // dificultad de la CPU; de serie, media
const OPT_ROWS = 5; // velocidad, dificultad, música, idioma, volver
const speedLabel = v => v.toFixed(2) + 'x';
const spName = sp => (Lang.cur === 'es' ? sp.es : sp.name.toUpperCase());
// Hojas de sprites que necesita un luchador: la suya y las de sus proyectiles y ayudantes
const sheetsOf = id => {
  const out = new Set([id]);
  for (const sp of Object.values(FIGHTERS[id].specials)) {
    if (sp.proj && sp.proj.sheet) out.add(sp.proj.sheet);
    if (sp.proj && sp.proj.explode) out.add(sp.proj.explode.sheet);
    if (sp.assist) out.add(sp.assist.sheet);
  }
  return [...out].filter(s => window.SPRITES && SPRITES[s]);
};

const Game = {
  screen: 'title', mode: 'cpu', menuSel: 0, cursor: 0, selStage: 1, paused: false,
  timers: [], tipI: 0,
  fighters: [], cpu: null, projectiles: [], effects: [], assists: [], bubbles: [], hitstop: 0, shakeT: 0, shakeMag: 0,
  speed: SPEEDS.includes(+localStorage.getItem('pf-speed3')) ? +localStorage.getItem('pf-speed3') : 1.3,
  difficulty: DIFFS.includes(localStorage.getItem('pf-diff')) ? localStorage.getItem('pf-diff') : 'medium',
  camX: (STAGE_W - VW) / 2, phase: 'attract', phaseT: 0, round: 1, timer: 99, timerF: 0, slow: 0, frame: 0,

  init() {
    // Los escenarios, las hojas y la música se cargan solo cuando hacen falta (antes: 140 MB de golpe)
    this.stages = {}; this.stageWait = {}; this.decor = {}; this.thumbs = {};
    Draw.init($('game'), null);
    if (Input.coarse) Draw.maxS = 2; // en móviles, a 2×: se ve igual de nítido y va más fluido
    Input.setupTouch(() => this.togglePause());
    for (const ev of ['resize', 'orientationchange']) addEventListener(ev, () => { this.resize(); setTimeout(() => this.resize(), 300); });
    // Al salir de la página (llamada, WhatsApp, otra pestaña): pausa y silencio
    document.addEventListener('visibilitychange', () => {
      Input.releaseTouch(); SFX.background(document.hidden);
      if (document.hidden && this.screen === 'fight' && this.mode !== 'online' && !this.menuOpen) this.togglePause();
    });
    $('bk').addEventListener('click', () => { SFX.unlock(); this.backReq = true; });
    this.resize();
    {
      this.setFighters('sanchez', 'abascal');
      this.buildMenus();
      Lang.apply(); document.documentElement.lang = Lang.cur;
      $('boot').remove();
      // Combate directo desde la dirección: index.html?p1=iglesias&p2=abascal[&mode=2p][&stage=hemiciclo]
      const q = new URLSearchParams(location.search);
      const p1 = q.get('p1'), p2 = q.get('p2');
      if (ROSTER.includes(p1) && ROSTER.includes(p2) && p1 !== p2) {
        this.mode = q.get('mode') === '2p' ? '2p' : 'cpu';
        this.startMatch(p1, p2, { stage: q.get('stage') });
      }
      // Enlace de invitación: index.html?sala=ABCD entra directamente en la sala
      const sala = q.get('sala');
      if (sala) this.onlineJoin(sala);
      this.last = performance.now(); this.acc = 0;
      requestAnimationFrame(t => this.loop(t));
    }
    // fondo de la portada: cuatro escenarios al azar, uno detrás de otro
    (async () => {
      for (const id of shuffle(STAGES.slice()).slice(0, 4)) {
        if (this.screen === 'fight' || this.screen === 'load') break;
        const im = await this.loadStage(id);
        if (im) this.introImgs.push(im);
      }
    })();
  },
  introImgs: [],

  // ---------- Carga ----------
  loadStage(id) {
    if (this.stages[id]) return Promise.resolve(this.stages[id]);
    return this.stageWait[id] || (this.stageWait[id] = loadImg(`art/stage/${id}_hd`, 'jpg').then(im => {
      delete this.stageWait[id];
      if (im) this.stages[id] = im;
      return im;
    }));
  },
  // capas animadas del escenario (art/stage/decor/decor.js)
  loadDecor(id) {
    if (this.decor[id]) return Promise.resolve();
    const D = (window.STAGE_DECOR || {})[id];
    if (!D) return Promise.resolve();
    return Promise.all((D.layers || []).map(async L => {
      const m = L.img.match(/^(.*)\.(\w+)$/);
      return Object.assign({}, L, { im: await loadImg(m[1], m[2]) });
    })).then(l => { this.decor[id] = l; });
  },
  // Todo lo de una pelea. Con only, suelta lo que no se use en ella (memoria del móvil).
  prepare(ids, stage, only) {
    const sheets = [...new Set(ids.flatMap(sheetsOf))];
    if (only) {
      Sheets.keep(sheets); this.introImgs = [];
      for (const k of Object.keys(this.stages)) if (k !== stage) delete this.stages[k];
      for (const k of Object.keys(this.decor)) if (k !== stage) delete this.decor[k];
    }
    return Promise.all([Sheets.load(sheets), this.loadStage(stage), this.loadDecor(stage)]).then(([a, b]) => a && !!b);
  },
  showStage(id, im) { Draw.stage = im || null; Draw.stageId = im && im === this.stages[id] ? id : null; },

  resize() {
    // Móvil en vertical (o con el giro bloqueado): el juego se dibuja girado; basta con girar el teléfono
    const rot = Input.coarse && innerHeight > innerWidth, W = rot ? innerHeight : innerWidth, H = rot ? innerWidth : innerHeight;
    const app = $('app');
    Object.assign(app.style, { width: W + 'px', height: H + 'px', transform: rot ? `translateX(${innerWidth}px) rotate(90deg)` : '' });
    if (rot && !this.rotTold) { this.rotTold = true; this.toast(T('rotate')); }
    const s = Math.min(W / 1280, H / 720);
    app.style.setProperty('--s', s);
    scrollTo(0, 0);
    Input.layout({ W, H, rot });
    // píxeles reales que ocupa el lienzo en pantalla → resolución interna (1×, 2× o 3× de 640×360)
    const devW = 1280 * s * (window.devicePixelRatio || 1);
    Draw.setScale(Math.max(1, Math.min(3, Math.ceil(devW / VW - 0.15))));
  },

  setFighters(a, b) { this.fighters = [new Fighter(FIGHTERS[a], 0), new Fighter(FIGHTERS[b], 1)]; },

  // ---------- Menús ----------
  buildMenus() {
    [...document.querySelectorAll('#titleMenu button')].forEach((b, i) =>
      b.addEventListener('click', () => { if (this.screen !== 'title') return; SFX.unlock(); Input.autoFull(); this.menuSel = i; this.refreshTitle(); this.chooseMode(); }));
    this.refreshSpeed();
    $('cards').innerHTML = ROSTER.map((id, i) => {
      const c = FIGHTERS[id];
      return `<div class="card" data-i="${i}"><img src="${c.portrait}" alt=""><div class="cn">${c.short}</div></div>`;
    }).join('');
    [...document.querySelectorAll('.card')].forEach(el => el.addEventListener('click', () => {
      if (this.screen !== 'select') return;
      SFX.unlock(); this.cursor = +el.dataset.i; this.refreshSelect(); this.confirmChar();
    }));
    $('btnAgain').addEventListener('click', () => { if (this.screen === 'end') this.toSelect(); });
    $('scrLoad').addEventListener('click', () => { SFX.unlock(); if (this.screen === 'load') this.loadTap(); });
    document.querySelectorAll('#pauseMenu button').forEach((b, i) => b.addEventListener('click', () => { if (!this.menuOpen) return; SFX.unlock(); this.pauseSel = i; this.pauseAction(); }));
    $('stSkip').addEventListener('click', e => { e.stopPropagation(); if (this.screen === 'story') { SFX.unlock(); this.storySkip(); } });
    $('scrStory').addEventListener('click', () => { if (this.screen !== 'story') return; SFX.unlock(); this.storyNext(); });
    document.querySelectorAll('#vsMenu button').forEach((b, i) => b.addEventListener('click', () => { if (this.screen !== 'versus') return; SFX.unlock(); this.vsSel = i; this.versusAction(); }));
    $('onBack').addEventListener('click', () => this.onlineLeave());
    $('onGo').addEventListener('click', () => this.onlineJoin($('onInput').value));
    $('onInput').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') this.onlineJoin($('onInput').value); });
    $('onCopy').addEventListener('click', () => {
      const v = $('onLink').value;
      (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => this.toast(T('copied'))).catch(() => { $('onLink').select(); });
    });
    $('onShare').hidden = !navigator.share;
    $('onShare').addEventListener('click', () => { navigator.share({ title: 'Politic Fighters', text: T('shareText', Net.code), url: $('onLink').value }).catch(() => {}); });
    Net.onStatus = s => this.netStatus(s);
    Net.onMsg = m => this.netMsg(m);
    // Si el navegador deja de dibujar (pestaña en segundo plano, ventana minimizada...), la pelea sigue avanzando
    // al ritmo de los botones del rival, para no dejarle colgado
    Net.onInput = () => {
      if (performance.now() - (this.lastLoop || 0) < 100) return;
      for (let k = 0; k < 8 && this.mode === 'online' && this.screen === 'fight' && this.netStep(); k++);
    };
    document.querySelectorAll('#optMenu button').forEach((b, i) => b.addEventListener('click', () => { if (this.screen !== 'options') return; SFX.unlock(); this.optSel = i; this.optAction(0); }));
  },
  show(id) {
    // Al cambiar de pantalla: unos instantes sin aceptar ni volver (evita dobles pulsaciones)
    // y ningún botón de una pantalla oculta se queda con el foco
    this.menuLock = this.frame + 10;
    const a = document.activeElement;
    if (a && a !== document.body && a.tagName !== 'INPUT') a.blur();
    for (const s of ['scrTitle', 'scrSelect', 'scrStage', 'scrEnd', 'scrStory', 'scrOptions', 'scrVersus', 'scrOnline', 'scrLoad']) $(s).classList.toggle('on', s === id);
    $('hud').classList.toggle('on', id === null || id === 'scrEnd');
    this.closePause();
    document.body.classList.toggle('playing', id === null);
    $('bk').hidden = id === null || id === 'scrTitle' || id === 'scrLoad';
    Input.releaseTouch();
  },
  refreshTitle() { document.querySelectorAll('#titleMenu button').forEach((b, i) => b.classList.toggle('sel', i === this.menuSel)); },
  chooseMode() {
    if (this.menuSel === 3) { SFX.confirm(); this.toOptions(); return; }
    this.mode = ['story', 'cpu', '2p'][this.menuSel]; SFX.confirm();
    if (this.mode === '2p') { this.toVersus(); return; }
    this.toSelect();
  },
  // ---------- 2 jugadores: en este ordenador u online ----------
  noLocal2p() { return Input.touchOn && Input.padNames().length < 1; }, // en un móvil sin mando no caben dos jugadores
  toVersus() { this.screen = 'versus'; this.vsSel = this.noLocal2p() ? 1 : 0; $('vsLocal').hidden = this.noLocal2p(); this.show('scrVersus'); this.refreshVersus(); },
  refreshVersus() { document.querySelectorAll('#vsMenu button').forEach((b, i) => b.classList.toggle('sel', i === this.vsSel)); },
  versusAction() {
    SFX.confirm();
    if (this.vsSel === 0) { this.mode = '2p'; this.toSelect(); }
    else if (this.vsSel === 1) this.onlineHost();
    else if (this.vsSel === 2) this.onlineScreen(T('onJoinAsk'), { join: true });
    else this.toTitle();
  },
  onlineScreen(text, o = {}) {
    this.screen = 'online'; this.show('scrOnline');
    $('onStatus').innerHTML = text;
    $('onCode').textContent = o.code || ''; $('onCode').style.display = o.code ? '' : 'none';
    $('onLinkRow').style.display = o.link ? '' : 'none';
    if (o.link) $('onLink').value = o.link;
    $('onJoinRow').style.display = o.join ? '' : 'none';
    if (o.join) { $('onInput').value = ''; if (!Input.coarse) setTimeout(() => $('onInput').focus(), 50); }
  },
  netStatus(s) {
    if (s === 'creating') this.onlineScreen(T('onCreating'));
    else if (s === 'waiting') this.onlineScreen(T('onWaiting'), { code: Net.code, link: location.origin + location.pathname + '?sala=' + Net.code });
    else if (s === 'joining') this.onlineScreen(T('onJoining', Net.code));
    else if (s === 'connecting') this.onlineScreen(T('onConnecting'), { code: Net.code });
    else if (s === 'waithost') this.onlineScreen(T('onWaitHost'), { code: Net.code });
    else if (s === 'connected') { this.mode = 'online'; this.remotePick = null; this.toast(T('onConnected')); this.toSelect(); }
    else if (s === 'failed' || s === 'closed') {
      const was = this.mode === 'online' || this.screen === 'online';
      if (this.mode === 'online') this.mode = 'cpu';
      if (this.netSpeedBack) { this.speed = this.netSpeedBack; this.netSpeedBack = null; }
      this.paused = false;
      if (was) this.onlineScreen(T(s === 'failed' ? 'onFailed' : 'onClosed'));
    }
  },
  onlineHost() { this.onlineScreen(T('onCreating')); Net.host().catch(e => this.onlineError(e)); },
  onlineJoin(code) { code = String(code || '').toUpperCase().replace(/[^A-Z]/g, ''); if (code.length === 4) Net.join(code).catch(e => this.onlineError(e)); },
  onlineError(e) {
    const k = e && e.message === 'no-room' ? 'onNoRoom' : e && e.message === 'no-offer' ? 'onNoOffer' : 'onNoServer';
    this.onlineScreen(T(k));
  },
  onlineLeave() {
    Net.close(); if (this.mode === 'online') this.mode = 'cpu';
    if (this.netSpeedBack) { this.speed = this.netSpeedBack; this.netSpeedBack = null; }
    this.toTitle();
  },
  // Mensajes del rival: su luchador y el arranque de la pelea
  netMsg(m) {
    if (m.t === 'pick') { this.remotePick = m.id; if (this.screen === 'select') this.refreshSelect(); this.onlineMaybeStart(); }
    else if (m.t === 'start') this.startOnline(m);
  },
  // Cuando los dos han elegido luchador, el anfitrión pasa a elegir escenario (el invitado espera)
  onlineMaybeStart() {
    if (Net.role !== 'host' || this.mode !== 'online' || !this.pick1 || !this.remotePick || this.screen !== 'select') return;
    this.pick2 = this.remotePick;
    this.toStage();
  },
  // El anfitrión arranca: escenario, semilla del azar, velocidad y retardo para los dos
  onlineStart(stage) {
    const p1 = this.pick1, p2 = this.pick2;
    const delay = Math.max(2, Math.min(8, Math.ceil(Net.rtt / 2 / (1000 / 60)) + 2));
    const m = { t: 'start', p1, p2, stage, seed: (Math.random() * 2147483647) | 0, speed: this.speed, delay };
    Net.send(m); this.startOnline(m);
  },
  startOnline(m) {
    if (!this.netSpeedBack) this.netSpeedBack = this.speed;
    this.speed = m.speed; this.remotePick = null;
    Net.resetMatch(m.delay); this.netRng = Net.rng(m.seed);
    this.paused = false;
    this.startMatch(m.p1, m.p2, { stage: m.stage });
  },
  // Un fotograma de pelea online: solo avanza si ya están los botones de los dos (si no, espera)
  netStep() {
    const ins = Net.frameInputs(() => (this.menuOpen ? BLANK : Input.player(0, true)));
    if (!ins) return false;
    this.netIn = ins;
    const R = Math.random; Math.random = this.netRng; // el mismo azar en los dos ordenadores
    try { this.step(); } finally { Math.random = R; this.netIn = null; }
    if (Net.F % 120 === 0 && this.fighters.length) {
      const [a, b] = this.fighters;
      Net.checksum(Net.F, [a.x, a.y, a.hp, b.x, b.y, b.hp, this.round, this.timer].map(v => Math.round(v * 100)).join(','));
    }
    if (Net.desync) { this.toast(T('desync')); this.onlineLeave(); return false; }
    return true;
  },
  changeSpeed(d, wrap) {
    const i = SPEEDS.indexOf(this.speed);
    const j = wrap ? (i + d + SPEEDS.length) % SPEEDS.length : Math.max(0, Math.min(SPEEDS.length - 1, i + d));
    if (j === i) return;
    this.speed = SPEEDS[j];
    localStorage.setItem('pf-speed3', this.speed);
    this.refreshSpeed(); SFX.select();
    this.toast(T('speedToast', speedLabel(this.speed)));
  },
  refreshSpeed() { const b = $('optSpeed'); if (b) b.textContent = T('optSpeed', speedLabel(this.speed)); },
  // ---------- Opciones ----------
  toOptions() { this.screen = 'options'; this.optSel = 0; this.show('scrOptions'); this.refreshOptions(); },
  refreshOptions() {
    this.refreshSpeed();
    $('optDiff').textContent = T('optDiff', T('diff_' + this.difficulty));
    $('optMusic').textContent = T('optMusic', T(Music.muted ? 'off' : 'on'));
    $('optLang').textContent = T('optLang');
    document.querySelectorAll('#optMenu button').forEach((b, i) => b.classList.toggle('sel', i === this.optSel));
  },
  optAction(dir) {
    if (this.optSel === 0) this.changeSpeed(dir || 1, !dir);
    else if (this.optSel === 1) { // dificultad de la CPU: fácil · media · difícil
      const i = DIFFS.indexOf(this.difficulty);
      this.difficulty = DIFFS[dir ? Math.max(0, Math.min(DIFFS.length - 1, i + dir)) : (i + 1) % DIFFS.length];
      localStorage.setItem('pf-diff', this.difficulty); SFX.select();
    }
    else if (this.optSel === 2) Music.toggle();
    else if (this.optSel === 3) { Lang.toggle(); this.relabel(); SFX.select(); }
    else if (!dir) { SFX.confirm(); this.toTitle(); return; }
    this.refreshOptions();
  },
  // Al cambiar de idioma: textos fijos, tarjetas y consejo de la portada
  relabel() {
    Lang.apply(); this.padKey = undefined; this.checkPads();
    const t = $('tip'); if (t) t.textContent = pick(TX.tips());
  },
  toast(text, off) {
    const t = $('padToast');
    t.textContent = text; t.classList.toggle('off', !!off); t.classList.add('show');
    clearTimeout(this.padTimer);
    this.padTimer = setTimeout(() => t.classList.remove('show'), 2500);
  },
  toSelect() {
    this.screen = 'select'; this.show('scrSelect'); this.phase = 'attract';
    // Nombres largos: se encogen hasta caber en la tarjeta (nunca cortados)
    document.querySelectorAll('.card .cn').forEach(el => {
      el.style.fontSize = '';
      if (el.scrollWidth > el.clientWidth + 1) el.style.fontSize = (parseFloat(getComputedStyle(el).fontSize) * (el.clientWidth - 2) / el.scrollWidth).toFixed(1) + 'px';
    });
    $('msg').className = '';
    this.selStage = 1; this.pick1 = null; this.pick2 = null;
    this.cursor = Math.max(0, ROSTER.indexOf(this.lastPick || (this.mode === 'story' ? 'feijoo' : ROSTER[0])));
    this.refreshSelect();
  },
  moveCursor(mi) {
    const n = ROSTER.length;
    let c = this.cursor;
    if (mi.left) c = (c + n - 1) % n;
    if (mi.right) c = (c + 1) % n;
    if (mi.up && c - GRID_COLS >= 0) c -= GRID_COLS;
    if (mi.down && c + GRID_COLS < n) c += GRID_COLS;
    if (c !== this.cursor) { this.cursor = c; this.refreshSelect(); SFX.select(); }
  },
  refreshSelect() {
    const cur = ROSTER[this.cursor];
    document.querySelectorAll('.card').forEach((el, i) => {
      const id = ROSTER[i];
      el.classList.toggle('p1', this.selStage === 1 ? i === this.cursor : id === this.pick1);
      el.classList.toggle('p2', this.selStage === 2 && i === this.cursor);
    });
    const p1 = this.selStage === 1 ? cur : this.pick1;
    const p2 = this.selStage === 2 ? cur : this.pick2;
    const fill = (k, id, label) => {
      const box = $('sel' + k), c = id && FIGHTERS[id];
      box.querySelector('.pl').textContent = label;
      box.querySelector('img').src = c ? c.portrait : '';
      box.querySelector('img').style.visibility = c ? 'visible' : 'hidden';
      box.querySelector('.bn').textContent = c ? c.short : '?';
      box.querySelector('.bs').textContent = c ? TX.fighter(c, 'blurb') : '';
      box.querySelector('.bx').textContent = c ? ['n', 'f', 'd', 'b'].filter(k => c.specials[k]).map(k => spName(c.specials[k])).join(' · ') : '';
    };
    if (this.mode === 'online') {
      fill(1, p1, T('you')); fill(2, this.remotePick, T('rival'));
      $('selHelp').textContent = !this.pick1 ? T(Input.touchOn ? 'selTap' : 'selHelp1') : this.remotePick && Net.role !== 'host' ? T('waitStage') : T('waitRival');
      const b2 = this.remotePick || ROSTER.find(id => id !== p1) || p1;
      if (!this.fighters.length || this.fighters[0].def.id !== p1 || this.fighters[1].def.id !== b2) this.setFighters(p1, b2);
      return;
    }
    fill(1, p1, T('p1'));
    // en el modo historia, a la derecha sale el jefe final que te toca según tu bando
    fill(2, this.mode === 'story' ? this.storyRoute(p1).boss : p2, T(this.mode === '2p' ? 'p2tag' : this.mode === 'story' ? 'finalBoss' : 'cpu'));
    $('selHelp').textContent = T(Input.touchOn ? 'selTap' : this.selStage === 1 ? 'selHelp1' : 'selHelp2');
    const other = ROSTER.find(id => id !== p1) || p1;
    const b = p2 && p2 !== p1 ? p2 : other;
    if (!this.fighters.length || this.fighters[0].def.id !== p1 || this.fighters[1].def.id !== b) this.setFighters(p1, b);
  },
  confirmChar() {
    const id = ROSTER[this.cursor];
    if (this.selStage === 1) {
      if (this.mode === 'online' && this.pick1) return; // ya has elegido: a esperar al rival
      this.pick1 = id; this.lastPick = id; SFX.confirm(); Sheets.load(sheetsOf(id));
      if (this.mode === 'online') { Net.send({ t: 'pick', id }); this.refreshSelect(); this.onlineMaybeStart(); return; }
      if (this.mode === '2p' && ROSTER.length > 1) {
        this.selStage = 2;
        this.cursor = ROSTER.findIndex(x => x !== id);
        this.refreshSelect();
        return;
      }
      if (this.mode === 'story') { this.startStory(id); return; }
      const others = ROSTER.filter(x => x !== id);
      this.pick2 = others[Math.random() * others.length | 0] || id;
    } else {
      if (id === this.pick1) { SFX.block(); return; } // nada de espejos por ahora
      this.pick2 = id; SFX.confirm();
    }
    this.toStage();
  },

  // ---------- Elegir escenario (combate vs CPU, 2 jugadores y, en online, el anfitrión) ----------
  // El cursor empieza en el escenario propio del jugador 1; si no tiene, en ALEATORIO.
  // Detrás se ve el escenario marcado, con sus capas animadas, y suena su música.
  stageList() { return ['random', ...STAGES]; },
  toStage() {
    this.screen = 'stage'; this.show('scrStage');
    this.stgTrack = null;
    const V = window.ASSET_V || 1;
    this.stgList = this.stageList();
    $('stgGrid').innerHTML = this.stgList.map((id, i) => `<div class="stg" data-i="${i}">${id === 'random'
      ? '<div class="rnd">?</div>'
      : `<img src="art/stage/thumb/${id}.jpg?v=${V}" alt="">`}<div class="sn">${T('stage_' + id)}</div></div>`).join('');
    [...document.querySelectorAll('#stgGrid .stg')].forEach(el => el.addEventListener('click', () => {
      if (this.screen !== 'stage') return;
      SFX.unlock(); this.stgCur = +el.dataset.i; this.refreshStage(); this.confirmStage();
    }));
    // nombres largos: se encogen hasta caber (nunca cortados)
    document.querySelectorAll('#stgGrid .sn').forEach(el => {
      if (el.scrollWidth > el.clientWidth + 1) el.style.fontSize = (parseFloat(getComputedStyle(el).fontSize) * (el.clientWidth - 6) / el.scrollWidth).toFixed(1) + 'px';
    });
    const own = FIGHTERS[this.pick1] && FIGHTERS[this.pick1].stage;
    this.stgCur = Math.max(0, this.stgList.indexOf(own));
    $('stgVs').textContent = `${FIGHTERS[this.pick1].short}  VS  ${FIGHTERS[this.pick2].short}`;
    this.refreshStage();
  },
  refreshStage() {
    const id = this.stgList[this.stgCur];
    document.querySelectorAll('#stgGrid .stg').forEach((el, i) => el.classList.toggle('on', i === this.stgCur));
    $('stgName').textContent = T('stage_' + id);
    const own = [this.pick1, this.pick2].filter(p => FIGHTERS[p] && FIGHTERS[p].stage === id).map(p => FIGHTERS[p].short);
    $('stgOwn').textContent = own.length ? T('stgOwn', [...new Set(own)].join(' · ')) : '';
    // primero la miniatura y, si el cursor se queda ahí, el escenario de verdad
    if (id !== 'random') {
      this.showStage(id, this.stages[id] || $('stgGrid').children[this.stgCur].querySelector('img'));
      clearTimeout(this.stgTimer);
      this.stgTimer = setTimeout(() => {
        if (this.screen !== 'stage' || this.stgList[this.stgCur] !== id) return;
        Promise.all([this.loadStage(id), this.loadDecor(id)]).then(([im]) => {
          if (im && this.screen === 'stage' && this.stgList[this.stgCur] === id) this.showStage(id, im);
        });
      }, 220);
    }
    this.stgMoveT = this.frame;
  },
  moveStageCursor(mi) {
    const n = this.stgList.length, C = 6;
    let c = this.stgCur;
    if (mi.left) c = (c + n - 1) % n;
    if (mi.right) c = (c + 1) % n;
    if (mi.up && c - C >= 0) c -= C;
    if (mi.down && c + C < n) c += C;
    if (c !== this.stgCur) { this.stgCur = c; this.refreshStage(); SFX.select(); }
  },
  confirmStage() {
    SFX.confirm();
    let id = this.stgList[this.stgCur];
    if (id === 'random') id = this.randomStage();
    if (this.mode === 'online') { this.onlineStart(id); return; }
    this.startMatch(this.pick1, this.pick2, { stage: id });
  },

  // ---------- Combate ----------
  startMatch(a, b, opts = {}) {
    this.setFighters(a, b);
    this.stageId = STAGES.includes(opts.stage) ? opts.stage : this.pickStage(a, b);
    this.cpu = this.mode === 'cpu' || this.mode === 'story' ? new CPU(opts.cpuLevel || 0.6, this.difficulty) : null;
    this.round = 1;
    this.toLoad();
  },
  // ---------- Pantalla de carga: VS y los botones de tu luchador ----------
  toLoad() {
    this.screen = 'load'; this.show('scrLoad'); $('msg').className = '';
    this.loadF = 0; this.loadState = 'wait'; this.projectiles = []; this.effects = []; this.assists = []; this.bubbles = [];
    const [f1, f2] = this.fighters;
    [f1, f2].forEach((f, i) => { $('ld' + (i + 1)).src = f.def.portrait; $('ldn' + (i + 1)).textContent = f.def.short; });
    const mine = this.mode === 'online' && Net.role === 'guest' ? f2 : f1;
    $('ldCtl').innerHTML = this.controlsHTML(mine.def, 0) + (this.mode === '2p' ? this.controlsHTML(f2.def, 1) : '');
    $('ldCtl').classList.toggle('two', this.mode === '2p');
    $('ldTip').textContent = pick(TX.tips());
    this.loadRun();
  },
  loadRun() {
    const tk = this.loadTk = (this.loadTk || 0) + 1;
    this.loadState = 'wait'; $('ldGo').textContent = T('loading'); $('ldGo').classList.remove('ok');
    this.prepare(this.fighters.map(f => f.def.id), this.stageId, true).then(ok => {
      if (tk !== this.loadTk || this.screen !== 'load') return;
      this.loadState = ok ? 'ready' : 'fail';
      $('ldGo').textContent = T(!ok ? 'loadFail' : Input.touchOn ? 'loadOk' : 'loadOkK'); $('ldGo').classList.toggle('ok', ok);
      if (ok) this.showStage(this.stageId, this.stages[this.stageId]);
    });
  },
  loadTap() {
    if (this.loadState === 'fail') this.loadRun();
    else if (this.loadState === 'ready') this.beginFight();
  },
  // Lista de botones: cada especial, el suyo
  controlsHTML(def, n) {
    const row = (k, txt, c) => `<div class="cr ${c || ''}">${Input.hint(k, n)}<i>${txt}</i></div>`;
    const S = def.specials;
    return `<div class="ctl"><div class="ct">${T('ctlSpecials')}</div>${Object.keys(SLOT).map(s => row(s, SLOT[s].filter(k => S[k]).map(k => spName(S[k])).join('<br>'), 'sp')).join('')}
      <div class="ct">${T('ctlMoves')}</div>${row('punch', T('tPunch'))}${row('kick', T('tKick'))}<div class="cn2">${T('ctlHelp')}</div></div>`;
  },
  beginFight() {
    this.screen = 'fight'; this.show(null);
    const [f1, f2] = this.fighters;
    $('name1').textContent = f1.def.short; $('name2').textContent = f2.def.short;
    $('por1').querySelector('img').src = f1.def.portrait;
    $('por2').querySelector('img').src = f2.def.portrait;
    const mine = this.mode === 'online' && Net.role === 'guest' ? f2 : f1;
    this.me = mine; Input.labels(mine.def, spName);
    this.startRound();
  },
  // ---------- Pausa (en online se abre el menú, pero la pelea sigue) ----------
  togglePause() {
    if (this.screen !== 'fight') return;
    SFX.unlock();
    if (this.menuOpen) { this.closePause(); SFX.select(); return; }
    this.menuOpen = true; this.pauseSel = 0; this.paused = this.mode !== 'online';
    Input.releaseTouch(); SFX.select();
    const [f1, f2] = this.fighters;
    $('pzCtl').innerHTML = this.controlsHTML(this.me.def, 0) + (this.mode === '2p' ? this.controlsHTML(f2.def, 1) : '');
    $('pzCtl').classList.toggle('two', this.mode === '2p');
    $('scrPause').classList.add('on'); document.body.classList.remove('playing');
    this.refreshPause();
  },
  closePause() {
    if (!this.menuOpen) return;
    this.menuOpen = false; this.paused = false;
    $('scrPause').classList.remove('on'); document.body.classList.toggle('playing', this.screen === 'fight');
  },
  refreshPause() {
    $('pzMusic').textContent = T('optMusic', T(Music.muted ? 'off' : 'on'));
    document.querySelectorAll('#pauseMenu button').forEach((b, i) => b.classList.toggle('sel', i === this.pauseSel));
  },
  pauseAction() {
    if (this.pauseSel === 0) this.togglePause();
    else if (this.pauseSel === 1) { Music.toggle(); this.refreshPause(); }
    else { SFX.confirm(); this.closePause(); if (this.mode === 'online') this.onlineLeave(); else this.toTitle(); }
  },
  // Escenario: si uno de los dos tiene escenario propio (Montero, Motos, Iglesias), sale la mitad de las veces.
  // Si no, una «bolsa» barajada: todos salen el mismo número de veces y nunca dos seguidos iguales.
  pickStage(a, b) {
    const own = [a, b].map(id => FIGHTERS[id] && FIGHTERS[id].stage).filter(Boolean);
    if (own.length && Math.random() < 0.5) return own[Math.random() * own.length | 0];
    return this.randomStage();
  },
  randomStage() {
    const ids = STAGES;
    if (!this.stageBag || !this.stageBag.length) {
      this.stageBag = shuffle(ids.slice());
      if (this.stageBag.length > 1 && this.stageBag[this.stageBag.length - 1] === this.stageId) this.stageBag.unshift(this.stageBag.pop());
    }
    return this.stageBag.pop();
  },

  // ---------- Modo historia ----------
  // Ruta del modo historia según el bando del luchador (STORY.side → STORY.routes)
  storyRoute(pid) { return STORY.routes[STORY.side[pid] || 'pueblo']; },
  startStory(pid) {
    const R = this.storyRoute(pid);
    const ladder = R.ladder.filter(x => x !== pid && ROSTER.includes(x));
    for (const x of R.spare) if (ladder.length < R.ladder.length && x !== pid && ROSTER.includes(x) && !ladder.includes(x)) ladder.push(x);
    this.story = { pid, R, rev: R.pro === 'rev', ladder: ladder.concat(R.boss), i: -1, bossStage: R.bossStage };
    const P = TX.story('prologue')[R.pro];
    this.storyCard(P[0], P[1], 'next', STORY.img[R.pro]);
  },
  // Tarjeta de historia: viñeta (img), título, narración y, si hay, diálogo que avanza con J / Enter / toque
  storyCard(title, text, then, img, lines) {
    this.screen = 'story'; this.storyThen = then; $('msg').className = '';
    this.stLines = lines || []; this.stLine = -1; this.stTyped = 0;
    const pic = $('stImg');
    pic.classList.toggle('on', !!img);
    if (img) { pic.querySelector('img').src = `art/story/${img}.webp?v=${window.ASSET_V || 1}`; pic.classList.remove('kb'); void pic.offsetWidth; pic.classList.add('kb'); }
    $('stTitle').innerHTML = title; $('stText').innerHTML = text; $('stText').style.display = '';
    $('stLine').classList.remove('on');
    this.show('scrStory');
  },
  storyType() { // efecto máquina de escribir de la línea actual
    const L = this.stLines[this.stLine];
    if (!L || this.stTyped >= L[1].length) return;
    this.stTyped = Math.min(L[1].length, this.stTyped + 2);
    $('stSay').textContent = L[1].slice(0, this.stTyped);
  },
  // SALTAR: directo a la siguiente pelea (o a la portada si ya ha terminado)
  storySkip() {
    for (let i = 0; i < 60 && this.screen === 'story'; i++) this.storyNext();
  },
  storyNext() {
    const s = this.story;
    // primero, el diálogo: completa la línea a medio escribir o pasa a la siguiente
    const L = this.stLines[this.stLine];
    if (L && this.stTyped < L[1].length) { this.stTyped = L[1].length; $('stSay').textContent = L[1]; return; }
    if (this.stLine + 1 < this.stLines.length) {
      const [who, txt] = this.stLines[++this.stLine];
      const id = who === 'opp' ? s.ladder[s.i] : who === 'you' ? s.pid : null;
      const box = $('stLine'); box.classList.add('on'); box.classList.toggle('nar', !id);
      $('stText').style.display = 'none'; // con diálogo, la narración se oculta para no tapar la viñeta
      $('stFace').style.display = id ? '' : 'none';
      if (id) $('stFace').src = FIGHTERS[id].portrait;
      $('stWho').textContent = id ? FIGHTERS[id].short : '';
      this.stTyped = 0; $('stSay').textContent = ''; SFX.select();
      return;
    }
    if (!s || this.storyThen === 'title') { this.story = null; this.toTitle(); return; }
    if (this.storyThen === 'fight') { this.storyFight(); return; }
    s.i++;
    const opp = s.ladder[s.i], last = s.i === s.ladder.length - 1;
    const [t, x] = TX.intro(opp) || [last ? T('finalChapter') : T('chapter', '{n}'), ''];
    SFX.confirm();
    this.storyCard(t.replace('{n}', s.i + 1), x, 'fight', 'ch_' + opp, TX.lines(opp));
    // mientras se lee la viñeta, ya se va cargando el rival
    this.prepare([s.pid, opp], last ? s.bossStage : STORY.stage[opp] || FIGHTERS[opp].stage || 'congreso');
  },
  storyFight() {
    const s = this.story, opp = s.ladder[s.i], last = s.i === s.ladder.length - 1;
    const lvl = last ? 0.85 : 0.45 + 0.3 * s.i / Math.max(1, s.ladder.length - 2);
    this.startMatch(s.pid, opp, { stage: last ? s.bossStage : STORY.stage[opp] || FIGHTERS[opp].stage || 'congreso', cpuLevel: lvl });
  },
  storyAfterMatch(w) {
    const s = this.story, q = pick(TX.fighter(w.def, 'quotes'));
    if (w.def.id === s.pid) {
      if (s.i === s.ladder.length - 1) this.storyCard(T('theEnd'), `“${q}”<br><br>${pick(TX.story(s.R.win))}`, 'title', STORY.img[s.R.end]);
      else this.storyCard(T('wins', w.def.short), `“${q}”`, 'next');
    } else {
      this.storyCard(T('youLost'), `${w.def.short}: “${q}”<br><br>${pick(TX.story('lose'))}<br><small>${T('retry')}</small>`, 'fight');
    }
    this.menuLock = this.frame + 50;
  },
  toTitle() {
    this.screen = 'title'; this.phase = 'attract'; this.story = null; $('msg').className = '';
    this.show('scrTitle');
  },

  startRound() {
    const [f1, f2] = this.fighters;
    f1.reset(STAGE_W / 2 - 110, 1); f2.reset(STAGE_W / 2 + 110, -1);
    this.projectiles = []; this.effects = []; this.assists = []; this.bubbles = []; this.timers = []; this.hitstop = 0; this.slow = 0;
    this.timer = 99; this.timerF = 0; this.phase = 'intro'; this.phaseT = 0;
    this.camX = (STAGE_W - VW) / 2;
    this.updateHUD(true);
  },
  endRound(winner, label) {
    this.phase = 'ko'; this.phaseT = 0; this.roundWinner = winner;
    this.msg(TX.subs(label) ? `${T(label)}<small>${pick(TX.subs(label))}</small>` : T(label), false);
    Voice.say(label === 'K.O.' ? 'ko' : 'time');
  },

  // ---------- Proyectiles: rectos, en parábola, bumerán, rastreros, palabras que vuelan ----------
  spawnProjectile(f, m) {
    const P = m.proj; if (!P) return;
    const hb = f.hurtbox(), hgt = hb.y2 - hb.y1;
    const k = this.projectiles.filter(p => p.owner === f).length;
    const text = P.text ? (Array.isArray(P.text) ? P.text[Math.random() * P.text.length | 0] : P.text) : null;
    let y = P.yAbs != null ? P.yAbs : f.y + hgt * (P.y || 0.74);
    if (P.multi) y += [0, 16, -14][k % 3];
    this.projectiles.push({ owner: f, P, text, x: f.x + f.facing * (P.x0 || 70), y, vx: P.speed * f.facing, vy: P.vy || 0,
      dir: f.facing, t: 0, back: false, hit: false });
  },
  updateProjectiles() {
    const [f1, f2] = this.fighters;
    for (const p of this.projectiles) {
      const P = p.P; p.t++;
      if (P.boomerang) { // la gorra frena, da la vuelta y vuelve a su dueño
        p.vx -= P.boomerang * p.dir;
        if (Math.sign(p.vx) === -p.dir) p.back = true;
        if (p.back && Math.abs(p.x - p.owner.x) < 26) p.dead = true;
      }
      p.x += p.vx;
      if (P.grav) {
        p.vy -= P.grav; p.y += p.vy;
        if (p.y <= 8) { p.y = 8; p.dead = true; if (P.explode) this.explode(p, false); else this.dust(p.x); continue; }
      }
      const opp = p.owner === f1 ? f2 : f1;
      const w = P.w || 16, h = P.h || 14;
      const hb = { x1: p.x - w, x2: p.x + w, y1: p.y - h, y2: p.y + h, cx: p.x, cy: p.y };
      if (!p.hit && opp.vulnerable() && overlap(hb, opp.hurtbox())) {
        p.hit = true;
        if (P.boomerang) { p.back = true; p.vx = -Math.abs(p.vx) * p.dir; } else p.dead = true;
        this.resolveHit(p.owner, opp, P.hit, hb, p.dir, P.onHit);
        if (P.explode) this.explode(p, true);
      }
      // los muros paran los proyectiles del otro bando
      for (const a of this.assists) {
        if (a.kind === 'wall' && a.owner !== p.owner && a.phase !== 'crack' && Math.abs(p.x - a.x) < 20 && p.y < 135) {
          p.dead = true; this.spark(p.x, p.y, true); SFX.block();
        }
      }
      if (p.x < this.camX - 90 || p.x > this.camX + VW + 90 || p.t > 420) p.dead = true;
    }
    // dos proyectiles rivales que se cruzan se anulan
    for (const p of this.projectiles) for (const q of this.projectiles) {
      if (p !== q && p.owner !== q.owner && !p.dead && !q.dead && Math.abs(p.x - q.x) < 22 && Math.abs(p.y - q.y) < 34) {
        p.dead = q.dead = true; this.spark((p.x + q.x) / 2, (p.y + q.y) / 2, true); SFX.block();
      }
    }
    this.projectiles = this.projectiles.filter(p => !p.dead);
  },
  explode(p, already) {
    const E = p.P.explode;
    this.assists.push({ kind: 'boom', owner: p.owner, sheet: E.sheet, anim: E.anim, hit: E.hit, x: p.x, y: 0, dir: 1, fi: 0, st: 0,
      hitDone: !!already, delay: 0 });
    this.shake(4, 10); SFX.hit(1.3);
  },

  // ---------- Ayudantes: Broncano, fontaneros, toro, gaviotas, chalet, muro ----------
  spawnAssist(owner, m) {
    const A = m.assist;
    if (!A || !Sheets.anim(A.sheet, A.anim || 'assist')) return;
    const opp = this.fighters.find(f => f !== owner);
    const dir = Math.sign(opp.x - owner.x) || owner.facing;
    const base = { owner, A, sheet: A.sheet, anim: A.anim || 'assist', hit: A.hit, dir, y: 0, vy: 0, st: 0, fi: 0, hitDone: false, delay: 0 };
    const add = o => this.assists.push(Object.assign({}, base, o));
    const clampX = x => Math.max(this.camX + 30, Math.min(this.camX + VW - 30, x));
    // En EL REVUELTO, Broncano está sentado en su mesa: salta desde allí y vuelve a ella al acabar
    const seat = A.sheet === 'broncano' && (((window.STAGE_DECOR || {})[this.stageId] || {}).layers || []).find(L => L.id === 'broncano');
    if (A.kind === 'runner' && seat) {
      const x = Math.max(40, Math.min(STAGE_W - 40, seat.x));
      this.effects.push({ type: 'puff', x, y: 40, age: 0, life: 22, rot: Math.random() });
      add({ kind: 'runner', x, y: 46, vy: 5, dir: Math.sign(opp.x - x) || dir, phase: 'hop', home: x });
    } else if (A.kind === 'runner') add({ kind: 'runner', x: owner.x - dir * 120, phase: 'run' });
    else if (A.kind === 'plumbers') {
      [-150, 135, -80].forEach((off, k) => {
        const x = clampX(opp.x + dir * off);
        add({ kind: 'plumber', x, dir: Math.sign(opp.x - x) || dir, phase: 'pop', delay: k * 24, last: k === 2 });
      });
    } else if (A.kind === 'cross') {
      for (let k = 0; k < (A.count || 1); k++)
        add({ kind: 'cross', x: dir > 0 ? this.camX - 70 : this.camX + VW + 70, y: (A.ys || [0])[k] || 0, delay: k * (A.gap || 0) });
    } else if (A.kind === 'drop') add({ kind: 'drop', x: opp.x, phase: 'warn' });
    else if (A.kind === 'wall') add({ kind: 'wall', x: Math.max(40, Math.min(STAGE_W - 40, owner.x + dir * (A.dist || 90))), phase: 'rise' });
  },
  later(delay, fn) { this.timers.push({ at: this.frame + delay, fn }); },
  taunt(f) {
    const opp = this.fighters.find(x => x !== f);
    const r = opp && f.def.rivals && f.def.rivals[opp.def.id];
    if (r) this.bubble(f, r.text || r, 60);
    else if (f.def.taunts) this.bubble(f, pick(f.def.taunts), 55);
  },
  shout(f, s) {
    const opp = this.fighters.find(x => x !== f);
    const text = typeof s === 'function' ? s(this, f, opp) : Array.isArray(s) ? s[Math.random() * s.length | 0] : s;
    if (text) this.bubble(f, text, 70);
  },
  // Mensaje corto encima de alguien: un luchador o un ayudante (uno por cabeza)
  bubble(who, text, life = 70) {
    this.bubbles = this.bubbles.filter(b => b.who !== who);
    const pos = who.hurtbox ? () => ({ x: who.x, top: who.hurtbox().y2 })
      : () => { const f = this.assistFrame(who); return { x: who.x, top: who.y + (f ? f.h : 150) }; };
    this.bubbles.push({ who, pos, text, age: 0, life });
  },
  assistFrame(a) { const an = Sheets.anim(a.sheet, a.anim); return an ? an.frames[Math.max(0, Math.min(an.frames.length - 1, a.fi))] : null; },
  updateAssists() {
    const n = a => { const an = Sheets.anim(a.sheet, a.anim); return an ? an.frames.length : 1; };
    for (const a of this.assists) {
      if (a.delay > 0) { a.delay--; continue; }
      a.st++;
      const opp = this.fighters.find(f => f !== a.owner);
      if (a.kind === 'runner') {
        if (a.phase === 'hop') { // salto por encima de la mesa hasta el suelo
          a.fi = 5; a.x += a.dir * 3; a.vy -= 0.55; a.y = Math.max(0, a.y + a.vy);
          if (a.y === 0 && a.st > 4) { a.phase = 'run'; a.st = 0; SFX.land(); }
        } else if (a.phase === 'run') {
          a.x += a.dir * 7.5; a.fi = Math.floor(a.st / 5) % 2;
          if (Math.abs(opp.x - a.x) < 100 || a.st > 80) { a.phase = 'wind'; a.st = 0; }
        } else if (a.phase === 'wind') {
          a.fi = 2;
          if (a.st === 1 && a.A.cry) this.bubble(a, pick(a.A.cry), 60);
          if (a.st >= 6) { a.phase = 'punch'; a.st = 0; SFX.whoosh(); }
        } else if (a.phase === 'punch') {
          a.fi = 3; if (a.st >= 10) { a.phase = 'cheer'; a.st = 0; }
        } else if (a.phase === 'cheer') {
          a.fi = 4;
          if (a.st >= 26) { a.phase = 'leave'; a.st = 0; a.vy = 7; a.dir = -a.dir; if (a.A.leave) this.bubble(a, pick(a.A.leave), 70); }
        } else if (a.phase === 'leave') {
          if (a.home != null) { // vuelve a su mesa y se sienta (desaparece en una nube)
            a.dir = Math.sign(a.home - a.x) || a.dir;
            a.x += a.dir * Math.min(8, Math.abs(a.home - a.x));
          } else a.x += a.dir * 8;
          a.fi = 5; a.vy -= 0.5; a.y = Math.max(0, a.y + a.vy);
          const back = a.home != null && Math.abs(a.home - a.x) < 1 && a.y === 0;
          if (back || a.x < this.camX - 120 || a.x > this.camX + VW + 120 || a.st > 110) {
            a.dead = true;
            if (a.home != null) this.effects.push({ type: 'puff', x: a.x, y: 40, age: 0, life: 22, rot: Math.random() });
          }
        }
      } else if (a.kind === 'plumber') {
        if (a.phase === 'pop') { a.fi = 0; if (a.st === 1) SFX.land(); if (a.st >= 12) { a.phase = 'jump'; a.st = 0; } }
        else if (a.phase === 'jump') { a.fi = 1; if (a.st >= 8) { a.phase = 'run'; a.st = 0; } }
        else if (a.phase === 'run') {
          a.fi = 2; a.dir = Math.sign(opp.x - a.x) || a.dir; a.x += a.dir * 4.2;
          if (Math.abs(opp.x - a.x) < 72 || a.st > 50) { a.phase = 'smash'; a.st = 0; SFX.whoosh(); }
        } else if (a.phase === 'smash') {
          a.fi = 3;
          if (a.st >= 12) { a.phase = 'thumb'; a.st = 0; if (a.last && a.A.done) this.bubble(a, pick(a.A.done), 80); }
        } else if (a.phase === 'thumb') { a.fi = 4; if (a.st >= 26) { a.phase = 'dive'; a.st = 0; } }
        else if (a.phase === 'dive') { a.fi = 5; if (a.st >= 14) a.dead = true; }
      } else if (a.kind === 'cross') {
        a.x += a.dir * (a.A.speed || 7); a.fi = Math.floor(a.st / 5) % n(a);
        if (a.st === 1) SFX.whoosh();
        if ((a.dir > 0 && a.x > this.camX + VW + 130) || (a.dir < 0 && a.x < this.camX - 130)) a.dead = true;
      } else if (a.kind === 'drop') {
        if (a.phase === 'warn') { if (a.st >= (a.A.warn || 28)) { a.phase = 'fall'; a.st = 0; a.y = 330; a.vy = 0; } }
        else if (a.phase === 'fall') {
          a.vy -= 1.1; a.y += a.vy; a.fi = Math.floor(a.st / 6) % 2;
          if (a.y <= 0) { a.y = 0; a.phase = 'crash'; a.st = 0; this.shake(7, 16); SFX.fall(); this.dust(a.x - 40); this.dust(a.x + 40); }
        } else if (a.phase === 'crash') { a.fi = 2; if (a.st >= 10) { a.phase = 'land'; a.st = 0; } }
        else if (a.phase === 'land') { a.fi = 3; if (a.st >= 50) { a.phase = 'fade'; a.st = 0; } }
        else if (a.phase === 'fade') { a.fi = 3; a.alpha = 1 - a.st / 20; if (a.st >= 20) a.dead = true; }
      } else if (a.kind === 'wall') {
        if (a.phase === 'rise') {
          a.fi = Math.min(2, a.st >> 2);
          if (a.st === 1) { this.shake(3, 10); this.dust(a.x); }
          if (a.st >= 12) { a.phase = 'stand'; a.st = 0; }
        } else if (a.phase === 'stand') { a.fi = 2; if (a.st >= (a.A.life || 240)) { a.phase = 'crack'; a.st = 0; } }
        else if (a.phase === 'crack') { a.fi = 3; a.alpha = 1 - a.st / 24; if (a.st >= 24) { a.dead = true; this.dust(a.x); } }
      } else if (a.kind === 'boom') {
        a.fi = a.st / 5 | 0; if (a.fi >= n(a)) a.dead = true;
      }
    }
    this.assists = this.assists.filter(a => !a.dead);
  },
  assistHitbox(a) {
    if (a.hitDone || a.delay > 0 || !a.hit) return null;
    const f = this.assistFrame(a);
    if (a.kind === 'runner' || a.kind === 'plumber') {
      if (a.phase !== (a.kind === 'runner' ? 'punch' : 'smash') || !f || !f.front) return null;
      const [fx1, fx2, fy1, fy2] = f.front;
      const p = a.x + a.dir * fx1, q = a.x + a.dir * fx2;
      const x1 = Math.min(p, q) - 2, x2 = Math.max(p, q) + 2;
      return { x1, x2, y1: a.y + fy1 - 2, y2: a.y + fy2 + 2, cx: a.dir > 0 ? x2 - 6 : x1 + 6, cy: a.y + (fy1 + fy2) / 2 };
    }
    if (a.kind === 'cross' && f) {
      const p = a.x - a.dir * f.ax, q = a.x + a.dir * (f.w - f.ax), sx = f.w * 0.15;
      const x1 = Math.min(p, q) + sx, x2 = Math.max(p, q) - sx;
      return { x1, x2, y1: a.y + f.h * 0.1, y2: a.y + f.h * 0.85, cx: a.dir > 0 ? x2 : x1, cy: a.y + f.h / 2 };
    }
    if (a.kind === 'drop' && ((a.phase === 'fall' && a.y < 130) || (a.phase === 'crash' && a.st < 4)))
      return { x1: a.x - 58, x2: a.x + 58, y1: a.y, y2: a.y + 120, cx: a.x, cy: a.y + 40 };
    if (a.kind === 'wall' && a.phase === 'rise') return { x1: a.x - 24, x2: a.x + 24, y1: 0, y2: 120, cx: a.x, cy: 50 };
    if (a.kind === 'boom' && a.st < 8) return { x1: a.x - 44, x2: a.x + 44, y1: 0, y2: 90, cx: a.x, cy: 40 };
    return null;
  },
  // Muro: nadie lo atraviesa por abajo (solo se pasa saltando muy alto)
  wallBlock() {
    for (const a of this.assists) {
      if (a.kind !== 'wall' || a.phase === 'crack') continue;
      for (const f of this.fighters) {
        if (f.y > 110) continue;
        const minD = 14 + f.def.pushW / 2, d = f.x - a.x;
        if (Math.abs(d) < minD) {
          const side = Math.sign((f.px !== undefined ? f.px : f.x) - a.x) || Math.sign(d) || 1;
          f.x = a.x + side * minD;
        }
      }
    }
  },
  // Efectos: risa (paraliza), confusión (controles al revés), bloqueo (sin especiales), teletransporte, alzas
  applyEffect(f, m) {
    const E = m.effect; if (!E) return;
    const opp = this.fighters.find(x => x !== f);
    if (E.type === 'laugh') {
      const ok = Math.abs(opp.x - f.x) < (E.range || 240) && opp.y <= 0 && opp.vulnerable() && !['stun', 'hit', 'block'].includes(opp.state);
      if (ok) {
        opp.move = null; opp.vx = 0; opp.setState('stun'); opp.stun = E.dur || 100; opp.stunKind = 'laugh';
        this.bubble(opp, pick(E.say || ['¡JAJAJAJA!', '¡JUAS JUAS!', '¡QUE ME MEO!']), 60);
      }
    } else if (E.type === 'confuse') {
      opp.confused = E.dur || 240; this.bubble(opp, '¿¿??', 50);
    } else if (E.type === 'silence') {
      opp.silenced = E.dur || 300;
    } else if (E.type === 'teleport') {
      this.effects.push({ type: 'puff', x: f.x, y: 0, age: 0, life: 22, rot: Math.random() });
      const side = Math.sign(f.x - opp.x) || -opp.facing;
      f.x = Math.max(30, Math.min(STAGE_W - 30, opp.x - side * 74));
      f.facing = Math.sign(opp.x - f.x) || f.facing;
      this.effects.push({ type: 'puff', x: f.x, y: 0, age: 0, life: 22, rot: Math.random() });
      SFX.whoosh();
    } else if (E.type === 'heal') { // sobremesa: recupera vida poco a poco
      f.hp = Math.min(f.def.maxHp, f.hp + (E.amount || 5));
      this.effects.push({ type: 'sparkle', x: f.x, y: 0, age: 0, life: 24, rot: Math.random() });
      this.updateHUD();
    } else if (E.type === 'buff') {
      f.buff = E.dur || 600; f.buffScale = E.scale || 1.2; f.buffDmg = E.dmg || 1.3;
      this.effects.push({ type: 'sparkle', x: f.x, y: 0, age: 0, life: 30, rot: Math.random() });
    }
  },
  dust(x) { this.effects.push({ type: 'dust', x, y: 0, age: 0, life: 20 }); },
  speedLine(f) {
    this.effects.push({ type: 'speed', x: f.x - f.facing * (30 + Math.random() * 26), y: 30 + Math.random() * 110, age: 0, life: 10 });
  },
  spark(x, y, block) { this.effects.push({ type: 'spark', x, y, block, age: 0, life: 12, rot: Math.random() }); },
  shake(mag, t) { this.shakeMag = mag; this.shakeT = t; },

  pushApart(att, d, push, dirX) {
    const nx = d.x + dirX * 40;
    const nearWall = nx < this.camX + 24 || nx > this.camX + VW - 24 || nx < 30 || nx > STAGE_W - 30;
    if (nearWall) att.pushV = -dirX * push * 0.9; else d.pushV = dirX * push;
  },

  resolveHit(att, d, m, hb, dirX, onHit) {
    // «Talante»: si le pegan mientras sonríe, absorbe el golpe; si era cuerpo a cuerpo, responde con un abrazo
    if (d !== att && d.state === 'attack' && d.move && d.move.counter && hasF(d.step(), 'K')) {
      this.spark(hb.cx, hb.cy, true); SFX.block(); this.hitstop = 8;
      const C = d.move.counter;
      if (att.move === m && att.hurtbox) {
        const h = d.move.steps.find(st => hasF(st, 'H'));
        if (h) d.moveF = h.t0;
        d.facing = Math.sign(att.x - d.x) || d.facing;
        this.shout(d, C.shout);
        const ah = att.hurtbox();
        this.resolveHit(d, att, C.hit, { x1: ah.x1, x2: ah.x2, y1: ah.y1, y2: ah.y2, cx: att.x, cy: att.y + 90 }, d.facing);
      }
      return;
    }
    const dh = d.hurtbox();
    hb = Object.assign({}, hb, { cx: Math.max(dh.x1, Math.min(dh.x2, hb.cx)), cy: Math.max(dh.y1 + 8, Math.min(dh.y2 - 8, hb.cy)) });
    const levelOk = (m.level !== 'low' || d.holdDown) && (m.level !== 'high' || !d.holdDown);
    if (!m.unblockable && d.canBlockNow() && d.holdBack && levelOk) {
      d.setState('block'); d.lowBlock = d.holdDown; d.stun = m.blockstun; d.vx = 0;
      d.hp = Math.max(1, d.hp - (m.chip || 0));
      this.pushApart(att, d, m.push * 0.9, dirX);
      this.hitstop = 6; this.spark(hb.cx, hb.cy, true); SFX.block();
      if (m.speed && att.move === m) { att.vx = -3.5 * att.facing; att.skipToRecovery(); }
      this.updateHUD();
      return;
    }
    const wasHit = d.state === 'hit' || d.state === 'airHit' || d.state === 'stun';
    const dmg = Math.round(m.damage * (att.buff > 0 ? att.buffDmg : 1));
    d.hp -= dmg; d.flash = 3; d.move = null; d.stunKind = null;
    if (onHit && onHit.silence) d.silenced = Math.max(d.silenced, onHit.silence);
    if (onHit && onHit.say) this.bubble(d, pick(onHit.say), 60);
    this.hurtPortrait(d);
    att.combo = wasHit ? att.combo + 1 : 1;
    if (att.combo >= 2) this.showCombo(att);
    if (m.speed && att.move === m) { att.vx = 0; att.skipToRecovery(); }
    if (d.hp <= 0) {
      d.hp = 0; d.ko = true; d.vy = 8; d.vx = dirX * 3.4; d.y = Math.max(d.y, 0.01); d.setState('airHit');
      this.hitstop = 18; this.shake(8, 26); this.spark(hb.cx, hb.cy, false);
      SFX.hit(1.6); SFX.ko(); this.slow = 70;
      this.endRound(att, 'K.O.');
      this.updateHUD();
      return;
    }
    if (d.y > 0 || m.knockdown) {
      d.vy = m.knockdown ? 7 : 5.5; d.vx = dirX * (m.knockdown ? 3.4 : 2.4); d.y = Math.max(d.y, 0.01); d.setState('airHit');
      if (m.knockdown && d.def.hurt && Math.random() < 0.45) this.bubble(d, pick(d.def.hurt), 60);
    } else {
      d.setState('hit'); d.stun = d.stunTotal = m.hitstun; d.vx = 0;
      this.pushApart(att, d, m.push, dirX);
    }
    const heavy = dmg >= 10;
    this.hitstop = heavy ? 10 : 8; this.shake(heavy ? 4 : 3, 9);
    this.spark(hb.cx, hb.cy, false); SFX.hit(dmg / 8);
    this.updateHUD();
  },

  separate() {
    const [a, b] = this.fighters;
    const ha = a.hurtbox(), hb = b.hurtbox();
    if (a.y > (hb.y2 - hb.y1) * 0.7 || b.y > (ha.y2 - ha.y1) * 0.7) return; // saltando por encima
    if (a.state === 'down' || b.state === 'down') return;
    const minD = (a.def.pushW + b.def.pushW) / 2;
    const d = b.x - a.x, ad = Math.abs(d);
    if (ad >= minD) return;
    const s = d === 0 ? (a.facing > 0 ? 1 : -1) : Math.sign(d), push = (minD - ad) / 2;
    a.x -= s * push; b.x += s * push;
    this.clampStage();
    if (Math.abs(b.x - a.x) < minD) {
      const atWallA = a.x <= 30 || a.x >= STAGE_W - 30;
      if (atWallA) b.x = a.x + s * minD; else a.x = b.x - s * minD;
    }
  },
  clampStage() {
    for (const f of this.fighters) f.x = Math.max(30, Math.min(STAGE_W - 30, f.x));
    const [a, b] = this.fighters;
    const left = a.x < b.x ? a : b, right = left === a ? b : a;
    const over = (right.x - left.x) - (VW - 90);
    if (over > 0) {
      const lv = left.vx + left.pushV, rv = right.vx + right.pushV;
      if (lv < 0 && !(rv > 0)) left.x += over;
      else if (rv > 0 && !(lv < 0)) right.x -= over;
      else { left.x += over / 2; right.x -= over / 2; }
    }
  },

  simulate() {
    const [f1, f2] = this.fighters;
    f1.px = f1.x; f2.px = f2.x;
    f1.update(f2, this); f2.update(f1, this);
    this.separate(); this.wallBlock(); this.clampStage();

    this.updateProjectiles();
    this.updateAssists();
    for (const a of this.assists) {
      const opp = this.fighters.find(f => f !== a.owner), hb = this.assistHitbox(a);
      if (hb && opp.vulnerable() && overlap(hb, opp.hurtbox())) {
        a.hitDone = true;
        const dir = ['cross', 'runner', 'plumber'].includes(a.kind) ? a.dir : (Math.sign(opp.x - a.x) || 1);
        this.resolveHit(a.owner, opp, a.hit, hb, dir);
      }
    }

    if (this.phase === 'fight' || this.phase === 'ko') {
      const h1 = f1.hitbox(), h2 = f2.hitbox(), m1 = f1.move, m2 = f2.move;
      const hit1 = h1 && f2.vulnerable() && overlap(h1, f2.hurtbox());
      const hit2 = h2 && f1.vulnerable() && overlap(h2, f1.hurtbox());
      if (hit1) { f1.hitDone = true; this.resolveHit(f1, f2, m1, h1, f1.facing); }
      if (hit2 && f1.vulnerable()) { f2.hitDone = true; this.resolveHit(f2, f1, m2, h2, f2.facing); }
    }
  },

  stepFight() {
    const [f1, f2] = this.fighters;
    this.phaseT++;
    if (this.phase === 'intro') {
      if (this.phaseT === 10) { this.msg(this.round >= 3 ? `${T('finalRound')}<small>${pick(TX.subs('FINAL'))}</small>` : T('round', this.round)); SFX.beep(false); Voice.say(this.round >= 3 ? 'final_round' : 'round' + this.round); }
      // Pique de rivalidad: si la frase de uno es la respuesta a la del otro, habla segundo
      const rv = (a, b) => a.def.rivals && a.def.rivals[b.def.id];
      const swap = (rv(f1, f2) || {}).reply && !(rv(f2, f1) || {}).reply;
      if (this.phaseT === 26) this.taunt(swap ? f2 : f1);
      if (this.phaseT === 50) this.taunt(swap ? f1 : f2);
      if (this.phaseT === 72) { this.msg(T('fight')); SFX.beep(true); Voice.say('fight'); }
      if (this.phaseT >= 96) { this.phase = 'fight'; this.phaseT = 0; }
    } else if (this.phase === 'fight') {
      if (++this.timerF >= 60) {
        this.timerF = 0; this.timer--;
        if (this.timer <= 0) {
          this.timer = 0;
          const w = f1.hp === f2.hp ? null : (f1.hp > f2.hp ? f1 : f2);
          this.endRound(w, 'TIME!');
        }
      }
    } else if (this.phase === 'ko') {
      const w = this.roundWinner, loser = w ? (w === f1 ? f2 : f1) : null;
      const settled = (!loser || loser.state === 'down' || !loser.ko) && (!w || w.y <= 0);
      if (this.phaseT > 100 && settled) {
        if (w) { w.setState('win'); w.move = null; w.vx = 0; w.wins++; this.msg(T('wins', w.def.short) + (w.hp >= w.def.maxHp ? `<small>${T('perfect')} ${pick(TX.subs('PERFECT'))}</small>` : ''), true, 'win'); Voice.say(window.VOICES && VOICES['wins_' + w.def.id] ? 'wins_' + w.def.id : 'you_win'); }
        else { this.msg(`${T('draw')}<small>${pick(TX.subs('DRAW'))}</small>`, true, 'win'); Voice.say('draw'); }
        this.phase = 'roundEnd'; this.phaseT = 0;
        this.updateHUD();
      }
    } else if (this.phase === 'roundEnd') {
      if (this.phaseT > 170) {
        const champ = this.fighters.find(f => f.wins >= 2);
        if (champ) this.endMatch(champ); else { this.round++; this.startRound(); }
      }
    }

    const controls = this.phase === 'fight';
    const in1 = controls ? (this.netIn ? this.netIn[0] : Input.player(0, this.mode !== '2p')) : BLANK;
    const in2 = controls ? (this.netIn ? this.netIn[1] : this.cpu ? this.cpu.think(f2, f1, this) : Input.player(1, false)) : BLANK;
    f1.feed(in1); f2.feed(in2);

    if (this.hitstop > 0) { this.hitstop--; return; }
    if (this.slow > 0) { this.slow--; if (this.slow % 3) return; }
    this.simulate();
  },

  endMatch(w) {
    if (this.mode === 'story' && this.story) { this.phase = 'over'; this.storyAfterMatch(w); return; }
    this.screen = 'end'; this.phase = 'over';
    if (this.netSpeedBack) { this.speed = this.netSpeedBack; this.netSpeedBack = null; }
    const q = pick(TX.fighter(w.def, 'quotes')), loser = this.fighters.find(f => f !== w);
    $('endText').innerHTML = `<div class="logo" style="font-size:64px">${T('wins', w.def.short)}</div>
      <div class="sub" style="font-size:24px;margin-top:14px">“${q}”</div>`
      + (loser && loser.def.lose ? `<div class="sub" style="font-size:18px;margin-top:10px;opacity:.8">${loser.def.short}: “${pick(TX.fighter(loser.def, 'lose'))}”</div>` : '');
    $('msg').className = '';
    this.show('scrEnd');
    this.menuLock = this.frame + 50; // aún se están aporreando los botones de la pelea
  },

  step() {
    this.frame++;
    if (this.frame % 20 === 0) this.checkPads();
    const mi = Input.menu();
    if (this.screen !== 'fight' && this.frame < (this.menuLock || 0)) mi.ok = mi.back = mi.pause = false;
    if (this.backReq) { this.backReq = false; mi.back = true; mi.ok = false; }
    if (mi.music) this.toast(Music.toggle() ? T('musicOn') : T('musicOff'), Music.muted);
    const stageTrack = 'esc_' + this.stageId;
    Music.play(this.screen === 'fight' || this.screen === 'load' ? stageTrack : this.screen === 'end' ? 'victoria'
      : this.screen === 'stage' ? (this.stgTrack || 'portada') : 'portada');
    Music.duck(this.paused && this.screen === 'fight');
    // El navegador no deja sonar nada hasta un clic o una tecla (pulsar el mando no cuenta): se avisa en pantalla
    const locked = !SFX.running();
    if (locked !== this.soundLocked) { this.soundLocked = locked; $('soundHint').classList.toggle('on', locked); }
    if (this.screen === 'title') {
      if (this.frame % 330 === 1) { const t = $('tip'); if (t) { const tips = TX.tips(); t.textContent = tips[this.tipI++ % tips.length]; } }
      if (mi.up || mi.down) { this.menuSel = (this.menuSel + (mi.down ? 1 : 3)) % 4; this.refreshTitle(); SFX.select(); }
      if (mi.ok) { SFX.unlock(); this.chooseMode(); }
    } else if (this.screen === 'select') {
      if (!(this.mode === 'online' && this.pick1)) this.moveCursor(mi);
      // B / círculo / Esc: deshace la elección del jugador 2, si no vuelve atrás
      if (mi.back) {
        SFX.select();
        if (this.mode === 'online') this.onlineLeave();
        else if (this.selStage === 2) { this.selStage = 1; this.pick1 = null; this.refreshSelect(); }
        else if (this.mode === '2p') this.toVersus();
        else this.toTitle();
      } else if (mi.ok) this.confirmChar();
      else if (mi.pause && this.mode === 'online') this.onlineLeave();
    } else if (this.screen === 'stage') {
      this.moveStageCursor(mi);
      if (mi.back) { SFX.select(); if (this.mode === 'online') this.onlineLeave(); else this.toSelect(); }
      else if (mi.ok) this.confirmStage();
      else if (mi.pause && this.mode === 'online') this.onlineLeave();
      // la cámara recorre el escenario de lado a lado; en ALEATORIO van pasando escenarios
      this.camX = (STAGE_W - VW) * (0.5 + 0.5 * Math.sin(this.frame / 150));
      if (this.stgList[this.stgCur] === 'random' && this.frame % 45 === 0) {
        const ids = Object.keys(this.stages);
        if (ids.length) { const id = ids[Math.random() * ids.length | 0]; this.showStage(id, this.stages[id]); }
      }
      // su música, cuando el cursor se queda quieto un momento
      if (this.frame - this.stgMoveT === 20) {
        const id = this.stgList[this.stgCur];
        this.stgTrack = id !== 'random' ? 'esc_' + id : 'portada';
      }
    } else if (this.screen === 'load') {
      this.loadF++;
      const q = this.loadF > 25 && Input.player(0, true); // para entrar vale cualquier botón de pelea (también ○, que en los menús es «volver»)
      if (mi.circle) mi.back = false;
      if (q && (q.punch || q.kick || q.s1 || q.s2)) mi.ok = true;
      // unos segundos para leer los botones; con un toque o un botón se entra antes. En online, en cuanto está listo
      if (this.loadState === 'ready' && (this.mode === 'online' || this.loadF > 260 || (mi.ok && this.loadF > 15))) this.beginFight();
      else if (this.loadState === 'fail' && mi.ok) this.loadRun();
      else if (mi.back) { if (this.mode === 'online') this.onlineLeave(); else this.toTitle(); }
    } else if (this.screen === 'end') {
      if (mi.back && this.mode !== 'online') { SFX.select(); this.toTitle(); }
      else if (mi.ok) this.toSelect();
      else if ((mi.pause || mi.back) && this.mode === 'online') this.onlineLeave();
    } else if (this.screen === 'versus') {
      if (mi.up || mi.down) { this.vsSel = (this.vsSel + (mi.down ? 1 : 3)) % 4; if (this.vsSel === 0 && this.noLocal2p()) this.vsSel = mi.down ? 1 : 3; this.refreshVersus(); SFX.select(); }
      if (mi.back || mi.pause) { SFX.select(); this.toTitle(); }
      else if (mi.ok) this.versusAction();
    } else if (this.screen === 'online') {
      if (mi.back || mi.pause) this.onlineLeave();
    } else if (this.screen === 'story') {
      this.storyType();
      if (mi.back) { SFX.select(); this.toTitle(); }
      else if (mi.ok) this.storyNext();
      else if (mi.pause) this.toTitle();
    } else if (this.screen === 'options') {
      if (mi.up || mi.down) { const n = OPT_ROWS; this.optSel = (this.optSel + (mi.down ? 1 : n - 1)) % n; this.refreshOptions(); SFX.select(); }
      // Volver: B / círculo, Start, Esc o Retroceso (Start ya no cambia la opción marcada)
      if (mi.back || mi.pause) { SFX.confirm(); this.toTitle(); }
      else if (mi.left || mi.right) this.optAction(mi.left ? -1 : 1);
      else if (mi.ok) this.optAction(0);
    }

    if (this.screen === 'fight') {
      if (this.menuOpen) {
        if (mi.up || mi.down) { this.pauseSel = (this.pauseSel + (mi.down ? 1 : 2)) % 3; this.refreshPause(); SFX.select(); }
        if (mi.pause || mi.back) this.togglePause();
        else if (mi.ok) this.pauseAction();
      } else if (mi.pause) this.togglePause();
      if (this.screen !== 'fight') return; // ha salido al menú
      if (!this.paused) this.stepFight();
    } else {
      const [a, b] = this.fighters;
      if (this.screen !== 'end' && a.state !== 'idle') { a.reset(STAGE_W / 2 - 110, 1); b.reset(STAGE_W / 2 + 110, -1); }
      a.feed(BLANK); b.feed(BLANK);
      a.update(b, this); b.update(a, this);
    }

    if (this.timers.length) this.timers = this.timers.filter(t => { if (this.frame >= t.at) { t.fn(); return false; } return true; });
    for (const b of this.bubbles) b.age++;
    this.bubbles = this.bubbles.filter(b => b.age < b.life);
    for (const e of this.effects) e.age++;
    this.effects = this.effects.filter(e => e.age < e.life);
    if (this.shakeT > 0) this.shakeT--;
    const [a, b] = this.fighters;
    const target = Math.max(0, Math.min(STAGE_W - VW, (a.x + b.x) / 2 - VW / 2));
    this.camX += (target - this.camX) * 0.18;
    this.updateHUDFrame();
  },

  // ---------- Mandos ----------
  checkPads() {
    const names = Input.padNames().map(n => n.replace(/\s*\(.*$/, '').trim() || 'Controller');
    const key = names.join('|');
    if (key === this.padKey) return;
    const before = this.padKey === undefined ? null : (this.padKey ? this.padKey.split('|').length : 0);
    this.padKey = key;
    const stat = $('padStat');
    if (names.length) {
      Input.showTouch(false);
      stat.textContent = '🎮 ' + names.map((n, i) => T('padList', i + 1, n)).join(' · ');
      stat.classList.add('ok');
    } else {
      stat.textContent = T('padNone');
      stat.classList.remove('ok');
    }
    if (before === null && !names.length) return;
    const added = names.length > (before || 0);
    this.toast(added ? T('padOn', names[names.length - 1], names.length) : T('padOff'), !added);
  },

  // ---------- HUD ----------
  updateHUD(reset) {
    this.fighters.forEach((f, i) => {
      const pct = Math.max(0, f.hp / f.def.maxHp * 100);
      const fill = $('fill' + (i + 1)), trail = $('trail' + (i + 1));
      fill.style.width = pct + '%';
      fill.classList.toggle('low', pct < 25);
      if (reset) { trail.style.transition = 'none'; trail.style.width = pct + '%'; void trail.offsetWidth; trail.style.transition = ''; }
      else trail.style.width = pct + '%';
      [...$('wins' + (i + 1)).children].forEach((el, k) => el.classList.toggle('on', f.wins > k));
    });
    $('timer').textContent = this.timer;
  },
  updateHUDFrame() {
    if (this.screen === 'fight') { $('timer').textContent = this.timer; if (this.frame % 4 === 0 && this.me) Input.cooldowns(this.me, this); }
    for (let i = 0; i < 2; i++) {
      const el = $('combo' + (i + 1));
      if (el.dataset.t && this.frame > +el.dataset.t) { el.classList.remove('show'); el.dataset.t = ''; }
    }
  },
  hurtPortrait(f) { const el = $('por' + (f.idx + 1)); el.classList.remove('hurt'); void el.offsetWidth; el.classList.add('hurt'); },
  showCombo(att) {
    const el = $('combo' + (att.idx + 1));
    el.textContent = T('hits', att.combo); el.classList.add('show'); el.dataset.t = this.frame + 70;
  },
  msg(text, stay, extra) {
    const el = $('msg');
    el.innerHTML = text; el.className = ''; void el.offsetWidth;
    el.className = (stay ? 'stay' : 'show') + (extra ? ' ' + extra : '');
  },

  // ---------- Dibujo ----------
  render() {
    const sh = this.shakeT > 0
      ? { x: Math.round((Math.random() - 0.5) * 2 * this.shakeMag), y: Math.round((Math.random() - 0.5) * this.shakeMag) }
      : { x: 0, y: 0 };
    const camX = Math.round(this.camX);
    Draw.begin();
    // Portada y menús: intro dinámica sin luchadores
    if (['title', 'options', 'versus', 'online'].includes(this.screen)) {
      Draw.intro(this.frame, this.introImgs);
      return;
    }
    Draw.background(camX, sh);
    // capas animadas del escenario; Broncano deja su mesa mientras está en pantalla atacando
    const hidden = new Set();
    if (this.assists.some(a => a.sheet === 'broncano' && !a.dead)) hidden.add('broncano');
    if (Draw.stageId) Draw.decor(this.decor[Draw.stageId], camX, sh, this.frame, hidden);
    const fs = [...this.fighters];
    const menuBg = ['select', 'stage', 'load', 'story'].includes(this.screen);
    if (!menuBg) { // en la selección solo se ve el escenario
      for (const f of fs) Draw.shadow(f, camX, sh);
      // el muro y la sombra de lo que va a caer van por detrás de los luchadores
      const behind = this.assists.filter(a => a.kind === 'wall' || (a.kind === 'drop' && a.phase === 'warn'));
      for (const a of behind) Draw.assist(a, camX, sh);
      fs.sort((p, q) => (p.state === 'attack') - (q.state === 'attack'));
      for (const f of fs) Draw.fighter(f, camX, sh);
      for (const a of this.assists) if (!behind.includes(a)) Draw.assist(a, camX, sh);
    }
    for (const p of this.projectiles) Draw.projectile(p, camX, sh);
    if (!menuBg) for (const f of fs) Draw.status(f, camX, sh, this.frame);
    for (const b of this.bubbles) Draw.bubble(b, camX, sh);
    Draw.effects(this.effects, camX, sh);
  },

  loop(t) {
    this.lastLoop = performance.now();
    const dt = Math.min(100, t - this.last);
    this.last = t; this.acc += dt * this.speed;
    let n = 0;
    while (this.acc >= 1000 / 60 && n < 6) {
      if (this.mode === 'online' && this.screen === 'fight') {
        if (!this.netStep()) { this.acc = Math.min(this.acc, 1000 / 30); break; } // falta el botón del rival: espera
      } else this.step();
      this.acc -= 1000 / 60; n++;
    }
    if (n >= 6) this.acc = 0; // equipo muy lento: que no acumule retraso
    this.render();
    // si el equipo no llega a los fotogramas, baja la resolución interna (el dibujo se ve igual, algo menos nítido)
    if (this.screen === 'fight' && !this.paused) {
      this.slowN = (this.slowN || 0) + (dt > 24 ? 1 : -0.5); if (this.slowN < 0) this.slowN = 0;
      if (this.slowN > 45 && Draw.S > 1) { this.slowN = 0; Draw.maxS = Draw.S - 1; Draw.setScale(Draw.maxS); }
    }
    requestAnimationFrame(tt => this.loop(tt));
  },
};

Game.init();
