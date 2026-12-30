// Politic Fighters · servidor de salas del modo online para el VPS (Node 18+ sin dependencias).
// Misma API que api/signal.php, functions/api/signal.js y tools/dev_server.py:
//   POST /api/signal {"op":"create"}                             → {"code":"ABCD"}
//   POST /api/signal {"op":"offer"|"answer","code":"ABCD","sdp"} → {"ok":true}
//   GET  /api/signal?code=ABCD                                   → {"offer":...,"answer":...}
//   WS   /api/relay?code=ABCD&role=host|guest                    → puente: lo que manda uno le llega al otro
// Presenta a los dos navegadores (WebRTC) y la pelea va directa entre ellos. Si su red no lo permite (muchas redes
// móviles), la pelea pasa por el puente /api/relay: solo son los botones que pulsa cada uno, unos bytes por fotograma.
// Para probar en el ordenador, con el juego incluido:  node servidor/salas.mjs --raiz . --puerto 8765
// Las salas viven en memoria y caducan a los 30 minutos (si se reinicia el servicio, se pierden las salas abiertas).
// Escucha solo en 127.0.0.1; nginx le pasa /api/signal (y /api/signal.php).
import { createServer } from 'node:http';
import { randomInt, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';

const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
const PORT = Number(arg('puerto') || process.env.PORT || 5192);
const RAIZ = arg('raiz') && resolve(arg('raiz'));   // solo en local: en el VPS los archivos los sirve nginx
const HOST = process.env.HOST || '127.0.0.1';
const TTL = 30 * 60 * 1000;
const MAX_SALAS = 5000;
const MAX_CUERPO = 65536;
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sin I ni O
const RUTAS = new Set(['/api/signal', '/api/signal.php']);

const salas = new Map();            // code -> { offer, answer, t }
const peticiones = new Map();       // ip -> { n, desde }  (límite suave por IP)
const LIMITE = 240;                 // peticiones por minuto y IP (el juego consulta la sala cada segundo mientras espera)

const vigente = s => s && Date.now() - s.t <= TTL;

function limpiar() {
  const ahora = Date.now();
  for (const [c, s] of salas) if (ahora - s.t > TTL) salas.delete(c);
  for (const [ip, p] of peticiones) if (ahora - p.desde > 60000) peticiones.delete(ip);
}
setInterval(limpiar, 60000).unref();

function responder(res, obj, status = 200) {
  const cuerpo = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': Buffer.byteLength(cuerpo),
  });
  res.end(cuerpo);
}

function demasiadas(req) {
  const ip = String(req.headers['x-real-ip'] || req.socket.remoteAddress || '');
  const ahora = Date.now();
  let p = peticiones.get(ip);
  if (!p || ahora - p.desde > 60000) { p = { n: 0, desde: ahora }; peticiones.set(ip, p); }
  return ++p.n > LIMITE;
}

