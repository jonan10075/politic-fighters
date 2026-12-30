// Motor de lucha con sprites: estados, físicas propias, golpes por fotograma y dibujo.
const VW = 640, VH = 360, GROUND = 336, STAGE_W = 1024;
const GRAV = 0.55;
const hasF = (s, ch) => !!(s && s.flag && s.flag.indexOf(ch) >= 0);
const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

// Imagen ligera (.webp) y, si no está, la original. Reintenta por si falla la cobertura; si no hay manera, null.
function loadImg(base, ext, tries = 4) {
  return new Promise(res => {
    let n = 0;
    const go = () => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => { if (++n >= tries) { console.error('No se pudo cargar', base); res(null); } else setTimeout(go, n * 400); };
      im.src = `${base}.${n % 2 ? ext : 'webp'}?v=${window.ASSET_V || 1}`;
    };
    go();
  });
}
// Safari antiguo no tiene roundRect
if (window.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
  };
}

// Dos botones de especial: △ (s1) y □ (s2). Cada toque saca el siguiente de su lista: así se ven todos sin combinaciones
const SLOT = { s1: ['n', 'd'], s2: ['f', 'b'] };

// ---------- Hojas de sprites ----------
// Las hojas se cargan solo cuando hacen falta para una pelea y se sueltan al acabar: todas a la vez ocupan
// cientos de MB de memoria y un móvil cierra la página.
const Sheets = {
  img: {}, white: {}, wait: {},
  load(ids) {
    return Promise.all(ids.map(id => {
      if (this.img[id]) return true;
      return this.wait[id] || (this.wait[id] = loadImg(`art/${id}/${id}`, 'png').then(im => {
        delete this.wait[id];
        if (!im) return false;
        this.img[id] = im;
        if (typeof FIGHTERS !== 'undefined' && FIGHTERS[id]) this.white[id] = this.tint(im, '#ffffff');
        return true;
      }));
    })).then(r => r.every(Boolean));
  },
  // suelta las hojas que no están en la lista
  keep(ids) {
    for (const id of Object.keys(this.img)) {
      if (ids.includes(id)) continue;
      delete this.img[id];
      const c = this.white[id];
      if (c) { c.width = c.height = 0; delete this.white[id]; } // iOS no libera el lienzo hasta que mide 0
    }
  },
  // copia en blanco de la hoja para el destello al recibir un golpe (no lee píxeles: vale con file://)
  tint(im, col) {
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
    return c;
  },
  anim(sheet, anim) { const s = window.SPRITES && SPRITES[sheet]; return s && s.animations[anim]; },
};

// ---------- Luchador ----------
class Fighter {
  constructor(def, idx) {
    this.def = def; this.idx = idx; this.wins = 0;
    this.spr = SPRITES[def.sprite];
    this.reset(STAGE_W / 2 + (idx ? 110 : -110), idx ? -1 : 1);
  }

  reset(x, facing) {
    Object.assign(this, {
      x, y: 0, vx: 0, vy: 0, facing, hp: this.def.maxHp, state: 'idle', st: 0,
      move: null, moveKey: null, moveF: 0, stun: 0, stunTotal: 1, walkPhase: 0, flash: 0, pushV: 0,
      airUsed: false, hitDone: false, buf: { punch: 0, kick: 0, s1: 0, s2: 0, sp: 0 }, turn: { s1: 0, s2: 0 }, prevBtn: {}, hold: {},
      combo: 0, lowBlock: false, ko: false, holdBack: false, holdDown: false, jumpVx: 0,
      cool: {}, silenced: 0, confused: 0, buff: 0, buffScale: 1, buffDmg: 1, stunKind: null,
    });
  }

  setState(s) { this.state = s; this.st = 0; }
  scale() { return this.buff > 0 ? this.buffScale : 1; }
  canAct() { return this.state === 'idle' || this.state === 'walk' || this.state === 'crouch'; }
  vulnerable() {
    if (this.ko || ['down', 'getup', 'airHit', 'win'].includes(this.state)) return false;
    return !(this.state === 'attack' && hasF(this.step(), 'I'));
  }
  canBlockNow() { return this.y <= 0 && ['idle', 'walk', 'crouch', 'block', 'land'].includes(this.state); }
  isLow() {
    return this.state === 'crouch' || (this.state === 'attack' && this.move && this.move.crouch) ||
      (this.state === 'block' && this.lowBlock);
  }

