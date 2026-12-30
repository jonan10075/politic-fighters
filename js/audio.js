// Efectos de sonido sintetizados con WebAudio (no necesita archivos).
const SFX = (() => {
  let ctx = null, master = null, noiseBuf = null;

  // iPhone y iPad: en modo silencio, Safari calla el Web Audio (música y golpes), aunque deja sonar los vídeos.
  // Se arregla de dos maneras a la vez: pidiendo sesión de «reproducción» y con un <audio> mudo en bucle, que
  // pone la página en esa misma categoría en los iOS que no tienen audioSession.
  let mute = null;
  const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  function silentWav() { // medio segundo de silencio: WAV de 8 bits a 8 kHz
    const n = 4000, u32 = v => String.fromCharCode(v & 255, v >> 8 & 255, v >> 16 & 255, v >> 24 & 255), u16 = v => String.fromCharCode(v & 255, v >> 8);
    return 'data:audio/wav;base64,' + btoa('RIFF' + u32(36 + n) + 'WAVEfmt ' + u32(16) + u16(1) + u16(1) + u32(8000) + u32(8000) + u16(1) + u16(8) + 'data' + u32(n) + '\x80'.repeat(n));
  }
  function iosPlayback() {
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) { /* no disponible */ }
    if (!isIOS()) return;
    if (!mute) {
      mute = document.createElement('audio');
      mute.setAttribute('playsinline', ''); mute.setAttribute('x-webkit-airplay', 'deny'); mute.disableRemotePlayback = true;
      mute.loop = true; mute.preload = 'auto'; mute.src = silentWav();
    }
    if (mute.paused) { const r = mute.play(); if (r && r.catch) r.catch(() => {}); } // si este toque no vale, lo intenta el siguiente
  }

  function unlock() {
    iosPlayback();
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.45;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running' && ctx.state !== 'closed') { const r = ctx.resume(); if (r && r.catch) r.catch(() => {}); } // también «interrupted» (iPhone, tras una llamada)
  }

  function tone(type, f0, f1, dur, vol, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, freq, q = 1, type = 'bandpass', delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }

  return {
    unlock,
    // la página pasa a segundo plano o vuelve
    background(off) { if (off && mute) mute.pause(); if (ctx && ctx.state !== 'closed') { const r = off ? ctx.suspend() : ctx.resume(); if (r && r.catch) r.catch(() => {}); } },
    getCtx() { return ctx && ctx.state !== 'closed' ? ctx : null; },
    iosState() { return { audio: mute && !mute.paused, dur: mute && mute.duration, sesion: navigator.audioSession && navigator.audioSession.type }; },
    running() { return !!ctx && ctx.state === 'running'; },
    whoosh() { noise(0.12, 0.25, 1800, 0.8); },
    hit(strength = 1) {
      tone('sine', 160 * strength + 60, 40, 0.18, 0.7);
      noise(0.09, 0.5 * strength, 900, 0.7);
      tone('square', 90, 30, 0.08, 0.15);
    },
    block() { tone('square', 900, 500, 0.05, 0.18); noise(0.05, 0.25, 4000, 2); },
    jump() { tone('triangle', 220, 440, 0.12, 0.12); },
    land() { noise(0.08, 0.2, 300, 0.6, 'lowpass'); },
    fall() { tone('sine', 120, 35, 0.35, 0.8); noise(0.25, 0.45, 260, 0.5, 'lowpass'); },
    special() { tone('sawtooth', 300, 900, 0.22, 0.12); noise(0.2, 0.2, 2500, 1.2); },
    ko() {
      tone('sawtooth', 600, 60, 1.2, 0.25);
      tone('sine', 200, 30, 0.9, 0.7);
      noise(0.6, 0.4, 400, 0.4, 'lowpass');
    },
    beep(hi) { tone('square', hi ? 1320 : 880, hi ? 1320 : 880, 0.12, 0.12); },
    select() { tone('square', 660, 990, 0.08, 0.1); },
    confirm() { tone('square', 523, 523, 0.08, 0.12); tone('square', 784, 784, 0.12, 0.12, 0.08); },
  };
})();

for (const ev of ['pointerdown', 'mousedown', 'touchend', 'click', 'keydown']) window.addEventListener(ev, () => SFX.unlock(), true);