function leerCuerpo(req) {
  return new Promise((ok, mal) => {
    let tam = 0; const trozos = [];
    req.on('data', t => { tam += t.length; if (tam > MAX_CUERPO) { mal(new Error('grande')); req.destroy(); } else trozos.push(t); });
    req.on('end', () => ok(Buffer.concat(trozos).toString('utf8')));
    req.on('error', mal);
  });
}

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
async function archivo(url, res) {
  const f = resolve(RAIZ, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!f.startsWith(RAIZ + sep)) return responder(res, { error: 'not-found' }, 404);
  try { const d = await readFile(f); res.writeHead(200, { 'Content-Type': TIPOS[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(d); }
  catch { responder(res, { error: 'not-found' }, 404); }
}

const servidor = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/salud') return responder(res, { ok: true, salas: salas.size });
  if (RAIZ && !url.pathname.startsWith('/api/')) return archivo(url, res);
  if (!RUTAS.has(url.pathname)) return responder(res, { error: 'not-found' }, 404);
  if (demasiadas(req)) return responder(res, { error: 'too-many' }, 429);

  if (req.method === 'GET') {
    const code = (url.searchParams.get('code') || '').toUpperCase();
    const s = /^[A-Z]{4}$/.test(code) ? salas.get(code) : null;
    if (!vigente(s)) return responder(res, { error: 'no-room' }, 404);
    return responder(res, { offer: s.offer, answer: s.answer });
  }
  if (req.method !== 'POST') return responder(res, { error: 'bad-method' }, 405);

  let peticion;
  try { peticion = JSON.parse(await leerCuerpo(req)); } catch { return responder(res, { error: 'bad-json' }, 400); }
  if (!peticion || typeof peticion !== 'object') return responder(res, { error: 'bad-json' }, 400);

  if (peticion.op === 'create') {
    if (salas.size >= MAX_SALAS) limpiar();
    if (salas.size >= MAX_SALAS) return responder(res, { error: 'full' }, 503);
    for (let i = 0; i < 50; i++) {
      let code = '';
      for (let k = 0; k < 4; k++) code += LETRAS[randomInt(LETRAS.length)];
      if (!vigente(salas.get(code))) { salas.set(code, { offer: null, answer: null, t: Date.now() }); return responder(res, { code }); }
    }
    return responder(res, { error: 'full' }, 503);
  }
  if (peticion.op === 'offer' || peticion.op === 'answer') {
    const code = String(peticion.code || '').toUpperCase();
    if (!/^[A-Z]{4}$/.test(code) || typeof peticion.sdp !== 'string' || peticion.sdp.length > 60000) return responder(res, { error: 'bad-op' }, 400);
    const s = salas.get(code);
    if (!vigente(s)) return responder(res, { error: 'no-room' }, 404);
    s[peticion.op] = peticion.sdp; s.t = Date.now();
    return responder(res, { ok: true });
  }
  return responder(res, { error: 'bad-op' }, 400);
});

// ---------- Puente WebSocket (sin dependencias) ----------
// Mensajes de texto pequeños entre los dos jugadores de una sala. Cuando están los dos, a cada uno le llega {"t":"relay"}.
const MAX_MSG = 4096, MAX_PUENTES = 1000;
const puentes = new Map();          // code -> { host, guest }
function trama(texto, op = 1) {
  const d = Buffer.from(texto), n = d.length;
  const c = n < 126 ? Buffer.from([0x80 | op, n]) : Buffer.from([0x80 | op, 126, n >> 8, n & 255]);
  return Buffer.concat([c, d]);
}
const vivo = s => s && !s.destroyed && s.writable;
servidor.on('upgrade', (req, sock) => {
  const fuera = () => { sock.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); };
  sock.on('error', () => sock.destroy());
  let url; try { url = new URL(req.url, 'http://x'); } catch { return fuera(); }
  const code = (url.searchParams.get('code') || '').toUpperCase(), role = url.searchParams.get('role'), clave = req.headers['sec-websocket-key'];
  if (url.pathname !== '/api/relay' || !clave || !['host', 'guest'].includes(role) || !vigente(salas.get(code)) || demasiadas(req)) return fuera();
  if (!puentes.has(code) && puentes.size >= MAX_PUENTES) return fuera();
  const p = puentes.get(code) || {}; puentes.set(code, p);
  if (vivo(p[role])) p[role].destroy();
  p[role] = sock;
  const otro = role === 'host' ? 'guest' : 'host';
  sock.setNoDelay(true); sock.setTimeout(0);
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '
    + createHash('sha1').update(clave + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  if (vivo(p[otro])) { for (const s of [p.host, p.guest]) s.write(trama('{"t":"relay"}')); }
  let buf = Buffer.alloc(0), visto = Date.now();
  const latido = setInterval(() => { if (Date.now() - visto > 45000) sock.destroy(); else if (vivo(sock)) sock.write(trama('', 9)); }, 15000);
  sock.on('data', d => {
    visto = Date.now(); buf = buf.length ? Buffer.concat([buf, d]) : d;
    for (;;) {
      if (buf.length < 2) return;
      const op = buf[0] & 15; let n = buf[1] & 127, o = 2;
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4; }
      if (n > MAX_MSG || !(buf[1] & 128) || !(buf[0] & 128)) { sock.destroy(); return; }   // demasiado grande, sin máscara o fragmentado
      if (buf.length < o + 4 + n) return;
      const m = buf.subarray(o, o + 4), c = Buffer.from(buf.subarray(o + 4, o + 4 + n));
      for (let i = 0; i < n; i++) c[i] ^= m[i & 3];
      buf = buf.subarray(o + 4 + n);
      if (op === 8) { if (vivo(sock)) sock.end(trama('', 8)); return; }
      if (op === 9) sock.write(trama(c, 10));
      else if (op === 1 && vivo(p[otro])) { if (p[otro].writableLength > 1e6) p[otro].destroy(); else p[otro].write(trama(c)); }
    }
  });
  sock.on('end', () => sock.end());
  sock.on('close', () => {
    clearInterval(latido);
    if (p[role] !== sock) return;
    p[role] = null;
    if (vivo(p[otro])) p[otro].end(trama('', 8));    // el otro se entera de que se ha ido
    else if (puentes.get(code) === p) puentes.delete(code);
  });
});

servidor.listen(PORT, HOST, () => console.log(`Salas de Politic Fighters en http://${HOST}:${PORT}/api/signal`));