  feed(inp) {
    if (inp.sp && this.prevBtn.sp !== inp.sp) { this.buf.sp = 18; this.wantSp = inp.sp; } // la CPU elige el especial concreto
    this.prevBtn.sp = inp.sp;
    for (const k of ['punch', 'kick', 's1', 's2']) {
      // los especiales se recuerdan un poco más: salen aunque se pulse aún saltando o encajando un golpe
      if (inp[k] && !this.prevBtn[k]) this.buf[k] = k[0] === 's' ? 18 : 8;
      this.prevBtn[k] = inp[k];
    }
    this.hold = inp;
  }

  // Lanza el especial del botón pulsado, sin combinaciones ni direcciones
  trySpecial(game) {
    const go = k => { this.buf.s1 = this.buf.s2 = this.buf.sp = 0; this.startMove('sp_' + k, game); return true; };
    if (this.buf.sp && this.canSpecial(game, this.wantSp)) return go(this.wantSp);
    for (const s in SLOT) {
      if (!this.buf[s]) continue;
      const k = this.nextSpecial(s, game) || this.nextSpecial(s === 's1' ? 's2' : 's1', game);
      if (!k) continue;
      if (SLOT[s].includes(k)) this.turn[s] = (SLOT[s].indexOf(k) + 1) % SLOT[s].length;
      return go(k);
    }
    return false;
  }

  update(opp, game) {
    let inp = this.hold || {};
    if (this.confused > 0) { this.confused--; inp = Object.assign({}, inp, { left: inp.right, right: inp.left }); }
    if (this.silenced > 0) this.silenced--;
    if (this.buff > 0) this.buff--;
    this.inp = inp;
    this.st++;
    if (this.flash > 0) this.flash--;
    const fwd = this.facing > 0 ? inp.right : inp.left;
    const back = this.facing > 0 ? inp.left : inp.right;
    this.holdBack = !!back && !fwd;
    this.holdDown = !!inp.down;

    if (this.y <= 0 && this.canAct()) {
      const d = opp.x - this.x;
      if (Math.abs(d) > 4) this.facing = d > 0 ? 1 : -1;
    }

    switch (this.state) {
      case 'idle': case 'walk': case 'crouch': this.neutral(inp, fwd, back, game); break;
      case 'prejump':
        if (this.st >= 3) { this.vy = this.def.jumpV; this.vx = this.jumpVx; this.y = 0.01; this.setState('jump'); }
        break;
      case 'jump': this.air(game); break;
      case 'attack': this.attack(game); break;
      case 'block': case 'hit':
        if (--this.stun <= 0) this.setState(this.holdDown ? 'crouch' : 'idle');
        break;
      case 'stun': if (--this.stun <= 0) { this.stunKind = null; this.setState('idle'); } break;
      case 'airHit': this.airHit(game); break;
      case 'down': if (!this.ko && this.st > 40) this.setState('getup'); break;
      case 'getup': if (this.st >= this.animLen('getup') * 6) this.setState('idle'); break;
      case 'land': if (this.st > 5) this.setState(this.holdDown ? 'crouch' : 'idle'); break;
    }
    for (const k in this.buf) if (this.buf[k] > 0) this.buf[k]--;

    this.x += this.vx + this.pushV;
    this.pushV *= 0.8;
    if (Math.abs(this.pushV) < 0.1) this.pushV = 0;
  }

  neutral(inp, fwd, back, game) {
    this.vx = 0;
    if (inp.up) {
      this.jumpVx = fwd ? this.def.jumpX * this.facing : back ? -this.def.jumpX * this.facing : 0;
      this.airUsed = false;
      this.setState('prejump'); SFX.jump();
      return;
    }
    if (this.trySpecial(game)) return;
    if (this.buf.punch) { this.buf.punch = 0; return this.startMove(inp.down ? 'lowKick' : 'punch', game); }
    if (this.buf.kick) { this.buf.kick = 0; return this.startMove(inp.down ? 'lowKick' : 'kick', game); }
    if (inp.down) { if (this.state !== 'crouch') this.setState('crouch'); return; }
    if (fwd) {
      this.vx = this.def.walkF * this.facing; this.walkPhase += 1;
      if (this.state !== 'walk') this.setState('walk');
    } else if (back) {
      this.vx = -this.def.walkB * this.facing; this.walkPhase -= 1;
      if (this.state !== 'walk') this.setState('walk');
    } else if (this.state !== 'idle') this.setState('idle');
  }