// ---------- Música (Web Audio: bucle sin cortes). Cada pista va en su .js y se carga la primera vez que hace falta ----------
const Music = (() => {
  const VOL = 0.5;
  let gain = null, cur = null, curName = null, buffers = {}, loading = {};
  let muted = localStorage.getItem('pf-music') === 'off', ducked = false;

  function ensure() {
    const ctx = SFX.getCtx();
    if (!ctx || ctx.state !== 'running') return null;
    if (!gain) { gain = ctx.createGain(); gain.gain.value = muted ? 0 : VOL; gain.connect(ctx.destination); }
    return ctx;
  }
  function decode(name, ctx) {
    if (buffers[name]) return Promise.resolve(buffers[name]);
    if (loading[name]) return loading[name];
    const d = window.MUSIC && MUSIC[name];
    if (!d) return Promise.resolve(null);
    const bin = atob(d.data), arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    loading[name] = ctx.decodeAudioData(arr.buffer).then(b => { delete loading[name]; return (buffers[name] = b); }, () => { delete loading[name]; return null; });
    return loading[name];
  }
  // Pide el archivo de la pista: escenarios en esc_<id>.js, el resto en t_<nombre>.js
  const asked = {};
  function request(name) {
    if (asked[name]) return;
    asked[name] = true;
    const s = document.createElement('script');
    s.src = `art/musica/${name.startsWith('esc_') ? name : 't_' + name}.js?v=${window.ASSET_V || 1}`;
    s.onerror = () => { s.remove(); setTimeout(() => { asked[name] = false; }, 5000); };
    document.body.appendChild(s);
  }
  function stop() {
    if (cur) { try { cur.onended = null; cur.stop(); } catch (e) { /* ya parada */ } }
    cur = null;
  }
  // Se puede llamar en cada fotograma: solo cambia cuando el juego pide otra pieza
  let want = null;
  function play(name) {
    if (name === want) return;
    const ctx = ensure();
    if (!ctx || (muted && !(window.MUSIC && MUSIC[name]))) return; // sin música, ni se descarga
    if (name && !(window.MUSIC && MUSIC[name])) { request(name); return; } // aún no ha llegado
    want = name;
    start(name, ctx);
  }
  function start(name, ctx) {
    curName = name;
    if (!name) { stop(); return; }
    if (!(window.MUSIC && MUSIC[name])) { request(name); setTimeout(() => { if (curName === name) start(name, ctx); }, 400); return; }
    decode(name, ctx).then(buf => {
      if (curName !== name || !buf) return;
      stop();
      const d = MUSIC[name], src = ctx.createBufferSource();
      src.buffer = buf;
      if (d.loop) { src.loop = true; src.loopStart = d.loopStart || 0; src.loopEnd = Math.min(d.len, buf.duration); }
      src.connect(gain);
      src.start();
      cur = src;
      // descomprimida, cada pista ocupa unos 40 MB: solo se guardan la portada y la que suena
      for (const k in buffers) if (k !== name && k !== 'portada' && k !== 'victoria') delete buffers[k];
      src.onended = () => { if (cur === src) { cur = null; if (d.next) start(d.next, ctx); } };
    });
  }
  function setVol() { if (gain) gain.gain.value = muted ? 0 : (ducked ? VOL * 0.35 : VOL); }
  return {
    play, stop,
    toggle() { muted = !muted; localStorage.setItem('pf-music', muted ? 'off' : 'on'); setVol(); return !muted; },
    duck(on) { if (on !== ducked) { ducked = on; setVol(); } },
    get muted() { return muted; },
    get now() { return cur && curName; },
  };
})();

// ---------- Voces del presentador (ElevenLabs; se añaden en art/voz/voces.js cuando estén aprobadas) ----------
const Voice = (() => {
  const buffers = {};
  return {
    say(name) {
      const d = window.VOICES && VOICES[name];
      const ctx = SFX.getCtx();
      if (!d || !ctx || ctx.state !== 'running') return;
      const go = buf => { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination); s.start(); };
      if (buffers[name]) return go(buffers[name]);
      const bin = atob(d), arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      ctx.decodeAudioData(arr.buffer).then(b => { buffers[name] = b; go(b); });
    },
  };
})();
