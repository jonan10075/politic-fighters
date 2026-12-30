// Modo online: dos navegadores conectados directamente (WebRTC). El «servidor de salas» (/api/signal) solo los presenta.
// La pelea va «en lockstep»: cada ordenador manda solo los botones que pulsa en cada fotograma y los dos calculan
// la misma pelea. Para disimular el retardo de la red, tus botones se aplican unos fotogramas después (delay).
const Net = (() => {
  // Servidor de salas junto al juego (ruta relativa): api/signal en Cloudflare (functions/api/signal.js) o en tools/dev_server.py.
  // En un hosting con PHP: window.PF_SIGNAL = 'api/signal.php'
  const API = window.PF_SIGNAL || 'api/signal';
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
  const KEYS = ['left', 'right', 'up', 'down', 'punch', 'kick', 's1', 's2'];
  const pack = o => KEYS.reduce((b, k, i) => b | (o && o[k] ? 1 << i : 0), 0);
  const unpack = b => Object.fromEntries(KEYS.map((k, i) => [k, !!(b & (1 << i))]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let pc = null, ch = null, ws = null, token = 0, dropT = 0;

  const N = {
    role: null, code: null, open: false, status: 'idle', rtt: 0, delay: 3,
    local: new Map(), remote: new Map(), F: 0, sums: new Map(), desync: false,
    onStatus: null, onMsg: null, onInput: null,
  };
  const setStatus = s => { N.status = s; if (N.onStatus) N.onStatus(s); };

  async function post(body) {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'server');
    return j;
  }
  async function get(code) {
    const r = await fetch(API + '?code=' + encodeURIComponent(code), { cache: 'no-store' });
    if (r.status === 404) throw new Error('no-room');
    if (!r.ok) throw new Error('server');
    return r.json();
  }
  // Sin «trickle ICE»: se espera a tener todos los candidatos y se manda una sola oferta/respuesta
  function gathered(p, ms = 3000) {
    return new Promise(res => {
      if (p.iceGatheringState === 'complete') return res();
      const t = setTimeout(res, ms);
      p.addEventListener('icegatheringstatechange', () => { if (p.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
    });
  }
  function wire(c) {
    c.onopen = () => { if (N.open) return; ch = c; N.via = 'directa'; opened(); };
    c.onclose = () => { if (ch === c) dropped(); };
    c.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (err) { return; } handle(m); };
  }
  function opened() { N.open = true; setStatus('connected'); ping(); }
  function dropped() { if (N.open) { N.open = false; setStatus('closed'); } }
  function watch() {
    const p = pc;
    p.onconnectionstatechange = () => {
      if (p !== pc) return;
      const s = p.connectionState; clearTimeout(dropT);
      if (!N.open) { if (s === 'failed') relay(); return; }
      if (N.via !== 'directa') return;
      if (s === 'failed' || s === 'closed') dropped();
      else if (s === 'disconnected') dropT = setTimeout(() => { if (p === pc && p.connectionState !== 'connected') dropped(); }, 7000); // un bache de cobertura no corta la pelea
    };
  }
  // Plan B: si la red no deja la conexión directa, la pelea pasa por el puente del servidor del juego
  function relay() {
    if (N.open || ws || !N.code || !N.role) return;
    const my = token, w = ws = new WebSocket(new URL(`api/relay?code=${N.code}&role=${N.role}`, location.href).href.replace(/^http/, 'ws'));
    w.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.t !== 'relay') { handle(m); return; }
      if (N.open || my !== token) return;
      ch = w; N.via = 'puente'; opened();
    };
    w.onclose = () => {
      if (ws === w) ws = null;
      if (ch === w) dropped();
      else if (my === token && !N.open) setTimeout(() => { if (my === token) relay(); }, 1500);
    };
  }
  function handle(m) {
    if (m.t === 'i') { for (const [f, b] of m.l) if (!N.remote.has(f)) N.remote.set(f, b); if (N.onInput) N.onInput(); return; }
    if (m.t === 'ping') { send({ t: 'pong', at: m.at }); return; }
    if (m.t === 'pong') { N.rtt = performance.now() - m.at; return; }
    if (m.t === 'sum') { const mine = N.sums.get(m.f); if (mine !== undefined && mine !== m.h) N.desync = true; else N.sums.set('r' + m.f, m.h); return; }
    if (N.onMsg) N.onMsg(m);
  }
  function send(m) { if (ch && (ch.readyState === 'open' || ch.readyState === 1)) ch.send(JSON.stringify(m)); }
  function ping() { if (!N.open) return; send({ t: 'ping', at: performance.now() }); setTimeout(ping, 2000); }

  async function host() {
    close(); const my = ++token; N.role = 'host'; setStatus('creating');
    const r = await post({ op: 'create' });
    N.code = r.code;
    pc = new RTCPeerConnection({ iceServers: ICE }); watch();
    wire(pc.createDataChannel('pf', { ordered: true }));
    await pc.setLocalDescription(await pc.createOffer());
    await gathered(pc);
    await post({ op: 'offer', code: N.code, sdp: JSON.stringify(pc.localDescription) });
    setStatus('waiting');
    const t0 = Date.now();
    while (my === token && !N.open && Date.now() - t0 < 30 * 60 * 1000) { // espera la respuesta del invitado
      const st = await get(N.code).catch(() => null);
      if (my !== token) return;
      if (st && st.answer && !pc.currentRemoteDescription) { setStatus('connecting'); setTimeout(() => { if (my === token) relay(); }, 5000); await pc.setRemoteDescription(JSON.parse(st.answer)); }
      await sleep(1000);
    }
  }
  async function join(code) {
    close(); const my = ++token; N.role = 'guest'; N.code = String(code || '').toUpperCase().trim(); setStatus('joining');
    let st = null; const t0 = Date.now();
    while (!(st && st.offer)) {
      st = await get(N.code);
      if (my !== token) return;
      if (!st.offer) { if (Date.now() - t0 > 20000) throw new Error('no-offer'); await sleep(800); }
    }
    pc = new RTCPeerConnection({ iceServers: ICE }); watch();
    pc.ondatachannel = e => wire(e.channel);
    await pc.setRemoteDescription(JSON.parse(st.offer));
    await pc.setLocalDescription(await pc.createAnswer());
    await gathered(pc);
    await post({ op: 'answer', code: N.code, sdp: JSON.stringify(pc.localDescription) });
    setStatus('connecting');
    // si en 5 s no hay conexión directa, por el puente. El que creó la sala puede estar aún en WhatsApp: se le espera 3 min
    setTimeout(() => { if (my === token && !N.open) { relay(); setTimeout(() => { if (my === token && !N.open) setStatus('waithost'); }, 6000); } }, 5000);
    setTimeout(() => { if (my === token && !N.open) { close(); setStatus('failed'); } }, 180000);
  }
  function close() {
    token++; clearTimeout(dropT); N.open = false;
    try { if (ws) ws.close(); } catch (e) { /* ya cerrado */ }
    try { if (ch) ch.close(); } catch (e) { /* ya cerrado */ }
    try { if (pc) pc.close(); } catch (e) { /* ya cerrado */ }
    pc = ch = ws = null; N.open = false; N.role = null; N.code = null; N.status = 'idle';
    resetMatch();
  }
  // Empieza una pelea: los primeros fotogramas van sin botones en los dos lados
  function resetMatch(delay) {
    if (delay) N.delay = delay;
    N.local = new Map(); N.remote = new Map(); N.sums = new Map(); N.F = 0; N.desync = false;
    for (let f = 0; f < N.delay; f++) { N.local.set(f, 0); N.remote.set(f, 0); }
  }
  // Un fotograma de pelea: apunta y manda tu botón para F + delay; si ya está el del rival para F, devuelve [jugador 1, jugador 2]
  function frameInputs(readLocal) {
    const F = N.F, tgt = F + N.delay;
    if (!N.local.has(tgt)) { N.local.set(tgt, pack(readLocal())); send({ t: 'i', l: [[tgt, N.local.get(tgt)]] }); }
    if (!N.remote.has(F)) return null;
    const mine = unpack(N.local.get(F)), theirs = unpack(N.remote.get(F));
    N.local.delete(F - 240); N.remote.delete(F - 240);
    N.F++;
    return N.role === 'host' ? [mine, theirs] : [theirs, mine];
  }
  // Comprobación de que los dos ven la misma pelea (cada 2 s)
  function checksum(f, h) {
    N.sums.set(f, h);
    const theirs = N.sums.get('r' + f);
    if (theirs !== undefined && theirs !== h) N.desync = true;
    send({ t: 'sum', f, h });
  }
  // Azar con semilla: igual en los dos ordenadores durante la pelea
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  return Object.assign(N, { host, join, close, send, resetMatch, frameInputs, checksum, rng });
})();