  // El especial que toca en ese botón; si aún se está recargando, el otro del mismo botón
  nextSpecial(s, game) {
    const L = SLOT[s], t = this.turn[s];
    return [L[t], L[1 - t]].find(k => this.canSpecial(game, k)) || null;
  }

  canSpecial(game, k = 'n') {
    const sp = this.def.specials[k];
    if (!sp || this.silenced > 0 || !this.spr.animations[sp.anim]) return false;
    if (game.frame < (this.cool[k] || 0)) return false;
    const P = sp.proj;
    if (P) {
      if (!P.text && !Sheets.anim(P.sheet, P.anim)) return false;
      if (game.projectiles.some(p => p.owner === this)) return false;
    }
    if (sp.assist) {
      if (!Sheets.anim(sp.assist.sheet, sp.assist.anim || 'assist')) return false;
      if (game.assists.some(a => a.owner === this && a.kind !== 'boom')) return false;
    }
    return true;
  }

  moveDef(key) { return key.startsWith('sp_') ? this.def.specials[key.slice(3)] : this.def.moves[key]; }

  startMove(key, game) {
    const m = this.moveDef(key);
    this.move = m; this.moveKey = key; this.moveF = 0; this.hitDone = false;
    this.setState('attack');
    if (!m.air) this.vx = 0;
    if (key.startsWith('sp_')) {
      SFX.special();
      if (game) {
        if (m.cooldown) this.cool[key.slice(3)] = game.frame + m.cooldown;
        if (m.shout) game.shout(this, m.shout);
        if (m.after) game.later(m.after.delay || 40, () => { if (!this.ko) game.shout(this, m.after.text); });
      }
    }
  }

  air(game) {
    if ((this.buf.kick || this.buf.punch) && !this.airUsed) {
      this.buf.kick = this.buf.punch = 0; this.airUsed = true;
      this.startMove('airKick', game);
      return;
    }
    this.fall(game);
  }

  fall(game) {
    this.vy -= GRAV; this.y += this.vy;
    if (this.y <= 0) {
      this.y = 0; this.vy = 0; this.vx = 0; this.move = null;
      this.setState('land'); SFX.land(); game.dust(this.x);
    }
  }

  step() {
    const m = this.move;
    if (!m) return null;
    for (const s of m.steps) if (this.moveF < s.t0 + s.dur) return s;
    return m.steps[m.steps.length - 1];
  }

  attack(game) {
    const m = this.move;
    this.moveF++;
    const s = this.step();
    const fresh = s && s.t0 === this.moveF - 1;
    if (fresh && /[AC]/.test(s.flag) && s === m.steps.find(q => /[AC]/.test(q.flag))) SFX.whoosh();
    if (m.air) {
      this.vy -= GRAV; this.y += this.vy;
      if (this.y <= 0) {
        this.y = 0; this.vy = 0; this.vx = 0; this.move = null;
        this.setState('land'); SFX.land(); game.dust(this.x); return;
      }
      if (this.moveF >= m.total) { this.move = null; this.state = 'jump'; this.st = 0; }
      return;
    }
    // Impulso hacia arriba (gancho que sube)
    if (fresh && hasF(s, 'U')) { this.vy = m.rise || 10; this.vx = (m.riseX || 0) * this.facing; this.y = 0.01; }
    if (this.y > 0) {
      this.vy -= GRAV; this.y += this.vy;
      if (this.y <= 0) { this.y = 0; this.vy = 0; this.vx = 0; SFX.land(); game.dust(this.x); }
    }
    // Combo: un golpe normal que ha conectado se encadena con un especial; y el puño, con la patada
    // (también repitiendo puño: machacar un solo botón ya hace puño → patada)
    if (this.hitDone && !m.air && !this.moveKey.startsWith('sp_') && this.moveF < m.total - 2) {
      if (this.trySpecial(game)) return;
      if (this.moveKey === 'punch' && (this.buf.kick || this.buf.punch)) { this.buf.kick = this.buf.punch = 0; return this.startMove(this.holdDown ? 'lowKick' : 'kick', game); }
    }
    if (fresh && hasF(s, 'S')) game.spawnProjectile(this, m);
    if (fresh && hasF(s, 'B')) game.spawnAssist(this, m);
    if (fresh && hasF(s, 'E')) game.applyEffect(this, m);
    if (m.speed) {
      if (s && (hasF(s, 'C') || hasF(s, 'M')) && !this.hitDone) {
        this.vx = m.speed * this.facing;
        if (this.moveF % 2 === 0) game.speedLine(this);
      } else if (this.y <= 0) this.vx *= 0.75;
    }
    if (this.moveF >= m.total) {
      this.move = null;
      if (this.y > 0) { this.state = 'jump'; this.st = 0; this.airUsed = true; return; }
      this.vx = 0;
      this.setState(m.crouch && this.holdDown ? 'crouch' : 'idle');
    }
  }

