// Cloudflare Pages Function: servidor de salas del modo online (misma API que tools/dev_server.py y api/signal.php).
// Solo presenta a los dos navegadores; la pelea va directa entre ellos (WebRTC).
// Necesita una base de datos D1 enlazada con el nombre DB (ver DESPLIEGUE.md). La tabla se crea sola.
const TTL = 1800;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sin I ni O
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const init = db => db.prepare('CREATE TABLE IF NOT EXISTS salas (code TEXT PRIMARY KEY, offer TEXT, answer TEXT, t INTEGER)').run();

export async function onRequestGet({ request, env }) {
  const code = (new URL(request.url).searchParams.get('code') || '').toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) return json({ error: 'no-room' }, 404);
  await init(env.DB);
  const r = await env.DB.prepare('SELECT offer, answer, t FROM salas WHERE code = ?').bind(code).first();
  if (!r || Date.now() / 1000 - r.t > TTL) return json({ error: 'no-room' }, 404);
  return json({ offer: r.offer, answer: r.answer });
}

export async function onRequestPost({ request, env }) {
  let req;
  try { req = await request.json(); } catch (e) { return json({ error: 'bad-json' }, 400); }
  await init(env.DB);
  const now = Math.floor(Date.now() / 1000);
  if (req.op === 'create') {
    await env.DB.prepare('DELETE FROM salas WHERE t < ?').bind(now - TTL).run();
    for (let i = 0; i < 20; i++) {
      let code = '';
      for (let k = 0; k < 4; k++) code += LETTERS[crypto.getRandomValues(new Uint32Array(1))[0] % LETTERS.length];
      const r = await env.DB.prepare('INSERT OR IGNORE INTO salas (code, t) VALUES (?, ?)').bind(code, now).run();
      if (r.meta.changes) return json({ code });
    }
    return json({ error: 'full' }, 503);
  }
  if (req.op === 'offer' || req.op === 'answer') {
    const code = String(req.code || '').toUpperCase();
    if (!/^[A-Z]{4}$/.test(code) || typeof req.sdp !== 'string' || req.sdp.length > 60000) return json({ error: 'bad-op' }, 400);
    const col = req.op === 'offer' ? 'offer' : 'answer';
    const r = await env.DB.prepare(`UPDATE salas SET ${col} = ? WHERE code = ?`).bind(req.sdp, code).run();
    return r.meta.changes ? json({ ok: true }) : json({ error: 'no-room' }, 404);
  }
  return json({ error: 'bad-op' }, 400);
}