  // tras conectar una carga, salta a la parte final del movimiento
  skipToRecovery() {
    const m = this.move;
    if (!m) return;
    let lastActive = 0;
    m.steps.forEach(s => { if (/[ACM]/.test(s.flag)) lastActive = s.t0 + s.dur; });
    this.moveF = Math.max(this.moveF, lastActive);
  }

  airHit(game) {
    this.vy -= GRAV * 0.9; this.y += this.vy;
    if (this.y <= 0 && this.vy < 0) {
      this.y = 0; this.vy = 0; this.vx = 0;
      this.setState('down'); SFX.fall(); game.dust(this.x); game.shake(4, 10);
    }
  }

  // ---------- Fotograma a dibujar según el estado ----------
  animLen(a) { const an = this.spr.animations[a]; return an ? an.frames.length : 1; }
  frame() {
    const A = this.spr.animations;
    let anim = 'idle', i = 0;
    const n = a => A[a].frames.length;
    switch (this.state) {
      case 'idle': case 'intro': anim = 'idle'; i = Math.floor(this.st / 8) % n('idle'); break;
      case 'stun': anim = 'idle'; i = Math.floor(this.st / 4) % n('idle'); break;
      case 'walk': anim = 'walk'; i = ((Math.floor(this.walkPhase / 5) % n('walk')) + n('walk')) % n('walk'); break;
      case 'crouch': anim = 'crouch'; i = Math.min(n('crouch') - 1, 1 + Math.floor(this.st / 2)); break;
      case 'block':
        if (this.lowBlock) { anim = 'crouch'; i = n('crouch') - 1; }
        else { anim = 'block'; i = Math.min(n('block') - 1, 1 + Math.floor(this.st / 2)); }
        break;
      case 'prejump': anim = 'jump'; i = 0; break;
      case 'jump': anim = 'jump'; i = this.vy > 6 ? 1 : this.vy > 1.5 ? 2 : this.vy > -2.5 ? 3 : 4; break;
      case 'land': anim = 'jump'; i = n('jump') - 1; break;
      case 'attack': {
        const s = this.step();
        anim = (s && s.anim) || this.move.anim; i = s ? s.fr : 0;
        if (!A[anim] && s && s.anim) { anim = this.move.anim; i = Math.min(i, 5); } // sin caballo: embestida a pie
        break;
      }
      case 'hit': anim = 'hit'; i = Math.min(n('hit') - 1, Math.floor((this.st / Math.max(1, this.stunTotal)) * n('hit'))); break;
      case 'airHit': anim = 'knockdown'; i = this.st < 5 ? 0 : this.vy > 0 ? 1 : 2; break;
      case 'down': anim = 'knockdown'; i = this.st < 6 ? 3 : this.st < 12 ? 4 : 5; break;
      case 'getup': anim = 'getup'; i = Math.min(n('getup') - 1, Math.floor(this.st / 6)); break;
      case 'win': {
        const k = n('win');
        anim = 'win'; i = this.st < 9 * k ? Math.floor(this.st / 9) : k - 2 + (Math.floor(this.st / 12) % 2);
        break;
      }
    }
    if (!A[anim]) anim = 'idle';
    const fr = A[anim].frames;
    return fr[Math.max(0, Math.min(fr.length - 1, i))];
  }

  hurtbox() {
    const f = this.frame(), s = this.def.hurtShrink, k = this.scale();
    const l = -f.ax * k, r = (f.w - f.ax) * k, w = r - l;
    const a = this.x + this.facing * (l + w * s), b = this.x + this.facing * (r - w * s);
    return { x1: Math.min(a, b), x2: Math.max(a, b), y1: this.y, y2: this.y + f.h * 0.95 * k };
  }

  // Zona de golpe: la franja más adelantada del dibujo (puño o pie) en los fotogramas activos
  hitbox() {
    if (this.state !== 'attack' || this.hitDone) return null;
    const s = this.step();
    if (!s || !/[AC]/.test(s.flag)) return null;
    const f = this.frame();
    if (!f.front) return null;
    const k = this.scale();
    const [fx1, fx2, fy1, fy2] = f.front.map(v => v * k);
    const a = this.x + this.facing * fx1, b = this.x + this.facing * fx2;
    const x1 = Math.min(a, b) - 2, x2 = Math.max(a, b) + 2;
    const y1 = this.y + fy1 - 2, y2 = this.y + fy2 + 2;
    return { x1, x2, y1, y2, cx: this.facing > 0 ? x2 - 6 : x1 + 6, cy: (y1 + y2) / 2 };
  }
}

// ---------- Dibujo ----------
const Draw = {
  init(canvas, stageImg) {
    this.canvas = canvas;
    this.S = 1; this.maxS = 3;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.stage = stageImg;
  },
  // Resolución interna: el juego sigue pensando en 640×360, pero se pinta a S veces más píxeles
  // para que los escenarios en 2K se vean nítidos. Los sprites se amplían sin suavizar (píxel limpio).
  setScale(S) {
    S = Math.min(S, this.maxS);
    if (S === this.S) return;
    this.S = S;
    this.canvas.width = VW * S; this.canvas.height = VH * S;
  },
  begin() {
    const g = this.ctx;
    g.setTransform(this.S, 0, 0, this.S, 0, 0);
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, VW, VH);
  },
  background(camX, sh) {
    const g = this.ctx;
    if (this.stage && this.stage.complete && this.stage.naturalWidth) {
      // el escenario puede venir a cualquier resolución (1024×360 o en HD): siempre ocupa STAGE_W×VH
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(this.stage, -camX + sh.x, sh.y, STAGE_W, VH);
      g.imageSmoothingEnabled = false;
    } else { g.fillStyle = '#2a2440'; g.fillRect(0, 0, VW, VH); }
  },
  // Fondo de la portada y los menús, tipo arcade de lucha y sin personajes: escenarios que pasan rápido
  // en rojo oscuro, líneas de velocidad, chispas y un fogonazo en cada corte.
  intro(frame, imgs) {
    const g = this.ctx, CUT = 150, n = imgs.length;
    const k = Math.floor(frame / CUT), t = (frame % CUT) / CUT;
    g.fillStyle = '#0a0306'; g.fillRect(0, 0, VW, VH);
    const im = n ? imgs[k % n] : null;
    if (im && im.complete && im.naturalWidth) {
      // barrido lateral con zum: cada corte va en sentido contrario
      const z = 1.12 + 0.1 * t, w = VH * z * (STAGE_W / VH), h = VH * z;
      const dir = k % 2 ? 1 : -1, span = w - VW;
      const x = -span / 2 - dir * span * (t - 0.5) * 0.9;
      g.save();
      g.globalAlpha = 0.55;
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(im, x, (VH - h) / 2, w, h);
      g.restore();
    }
    // virado a rojo fuego
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = '#b8241c'; g.fillRect(0, 0, VW, VH);
    g.restore();
    // líneas de velocidad desde el centro
    g.save();
    g.translate(VW / 2, VH * 0.42);
    g.rotate(frame * 0.004);
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * Math.PI * 2 + Math.sin(i * 12.9898) * 0.05;
      const flick = (Math.sin(frame * 0.35 + i * 7.3) + 1) / 2;
      g.globalAlpha = 0.05 + 0.14 * flick;
      g.fillStyle = i % 3 ? '#ffb347' : '#fff3c4';
      g.beginPath();
      g.moveTo(Math.cos(a) * 60, Math.sin(a) * 60);
      g.lineTo(Math.cos(a - 0.025) * 520, Math.sin(a - 0.025) * 520);
      g.lineTo(Math.cos(a + 0.025) * 520, Math.sin(a + 0.025) * 520);
      g.fill();
    }
    g.restore();
    // chispas que suben
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 70; i++) {
      const s = (i * 97.13) % 1, life = 120 + (i * 37) % 140;
      const p = ((frame + i * 53) % life) / life;
      const x = ((i * 211.7) % VW) + Math.sin(frame * 0.03 + i) * 14;
      const y = VH + 10 - p * (VH + 40);
      g.globalAlpha = (1 - p) * 0.9;
      g.fillStyle = s > 0.5 ? '#ffcf5a' : '#ff6a2a';
      const r = 0.8 + s * 1.8;
      g.fillRect(x, y, r, r * 2.2);
    }
    g.restore();
    // franja diagonal que cruza la pantalla de vez en cuando
    const sw = (frame % 240) / 24;
    if (sw < 1) {
      g.save();
      g.globalAlpha = 0.35 * (1 - Math.abs(sw * 2 - 1));
      g.fillStyle = '#fff';
      g.translate(-200 + sw * (VW + 400), 0);
      g.transform(1, 0, -0.5, 1, 0, 0);
      g.fillRect(0, 0, 70, VH); g.fillRect(90, 0, 14, VH);
      g.restore();
    }
    // viñeta
    const v = g.createRadialGradient(VW / 2, VH / 2, VH * 0.35, VW / 2, VH / 2, VW * 0.65);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.75)');
    g.fillStyle = v; g.fillRect(0, 0, VW, VH);
    // fogonazo blanco en cada corte
    const fl = frame % CUT;
    if (fl < 10) { g.fillStyle = `rgba(255,240,220,${0.5 * (1 - fl / 10)})`; g.fillRect(0, 0, VW, VH); }
  },
  // Capas animadas del escenario (presos, Broncano en su mesa...): coordenadas en el espacio del escenario.
  // x = centro, y = borde inferior, h = alto; w opcional (si no, por proporción de la celda).
  decor(layers, camX, sh, frame, hidden) {
    if (!layers) return;
    const g = this.ctx;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    for (const L of layers) {
      const im = L.im;
      if (!im || !im.complete || !im.naturalWidth || (hidden && hidden.has(L.id))) continue;
      const cols = L.cols || 1, rows = L.rows || 1, n = L.frames || 1;
      const cw = im.naturalWidth / cols, ch = im.naturalHeight / rows;
      const i = n > 1 ? Math.floor((frame + (L.phase || 0)) * (L.fps || 6) / 60) % n : 0;
      const w = L.w || L.h * cw / ch;
      const sx = (i % cols) * cw, sy = Math.floor(i / cols) * ch;
      if (!L.vx) { g.drawImage(im, sx, sy, cw, ch, L.x - w / 2 - camX + sh.x, L.y - L.h + sh.y, w, L.h); continue; }
      // gente que pasea: avanza vx px por fotograma y reaparece por el otro lado (x0..x1);
      // la hoja mira a la derecha, así que hacia la izquierda se dibuja en espejo
      const x0 = L.x0 != null ? L.x0 : -80, x1 = L.x1 != null ? L.x1 : STAGE_W + 80, span = x1 - x0;
      const x = x0 + (((L.x - x0 + L.vx * frame) % span) + span) % span;
      g.save();
      g.translate(Math.round(x - camX + sh.x), 0);
      if (L.vx < 0) g.scale(-1, 1);
      g.drawImage(im, sx, sy, cw, ch, -w / 2, L.y - L.h + sh.y, w, L.h);
      g.restore();
    }
    g.imageSmoothingEnabled = false;
  },
  shadow(f, camX, sh) {
    const g = this.ctx, s = Math.max(0.4, 1 - f.y / 160) * f.scale();
    g.fillStyle = 'rgba(20,10,25,0.35)';
    g.beginPath();
    g.ellipse(Math.round(f.x - camX + sh.x), GROUND + 1 + sh.y, 42 * s, 7 * s, 0, 0, Math.PI * 2);
    g.fill();
  },
  fighter(f, camX, sh) {
    const g = this.ctx, fr = f.frame(), k = f.scale();
    const sheet = f.flash > 0 ? Sheets.white[f.def.sprite] : Sheets.img[f.def.sprite];
    if (!sheet) return;
    const jit = f.state === 'stun' ? ((f.st >> 1) % 2 ? 2 : -2) : 0; // tiembla de la risa
    g.save();
    g.translate(Math.round(f.x - camX + sh.x + jit), Math.round(GROUND - f.y + sh.y));
    g.scale(f.facing * k, k);
    g.drawImage(sheet, fr.x, fr.y, fr.w, fr.h, -Math.round(fr.ax), -fr.ay, fr.w, fr.h);
    g.restore();
  },
  // iconos de estado encima de la cabeza (risa, confusión, bloqueado, alzas)
  status(f, camX, sh, frameN) {
    const icons = [];
    if (f.state === 'stun' && f.stunKind === 'laugh') icons.push('😂');
    if (f.confused > 0) icons.push('😵‍💫');
    if (f.silenced > 0) icons.push('🤐');
    if (f.buff > 0) icons.push('👠');
    if (!icons.length) return;
    const g = this.ctx, top = f.hurtbox().y2;
    const bob = Math.round(Math.sin(frameN / 6) * 3);
    g.save();
    g.font = `22px ${EMOJI_FONT}`; g.textAlign = 'center'; g.textBaseline = 'bottom';
    const x0 = Math.round(f.x - camX + sh.x - (icons.length - 1) * 13);
    icons.forEach((ic, i) => g.fillText(ic, x0 + i * 26, Math.round(GROUND - top - 6 + bob + sh.y)));
    g.restore();
  },
  assist(a, camX, sh) {
    if (a.delay > 0) return;
    const g = this.ctx;
    if (a.kind === 'drop' && a.phase === 'warn') { // sombra que avisa de lo que va a caer
      const t = Math.min(1, a.st / 30);
      g.fillStyle = `rgba(10,0,20,${0.15 + 0.3 * t})`;
      g.beginPath(); g.ellipse(Math.round(a.x - camX + sh.x), GROUND + 1 + sh.y, 30 + 40 * t, 5 + 4 * t, 0, 0, Math.PI * 2); g.fill();
      return;
    }
    const an = Sheets.anim(a.sheet, a.anim), sheet = Sheets.img[a.sheet];
    if (!an || !sheet) return;
    const fr = an.frames[Math.max(0, Math.min(an.frames.length - 1, a.fi))];
    if (a.y < 160 && a.kind !== 'boom') {
      g.fillStyle = 'rgba(20,10,25,0.3)';
      g.beginPath(); g.ellipse(Math.round(a.x - camX + sh.x), GROUND + 1 + sh.y, Math.min(60, fr.w * 0.35), 6, 0, 0, Math.PI * 2); g.fill();
    }
    g.save();
    if (a.alpha !== undefined) g.globalAlpha = Math.max(0, a.alpha);
    g.translate(Math.round(a.x - camX + sh.x), Math.round(GROUND - a.y + sh.y));
    g.scale(a.dir, 1);
    g.drawImage(sheet, fr.x, fr.y, fr.w, fr.h, -Math.round(fr.ax), -fr.ay, fr.w, fr.h);
    g.restore();
  },
  bubble(b, camX, sh) {
    const g = this.ctx, pos = b.pos();
    const pop = Math.min(1, b.age / 5);
    g.save();
    g.font = 'bold 13px "Arial Black", Arial, sans-serif';
    const w = Math.ceil(g.measureText(b.text).width) + 16, h = 24;
    let x = Math.round(pos.x - camX + sh.x - w / 2);
    x = Math.max(4, Math.min(VW - w - 4, x));
    const y = Math.max(4, Math.round(GROUND - pos.top - 38 + sh.y - (b.lift || 0)));
    const tx = Math.max(x + 10, Math.min(x + w - 10, Math.round(pos.x - camX + sh.x)));
    g.globalAlpha = pop;
    g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(tx - 6, y + h - 1); g.lineTo(tx, y + h + 9); g.lineTo(tx + 6, y + h - 1); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(tx - 6, y + h); g.lineTo(tx, y + h + 9); g.lineTo(tx + 6, y + h); g.stroke();
    g.fillStyle = '#d0182c'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText(b.text, x + w / 2, y + h / 2 + 1);
    g.restore();
  },
  projectile(p, camX, sh) {
    const g = this.ctx, P = p.P;
    const px = Math.round(p.x - camX + sh.x), py = Math.round(GROUND - p.y + sh.y);
    if (P.text) { // palabra que vuela (Chiquito)
      g.save();
      g.translate(px, py); g.rotate(Math.sin(p.t / 4) * 0.12);
      g.font = 'bold 18px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 4; g.strokeStyle = '#1a0d00'; g.strokeText(p.text, 0, 0);
      g.fillStyle = p.t % 8 < 4 ? '#ffd34d' : '#ff8a1c'; g.fillText(p.text, 0, 0);
      g.restore();
      return;
    }
    const an = Sheets.anim(P.sheet, P.anim), sheet = Sheets.img[P.sheet];
    if (!an || !sheet) return;
    const fr = an.frames[Math.floor(p.t / 4) % an.frames.length];
    g.save();
    g.translate(px, py);
    g.scale(p.dir || Math.sign(p.vx) || 1, 1);
    g.drawImage(sheet, fr.x, fr.y, fr.w, fr.h, -Math.round(fr.ax), -Math.round(fr.ay / 2), fr.w, fr.h);
    g.restore();
  },
  effects(list, camX, sh) {
    const g = this.ctx;
    for (const e of list) {
      const x = Math.round(e.x - camX + sh.x), y = Math.round(GROUND - e.y + sh.y);
      const t = e.age / e.life;
      if (e.type === 'spark') {
        const r = Math.round(6 + t * 22), col = e.block ? '#9fd8ff' : (t < 0.4 ? '#ffffff' : '#ffd34d');
        g.fillStyle = col;
        for (let k = 0; k < 10; k++) {
          const ang = k * Math.PI / 5 + e.rot, len = (k % 2 ? 0.55 : 1) * r;
          for (let s = r * 0.35; s < len; s += 2) g.fillRect(x + Math.round(Math.cos(ang) * s) - 1, y + Math.round(Math.sin(ang) * s) - 1, 2, 2);
        }
        if (t < 0.35) { g.fillStyle = '#fff'; g.fillRect(x - 6, y - 6, 12, 12); }
      } else if (e.type === 'dust') {
        g.fillStyle = `rgba(220,200,180,${0.8 * (1 - t)})`;
        const r = Math.round(4 + t * 22);
        g.fillRect(x - r, y - 4 - Math.round(t * 8), r * 2, 5);
        g.fillRect(x - r - 8, y - 2 - Math.round(t * 4), 7, 3); g.fillRect(x + r + 1, y - 2 - Math.round(t * 4), 7, 3);
      } else if (e.type === 'speed') {
        g.fillStyle = `rgba(255,255,255,${0.75 - t * 0.75})`;
        g.fillRect(x, y, Math.round(26 * (1 - t)) + 6, 2);
      } else if (e.type === 'puff') { // nube de humo (teletransporte)
        g.fillStyle = `rgba(235,235,245,${0.85 * (1 - t)})`;
        for (let k = 0; k < 7; k++) {
          const ang = k * Math.PI * 2 / 7 + e.rot, d = 10 + t * 30, r = Math.round(14 * (1 - t * 0.5));
          g.beginPath(); g.arc(x + Math.cos(ang) * d, y - 70 + Math.sin(ang) * d * 1.4, r, 0, Math.PI * 2); g.fill();
        }
      } else if (e.type === 'sparkle') { // destellos (alzas)
        g.fillStyle = `rgba(255,240,140,${1 - t})`;
        for (let k = 0; k < 8; k++) {
          const ang = k * Math.PI / 4 + e.rot, d = 20 + t * 60;
          const sx = x + Math.round(Math.cos(ang) * d), sy = y - 90 + Math.round(Math.sin(ang) * d);
          g.fillRect(sx - 1, sy - 4, 2, 8); g.fillRect(sx - 4, sy - 1, 8, 2);
        }
      }
    }
  },
};
