// Datos de los luchadores. Los golpes se definen como secuencias de fotogramas del sprite:
// [fotograma, duración en tics de 1/60 s, marcas, animación alternativa].
// Marcas (se pueden combinar, p. ej. 'AI'):
//   A golpea · C carga (avanza y golpea) · M avanza sin golpear · S lanza el proyectil · B llama al ayudante
//   E efecto (risa, confusión, bloqueo, teletransporte, alzas) · U impulso hacia arriba · I invulnerable
// El arranque, la parte activa y la recuperación salen solas de la secuencia.
//
// Especiales (sin combinaciones): n y d salen por turnos con △ · f y b, con □.

// Dos estilos de golpes estándar: 'fast' (arranque más rápido) y 'heavy' (más lento).
const BASE_SEQ = {
  fast: {
    punch: [[0, 1], [1, 2], [2, 2], [3, 3, 'A'], [3, 4], [4, 4], [5, 3]],
    kick: [[0, 1], [1, 3], [2, 3], [3, 2, 'A'], [4, 4, 'A'], [4, 3], [5, 4], [6, 3], [7, 3]],
    lowKick: [[0, 1], [1, 2], [2, 2, 'A'], [3, 4, 'A'], [3, 3], [4, 4], [5, 3]],
  },
  heavy: {
    punch: [[0, 2], [1, 3], [2, 2], [3, 3, 'A'], [3, 4], [4, 4], [5, 4]],
    kick: [[0, 2], [1, 3], [2, 3], [3, 2, 'A'], [4, 4, 'A'], [4, 3], [5, 4], [6, 4], [7, 3]],
    lowKick: [[0, 2], [1, 2], [2, 2, 'A'], [3, 4, 'A'], [3, 3], [4, 4], [5, 4]],
  },
};

// dmg = [puño, patada, patada baja, patada en el aire]
function moveset(style, dmg) {
  const s = BASE_SEQ[style];
  return {
    punch: { name: 'Punch', anim: 'punch', damage: dmg[0], level: 'mid', hitstun: 17, blockstun: 12, push: 6, seq: s.punch },
    kick: { name: 'Kick', anim: 'kick', damage: dmg[1], level: 'mid', hitstun: 20, blockstun: 14, push: 7, seq: s.kick },
    lowKick: { name: 'Low kick', anim: 'lowkick', damage: dmg[2], level: 'low', crouch: true, hitstun: 18, blockstun: 12, push: 6, seq: s.lowKick },
    airKick: { name: 'Air kick', anim: 'jumpkick', damage: dmg[3], level: 'high', air: true, hitstun: 18, blockstun: 12, push: 5,
      seq: [[0, 2], [1, 2], [2, 3, 'A'], [3, 16, 'A']] },
  };
}

// Plantillas de secuencias de especiales (fotogramas 0-5 de una hoja de 6)
const THROW = rel => [[0, 2], [1, 7], [2, 7], [3, rel === 3 ? 4 : 6, rel === 3 ? 'S' : ''], [4, 10, rel === 4 ? 'S' : ''], [5, 8]];
const CALL = (at, ...rest) => [[0, 2], [1, 8, at === 1 ? 'B' : ''], [2, 8, at === 2 ? 'B' : ''], [3, 10], [4, 10], [5, 6]];
const EFFECT = at => [[0, 2], [1, 8, at === 1 ? 'E' : ''], [2, 8, at === 2 ? 'E' : ''], [3, 10], [4, 10], [5, 6]];
const CHARGE = (n = 2) => [[0, 2], [1, 7], ...Array.from({ length: n }, () => [[2, 4, 'C'], [3, 4, 'C'], [4, 4, 'C']]).flat(), [5, 10]];
// Golpes recibidos por proyectiles y ayudantes
const HIT = (damage, extra = {}) => Object.assign({ damage, level: 'mid', hitstun: 18, blockstun: 13, push: 6, chip: 1 }, extra);

const FIGHTERS = {
  sanchez: {
    stage: 'cloacas', name: 'PEDRO SÁNCHEZ', short: 'P. SÁNCHEZ', color: '#d0182c', blurb: 'Acting PM. Acting fighter.',
    maxHp: 96, walkF: 2.5, walkB: 2.0, jumpV: 11.6, jumpX: 3.9, pushW: 54, hurtShrink: 0.2,
    moves: moveset('fast', [7, 11, 9, 10]),
    specials: {
      // Maletín con billetes asomando (jerga del informe de la UCO)
      n: { name: 'Briefcase', anim: 'special', ai: 'zone', shout: ['¿CHISTORRAS? NI IDEA', '¡CHISTORRAS!', '¡LECHUGAS!', '¡SOLES!'],
        proj: { sheet: 'fx', anim: 'briefcase', speed: 5.6, hit: HIT(8, { blockstun: 14, push: 5 }) },
        seq: [[0, 2], [1, 6], [2, 7], [3, 3], [4, 16, 'S'], [5, 8]] }, // sale con la mano ya vacía
      // Abajo: llama a David Broncano
      d: { name: 'Broncano', anim: 'call', ai: 'any', cooldown: 420, shout: ['¡BRONCANO, A PLATÓ!', 'HEY, BRONCANO!'],
        assist: { kind: 'runner', sheet: 'broncano', hit: HIT(10, { hitstun: 22, blockstun: 16, push: 7, chip: 2 }),
          cry: '¡TO, TO, TOMA!', leave: ['¡ESTO LO PAGA LA 1!', '¿CUÁNTO DINERO TIENES?'] },
        seq: [[0, 2], [1, 6, 'B'], [2, 14], [3, 12], [0, 4]] },
      // Adelante: los fontaneros salen de las alcantarillas
      f: { name: 'Plumbers', anim: 'call', ai: 'any', cooldown: 600, shout: ['¡FONTANEROS, A MÍ!', '¡FONTANEROS!'],
        assist: { kind: 'plumbers', sheet: 'fontanero', hit: HIT(6, { hitstun: 16, blockstun: 12, push: 5 }),
          done: ['AQUÍ NO HA PASADO NADA', '¡FACTURA: 45.000 €!', '¿FERRAZ? NI IDEA', 'SOY PERIODISTA, EH'] },
        seq: [[0, 2], [1, 6, 'B'], [2, 14], [3, 12], [0, 4]] },
    },
    rivals: { iglesias: 'NO DORMIRÍA TRANQUILO', trump: { text: 'CALMA Y NORMALIDAD', reply: true } },
    taunts: ['¡TE LO DIGO 20 VECES!', '¡MÁQUINA DEL FANGO!', '¿DE QUIÉN DEPENDE?'],
    hurt: ['¡LAWFARE!', '¡ES LA FACHOSFERA!'],
    quotes: ['I changed my opinion. Again. In Spain we call that "progress".', "Chistorras? No idea what that is. I'm more of a jamón guy.",
      'I trusted my team 100%. Until this morning.', 'Lost the elections. Won the fight. Manual de resistencia, ch. 2.'],
    lose: ['Lawfare! Pure lawfare! Call the fontaneros!', "I won't take my seat. Por coherencia y responsabilidad."],
  },
  abascal: {
    stage: 'revuelto', name: 'SANTIAGO ABASCAL', short: 'S. ABASCAL', color: '#3f8c2c', blurb: 'Gun licence in order (for corks)',
    maxHp: 106, walkF: 2.2, walkB: 1.8, jumpV: 11.2, jumpX: 3.7, pushW: 60, hurtShrink: 0.18,
    moves: moveset('heavy', [8, 12, 9, 10]),
    specials: {
      // Escopeta de caza... que dispara un tapón
      n: { name: 'Shotgun', anim: 'shotgun', ai: 'zone', shout: ['¡PUM! CORCHO PATRIO', '¡LICENCIA EN REGLA!'],
        proj: { sheet: 'abascal_fx', anim: 'cork', speed: 7.4, y: 0.88, hit: HIT(9) }, // sale a la altura del cañón: agachado se esquiva
        seq: [[0, 2], [1, 8], [2, 8], [3, 4, 'S'], [4, 10], [5, 8]] },
      // Adelante: carga a caballo
      f: { name: 'Horse charge', anim: 'special', ai: 'rush', damage: 14, level: 'mid', knockdown: true, chip: 3, speed: 7.2,
        hitstun: 0, blockstun: 18, push: 6, shout: ['¡POR LA RECONQUISTA!', '¡A CABALLO!'],
        seq: [[0, 2], [1, 7], [0, 4, 'C', 'horse'], [1, 4, 'C', 'horse'], [2, 4, 'C', 'horse'], [3, 4, 'C', 'horse'],
          [4, 4, 'C', 'horse'], [5, 4, 'C', 'horse'], [0, 4, 'C', 'horse'], [1, 4, 'C', 'horse'], [2, 4, 'C', 'horse'],
          [3, 4, 'C', 'horse'], [2, 8], [0, 8]] },
      // Abajo: silba y sale un toro
      d: { name: 'Bull', anim: 'whistle', ai: 'any', cooldown: 480, shout: ['¡TORO, A POR ÉL!', '¡TORO!'],
        assist: { kind: 'cross', sheet: 'abascal_fx', anim: 'bull', speed: 8.5, hit: HIT(13, { knockdown: true, chip: 3, blockstun: 18, push: 8 }) },
        seq: CALL(2) },
    },
    taunts: ['¡FUERA CHIRINGUITOS!', 'HOY NO HAY ENTREVISTA', '¡SÁNCHEZ DICTADOR!'],
    hurt: ['¡VOTAD AL PP!', '¡ESTO ES CENSURA!'],
    quotes: ["I don't do interviews. I do victories. Exclusive rights reserved.",
      "Close all chiringuitos! Mine paid 82K a year, but that was different.",
      'Spanish banks said no. A Hungarian bank said sí. Pure patriotism.', '4.8 million watched me on public TV. Thanks, "dictator".'],
    lose: ['I accept the criticism and the consequences. Not the result.', "If you don't like Vox, vote PP. I said it in Almería."],
  },
  feijoo: {
    stage: 'plato', name: 'ALBERTO N. FEIJÓO', short: 'A. FEIJÓO', color: '#1d5fbf', blurb: 'Won the election. Now: the fight.',
    maxHp: 102, walkF: 2.3, walkB: 1.8, jumpV: 11.2, jumpX: 3.7, pushW: 56, hurtShrink: 0.19,
    moves: moveset('heavy', [8, 11, 9, 10]),
    specials: {
      // «¡Usted, calladita!»: onda que deja al rival sin especiales un rato (y luego «lo retira»)
      n: { name: 'Shush', anim: 'calla', ai: 'zone', shout: (g, me, opp) => (opp && opp.def.fem ? '¡USTED, CALLADITA!' : '¡USTED, CALLADITO!'),
        after: { delay: 45, text: ['¡LO RETIRO SI OFENDE!', 'SHHH... ¡DEROGADO!', '¡CALLADITOS 8 AÑOS!'] },
        proj: { sheet: 'feijoo_fx', anim: 'chist', speed: 4.6, y: 0.62, w: 26, h: 34, hit: HIT(6, { hitstun: 16, push: 4 }),
          onHit: { silence: 240 } },
        seq: [[0, 2], [1, 6], [2, 10], [3, 4, 'S'], [4, 12], [5, 6]] },
      // Atrás: lanza un pulpo á feira
      b: { name: 'Octopus', anim: 'pulpo', ai: 'zone', shout: '¡PULPO Á FEIRA!',
        proj: { sheet: 'feijoo_fx', anim: 'pulpo', speed: 5.4, y: 0.72, hit: HIT(9) },
        seq: THROW(3) },
      // Adelante: «¿subo o bajo?» y aparece detrás del rival
      f: { name: 'Up or down?', anim: 'duda', ai: 'any', cooldown: 300, shout: ['¿SUBO O BAJO?', 'DEPENDE...'], effect: { type: 'teleport' },
        seq: [[0, 2, 'I'], [1, 8, 'IE'], [2, 4, 'I'], [3, 5], [5, 5]] }, // mira arriba (2) y abajo (3)
      // Abajo: llama a las gaviotas
      d: { name: 'Seagulls', anim: 'gaviotas', ai: 'any', cooldown: 480, shout: '¡GAVIOTAS, AL ATAQUE!',
        assist: { kind: 'cross', sheet: 'feijoo_fx', anim: 'gaviota', speed: 6.8, count: 3, gap: 14, ys: [118, 72, 22],
          hit: HIT(4, { hitstun: 12, blockstun: 9, push: 3, chip: 1 }) },
        seq: CALL(2) },
    },
    rivals: { belen: '¡USTED, CALLADITA!' },
    taunts: ['¡DEROGAR EL SANCHISMO!', '¡ANOTOP... AT!', '¡BRIFÍN! ¡BRIFÍN!'],
    hurt: ['¿SUBO O BAJO?', '¡ME TENGO QUE INFORMAR!'],
    quotes: ['Anotop... At! That\'s Galician English for "game over".', 'The most voted list governs. With 52 friends from Vox, but governs.',
      "Derogate the sanchismo? Done. Now let's derogate your health bar.", 'And you... calladito. The scoreboard already spoke for you.',
      "Calladita, calladito... I don't discriminate. Everybody shush."],
    lose: ['Was it "subo" or "bajo"? I always mix those two up.', "This isn't a defeat. It's a Brifín. Or a Fribin. Whatever."],
  },
  iglesias: {
    name: 'PABLO IGLESIAS', short: 'P. IGLESIAS', color: '#6a2c91', blurb: 'From 69 seats to 2 borrowed ones', stage: 'galapagar',
    maxHp: 100, walkF: 2.5, walkB: 2.0, jumpV: 11.6, jumpX: 3.9, pushW: 46, hurtShrink: 0.2,
    moves: moveset('fast', [7, 11, 10, 10]),
    specials: {
      // Se corta la coleta y la lanza
      n: { name: 'Ponytail', anim: 'special', ai: 'zone', shout: ['¡TOMA COLETA!', '¡ME CORTO LA COLETA!'],
        proj: { sheet: 'fx', anim: 'ponytail', speed: 6, y: 0.72, hit: HIT(8) },
        seq: [[0, 2], [1, 6], [2, 8], [3, 6], [4, 10, 'S'], [5, 8]] },
      // Adelante: «asaltar los cielos», gancho que sube
      f: { name: 'Storm the heavens', anim: 'cielos', ai: 'anti', rise: 10.5, riseX: 1.6, damage: 12, level: 'mid', knockdown: true,
        chip: 2, hitstun: 0, blockstun: 16, push: 5, shout: '¡ASALTO A LOS CIELOS!',
        seq: [[0, 3, 'I'], [1, 3, 'AIU'], [2, 7, 'A'], [3, 8, 'A'], [4, 12], [5, 6]] },
      // Abajo: le cae encima el chalet de Galapagar
      d: { name: 'Chalet', anim: 'chalet', ai: 'any', cooldown: 540, shout: ['¡CHALÉ DE GALAPAGAR!', '¡VIVIENDA DIGNA!'],
        assist: { kind: 'drop', sheet: 'iglesias_fx', anim: 'chalet', warn: 30,
          hit: HIT(15, { level: 'high', knockdown: true, chip: 3, blockstun: 20, push: 4 }) },
        seq: [[0, 2], [1, 8, 'B'], [2, 10], [3, 10], [4, 10], [5, 4]] },
    },
    taunts: ['¡TIC, TAC, TIC, TAC!', '¡FUERA LA CASTA!', '¡SUSCRÍBETE, CAMARADA!'],
    hurt: ['¡CULPA DE LOS MEDIOS!', '¡CLOACAS!'],
    quotes: ['Never trust a man with a 600,000 € house. Except me.', 'From 69 seats to 2 borrowed ones. Heaven, stormed... downwards.',
      "Heaven isn't taken by consensus. It's taken by subscription.", 'The casta? It lives in Galapagar now. Nice pool, by the way.'],
    lose: ['This defeat is sponsored by Canal Red. Now on Movistar+!', "Media's fault. All of them. Except mine, obviously."],
  },
  chiquito: {
    name: 'CHIQUITO DE LA CALZADA', short: 'CHIQUITO', color: '#e07a10', blurb: 'Zero imputations. Jarl!',
    maxHp: 110, walkF: 2.7, walkB: 2.3, jumpV: 12.4, jumpX: 4.3, pushW: 48, hurtShrink: 0.2,
    moves: moveset('fast', [7, 12, 10, 11]),
    specials: {
      // Grita palabras que vuelan
      n: { name: 'Fistro!', anim: 'fistro', ai: 'zone',
        proj: { text: ['¡FISTRO!', '¡PECADORL!', '¡JARL!', '¡COBARDE!', '¡DIODENARL!', '¡CONDEMOR!'], speed: 5.2, y: 0.78, w: 30, h: 10, hit: HIT(7) },
        seq: [[0, 2], [1, 8], [2, 4, 'S'], [3, 10], [4, 10], [5, 6]] },
      // Adelante: «¡al ataquerl!», saltitos a por el rival
      f: { name: 'Al ataquerl', anim: 'ataquerl', ai: 'rush', damage: 11, level: 'mid', chip: 2, speed: 5.6,
        hitstun: 20, blockstun: 14, push: 7, shout: '¡AL ATAQUERL!', seq: CHARGE(3) },
      // Abajo: su baile deja al rival muerto de risa (paralizado)
      d: { name: 'Dance', anim: 'baile', ai: 'close', cooldown: 540, shout: ['¡HASTA LUEGO, LUCAS!', 'PECADOR DE LA PRADERA'],
        effect: { type: 'laugh', range: 240, dur: 120 },
        seq: [[0, 2], [1, 6], [2, 6, 'E'], [3, 6], [4, 6], [5, 6], [6, 6], [7, 4]] },
    },
    taunts: ['¡FISTRO DUODENARL!', '¿TE DA CUEN?', '¡CHISTORRA DUODENARL!'],
    hurt: ['¡NO PUEDORL!', '¡NO PUEDORRR!'],
    quotes: ['Fistro! You fight like a coalition pact: no puedorl!', 'Hasta luego, Lucas! And hasta luego, Moncloa!',
      'Search me, UCO! Not a single chistorra. Only jarl!', 'You have less rhythm than a plenary session, pecadorl!'],
    lose: ['No puedorl... this hurts more than an investiture vote.', 'Cobarde! Two hits, three... four! Diodenarl!'],
  },
  belen: {
    name: 'BELÉN ESTEBAN', short: 'B. ESTEBAN', color: '#e0287a', blurb: "The people's princess", fem: true,
    maxHp: 112, walkF: 2.4, walkB: 1.9, jumpV: 11.4, jumpX: 3.8, pushW: 50, hurtShrink: 0.2,
    moves: moveset('heavy', [8, 12, 10, 11]),
    specials: {
      // Grito que tumba
      n: { name: 'Scream', anim: 'grito', ai: 'zone', cooldown: 90, shout: '¡POR MI HIJA MA-TO!',
        proj: { sheet: 'belen_fx', anim: 'onda', speed: 4.4, y: 0.55, w: 24, h: 46, hit: HIT(10, { knockdown: true, chip: 2, blockstun: 16 }) },
        seq: [[0, 2], [1, 10], [2, 4, 'S'], [3, 10], [4, 10], [5, 8]] },
      // Adelante: carga con el bolso
      f: { name: 'Handbag rush', anim: 'bolso', ai: 'rush', damage: 12, level: 'mid', chip: 2, speed: 6,
        hitstun: 20, blockstun: 14, push: 7, shout: ['¡PONME YA EN NÓMINA!', '¡QUE NO VIVO DE NADIE!'], seq: CHARGE(2) },
      // Abajo: lanza un pollo asado en parábola
      d: { name: 'Roast chicken', anim: 'pollo', ai: 'zone', shout: '¡CÓMETE EL POLLO!',
        proj: { sheet: 'belen_fx', anim: 'pollo', speed: 4.2, vy: 7.2, grav: 0.3, y: 0.85, hit: HIT(9, { level: 'high' }) },
        seq: [[0, 2], [1, 8], [2, 8], [3, 4], [4, 10, 'S'], [5, 8]] },
    },
    rivals: { feijoo: { text: '¡A MÍ NO ME CALLAS!', reply: true } },
    taunts: ['¡PRINCESA DEL PUEBLO!', '¡A MÍ NO ME CALLAS!', '¡QUE NO VIVO DE NADIE!'],
    hurt: ['¡ESTO ES UN MONTAJE!', '¡ME DOY UN TIEMPO!'],
    quotes: ["I'm the people's princess. You're the people's... nothing.", 'Everything I have, I earned it. Can your politicians say that?',
      "RTVE, put me on the payroll! I'm cheaper than Broncano.", "26 years on TV. You didn't last 26 seconds."],
    lose: ["I need a break. A sabbatical. I'll be back in September.", 'This is a setup! Worse than a Telecinco veto!'],
  },
  zapatero: {
    stage: 'moncloa', name: 'J. L. R. ZAPATERO', short: 'J. L. ZAPATERO', color: '#c4161c', blurb: 'Talante, diálogo... y joyas',
    maxHp: 98, walkF: 2.5, walkB: 2.0, jumpV: 11.6, jumpX: 3.9, pushW: 52, hurtShrink: 0.2,
    moves: moveset('fast', [7, 11, 9, 10]),
    specials: {
      // Lanza unas joyas («regalo personal», según su propia defensa)
      n: { name: 'Jewels', anim: 'joyas', ai: 'zone', shout: ['¡REGALO PERSONAL!', '¡ME LAS REGALARON!'],
        proj: { sheet: 'zapatero_fx', anim: 'joyas', speed: 6, y: 0.74, hit: HIT(8) },
        seq: THROW(3) },
      // Adelante: «talante». Si le pegan mientras sonríe, contraataca con un abrazo que no se puede bloquear
      f: { name: 'Talante', anim: 'talante', ai: 'close', cooldown: 180, shout: ['¡TALANTE!', '¡DIÁLOGO!'],
        counter: { shout: ['¡ALIANZA DE ABRAZOS!', '¡ABRAZO DE TALANTE!'],
          hit: HIT(13, { knockdown: true, unblockable: true }) },
        seq: [[0, 2], [1, 6, 'K'], [2, 26, 'K'], [3, 6, 'H'], [4, 10], [5, 6]] },
      // Abajo: un avión del «rescate» cruza la pantalla soltando billetes
      d: { name: 'Bailout', anim: 'rescate', ai: 'any', cooldown: 540, shout: ['¡RESCATE APROBADO!', '¡53 MILLONES, VUELA!'],
        assist: { kind: 'cross', sheet: 'zapatero_fx', anim: 'avion', speed: 9, ys: [78], hit: HIT(12, { knockdown: true, level: 'high', chip: 2 }) },
        seq: CALL(2) },
    },
    rivals: { santaolalla: { text: '¡POR FIN UNA DEFENSA!', reply: true } },
    taunts: ['¡TALANTE!', '¡HABLEMOS!', '¡YO NUNCA INTERVINE!'],
    hurt: ['¡YO NO INTERVINE!', '¡PRESUNCIÓN!'],
    quotes: ['First ex-PM ever imputed. Records are records.', 'Sánchez put his hand in the fire for me. Ouch.',
      'Those jewels? A personal gift. Like this victory.', 'I hug you, you fall down. That is diplomacy.'],
    lose: ['I never intervened. Not even in this fight.', 'Let us dialogue about this K.O.'],
  },
  rajoy: {
    stage: 'hemiciclo', name: 'MARIANO RAJOY', short: 'M. RAJOY', color: '#0b5fa5', blurb: 'A glass is a glass',
    maxHp: 108, walkF: 2.0, walkB: 1.7, jumpV: 10.8, jumpX: 3.5, pushW: 60, hurtShrink: 0.18,
    moves: moveset('heavy', [8, 12, 9, 10]),
    specials: {
      // «Un vaso es un vaso»
      n: { name: 'A glass is a glass', anim: 'vaso', ai: 'zone', shout: ['¡UN VASO ES UN VASO!', '¡Y UN PLATO ES UN PLATO!'],
        proj: { sheet: 'rajoy_fx', anim: 'vaso', speed: 6, y: 0.76, hit: HIT(8) },
        seq: THROW(3) },
      // Adelante: su famoso paseo rápido
      f: { name: 'Power walk', anim: 'paseo', ai: 'rush', damage: 12, level: 'mid', chip: 2, speed: 5.8,
        hitstun: 20, blockstun: 14, push: 8, shout: ['¡PASEÍTO MATUTINO!', '¡A CAMINAR!'], seq: CHARGE(3) },
      // Abajo: sobremesa interminable con puro y whisky → recupera vida (pero se queda vendido)
      d: { name: 'Long lunch', anim: 'sobremesa', ai: 'any', cooldown: 900, shout: ['¡ESTOY DE SOBREMESA!', '¡QUE SIGA LA MOCIÓN!'],
        effect: { type: 'heal', amount: 6 },
        seq: [[0, 2], [1, 10], [2, 14, 'E'], [3, 14, 'E'], [4, 14, 'E'], [5, 6]] },
    },
    taunts: ['ES EL VECINO EL QUE ELIGE AL ALCALDE', '¡VIVA EL VINO!', 'ES MUY DIFÍCIL TODO ESTO'],
    hurt: ['LUIS, SÉ FUERTE', '¿M. RAJOY? NI IDEA'],
    quotes: ['It is the neighbour who picks the mayor. And the winner: me.', 'A glass is a glass, and a K.O. is a K.O.',
      'I was at a long lunch. Did I miss the fight?', 'Viva el vino! And viva this victory.'],
    lose: ["Fine. I'm going for a walk. A fast one.", 'M. Rajoy? Never heard of him.'],
  },
  trump: {
    stage: 'oval', name: 'DONALD TRUMP', short: 'D. TRUMP', color: '#c8102e', blurb: 'Tariffs on your face',
    maxHp: 108, walkF: 2.1, walkB: 1.7, jumpV: 11.0, jumpX: 3.6, pushW: 62, hurtShrink: 0.18,
    moves: moveset('heavy', [8, 12, 9, 10]),
    specials: {
      // Gorra roja que vuelve como un bumerán
      n: { name: 'Cap', anim: 'cap', ai: 'zone', shout: ['¡CAUSA PERDIDA!', 'TREMENDOUS!', 'FAKE NEWS!'],
        proj: { sheet: 'trump_fx', anim: 'cap', speed: 7.6, boomerang: 0.2, y: 0.74, hit: HIT(7) },
        seq: THROW(3) },
      // Adelante: golpe de golf rastrero (hay que cubrirse agachado)
      f: { name: 'Golf drive', anim: 'golf', ai: 'zone', shout: ['¡CORTAD EL COMERCIO!', 'FORE!'],
        proj: { sheet: 'trump_fx', anim: 'ball', speed: 9.5, yAbs: 9, w: 9, h: 8, hit: HIT(7, { level: 'low' }) },
        seq: [[0, 2], [1, 8], [2, 8], [3, 4, 'S'], [4, 12], [5, 8]] },
      // Abajo: levanta un muro (para proyectiles y lanza al que pilla)
      d: { name: 'The wall', anim: 'wall', ai: 'any', cooldown: 720, shout: ['¡CONSTRUID EL MURO!', '¡Y LO PAGA ESPAÑA!'],
        assist: { kind: 'wall', sheet: 'trump_fx', anim: 'wall', dist: 92, life: 240, hit: HIT(10, { knockdown: true }) },
        seq: CALL(2) },
    },
    rivals: { sanchez: '¡EL 5% DEL PIB, YA!' },
    taunts: ['¡EL 5% DEL PIB, YA!', '¡ESTÁS DESPEDIDO!', 'TREMENDOUS!'],
    hurt: ['NO IBA EN LA PAPELETA', 'RIGGED!'],
    quotes: ['Spain is a wasted cause. Cut off all trade, please. Including visits.', 'Tremendous win. Biggest ever. Many people are saying "Nobel".',
      "I'd have won the midterms too. I just wasn't on the ballot.", 'Pay 5% for NATO, or I put a tariff on your paella.'],
    lose: ["Rigged! Totally rigged! I wasn't even on the ballot!", "Fake news. I'll threaten a tariff. And then... not."],
  },
  wild: {
    stage: 'podcast', name: 'JORDI WILD', short: 'J. WILD', color: '#f07d00', blurb: 'Stood up by Vox. Angry.',
    maxHp: 110, walkF: 2.3, walkB: 1.8, jumpV: 11.2, jumpX: 3.7, pushW: 60, hurtShrink: 0.18,
    moves: moveset('heavy', [9, 12, 10, 11]),
    specials: {
      // Micrófono de pódcast como un látigo (mucho alcance)
      n: { name: 'Mic whip', anim: 'mic', ai: 'close', damage: 9, level: 'mid', hitstun: 18, blockstun: 13, push: 7, chip: 1,
        shout: ['¡MICRO EN LA CARA!', '¡BRO!'], seq: [[0, 2], [1, 6], [2, 6], [3, 6, 'A'], [4, 8], [5, 6]] },
      // Adelante: modo bestia
      f: { name: 'Beast mode', anim: 'bestia', ai: 'rush', damage: 13, level: 'mid', knockdown: true, chip: 3, speed: 7,
        hitstun: 0, blockstun: 18, push: 7, shout: ['¡MODO BESTIA!', '¡PLANTADO POR VOX!'], seq: CHARGE(2) },
      // Abajo: teoría conspiranoica que invierte los controles del rival
      d: { name: 'Conspiracy', anim: 'conspi', ai: 'any', cooldown: 660,
        shout: ['ESTO NO TE LO CUENTAN', 'LAS PIRÁMIDES, BRO...', 'INVESTIGA, BRO'], effect: { type: 'confuse', dur: 240 },
        seq: EFFECT(2) },
    },
    rivals: { abascal: '¡PLANTADO POR VOX!' },
    taunts: ['¿QUIÉN SE QUEDÓ SECO?', 'NO SOY FRANK CUESTA', '¡PLANTADO POR VOX!'],
    hurt: ['¡ESTO ESTÁ EDITADO!', '¡PROFUNDAMENTE DECEPCIONADO!'],
    quotes: ["Even Abascal didn't dare to show up. Smart man.", "30 million views for being stood up. Imagine if you'd come.",
      "Psychologist's diagnosis: you lost. Next episode!", "They said I'd dry up. Who's dry now?"],
    lose: ['Deeply disappointed. Like when Vox cancelled on me.', 'This fight was edited! I want my own cameras!'],
  },
  xokas: {
    stage: 'stream', name: 'EL XOKAS', short: 'XOKAS', color: '#7b3fe4', blurb: 'Rage quits, never loses',
    maxHp: 100, walkF: 2.6, walkB: 2.1, jumpV: 11.8, jumpX: 4.0, pushW: 52, hurtShrink: 0.2,
    moves: moveset('fast', [7, 11, 9, 10]),
    specials: {
      // Política de Xokas: sus broncas con Hacienda y el Gobierno (Andorra, la cuota de autónomos, «esto no es casualidad»)
      n: { name: 'Keyboard', anim: 'teclado', ai: 'zone', shout: ['¡TECLADO AL CANTO!', '¡ME CAGO EN...!', '¡PARA HACIENDA!'],
        proj: { sheet: 'xokas_fx', anim: 'teclado', speed: 6.4, y: 0.76, hit: HIT(8) },
        seq: THROW(3) },
      f: { name: 'Tantrum', anim: 'rabieta', ai: 'rush', damage: 11, level: 'mid', chip: 2, speed: 6.6,
        hitstun: 20, blockstun: 14, push: 7, shout: ['¡ME VOY A ANDORRA!', '¡ME TILTEO!', '¡QUÉ COJONES!'], seq: CHARGE(2) },
      // Abajo: martillo de baneo + onda por el suelo
      d: { name: 'Ban hammer', anim: 'ban', ai: 'zone', cooldown: 150, damage: 12, level: 'high', knockdown: true, chip: 2,
        hitstun: 0, blockstun: 16, push: 6, shout: ['¡BANEADO!', '¡BANEADO, HACIENDA!'],
        proj: { sheet: 'xokas_fx', anim: 'onda', speed: 5.2, yAbs: 18, w: 18, h: 18, hit: HIT(8, { level: 'low', knockdown: true }) },
        seq: [[0, 2], [1, 8], [2, 8], [3, 6, 'AS'], [4, 10], [5, 8]] },
    },
    taunts: ['¿ERES MI MULTICUENTA?', 'NO PODÉIS VOTAR A VOX', '¡ME VOY A ANDORRA!', '¿1.200 Y 300 DE CUOTA?'],
    hurt: ['¡NO ES CASUALIDAD!', '¡LAG! ¡ES LAG!', '¡ME QUITAN EL MENÚ!'],
    quotes: ['Half my salary goes to Hacienda. This K.O. is tax-free.', 'Another tax inspection? Not a coincidence. Neither is this.',
      "Keep raising taxes and I'm off to Andorra. You're off to the floor.", 'BANNED. Appeal on my Discord. Spoiler: denied.', 'Burger King dropped me. You got dropped harder.',
      'Clipping this: "POLITICIAN DESTROYED (NOT CLICKBAIT)".', 'If this is how you fight, nobody can vote for you.'],
    lose: ["LAG! Pure lag! Chat, this doesn't count!", 'Hacienda took half. You took the rest.'],
  },
  puente: {
    stage: 'zasca', name: 'ÓSCAR PUENTE', short: 'Ó. PUENTE', color: '#e3001b', blurb: 'Fastest thumbs in Spain',
    maxHp: 100, walkF: 2.5, walkB: 2.0, jumpV: 11.6, jumpX: 3.9, pushW: 54, hurtShrink: 0.2,
    moves: moveset('fast', [7, 11, 9, 10]),
    specials: {
      // Ráfaga de tuits
      n: { name: 'Tweet storm', anim: 'tuit', ai: 'zone', shout: ['¡AHÍ VA UN TUIT!', 'HILO 1/27'],
        proj: { sheet: 'puente_fx', anim: 'tuit', speed: 6.2, y: 0.72, multi: true, w: 12, h: 10, hit: HIT(3, { hitstun: 12, blockstun: 8, push: 3, chip: 0 }) },
        seq: [[0, 2], [1, 8], [2, 6], [3, 5, 'S'], [4, 5, 'S'], [4, 5, 'S'], [5, 8]] },
      // Adelante: ¡zasca! (bofetada que no se puede bloquear)
      f: { name: 'Zasca', anim: 'zasca', ai: 'close', damage: 12, level: 'mid', knockdown: true, unblockable: true, speed: 4.6,
        hitstun: 0, blockstun: 0, push: 6, shout: '¡ZASCA!',
        seq: [[0, 2], [1, 8, 'M'], [2, 5, 'M'], [3, 6, 'A'], [4, 12], [5, 8]] },
      // Abajo: te bloquea → sin especiales un rato
      d: { name: 'Block', anim: 'bloqueo', ai: 'any', cooldown: 720, shout: ['¡BLOQUEADO!', 'BLOQUEADO 🚫'], effect: { type: 'silence', dur: 300 },
        seq: EFFECT(2) },
    },
    taunts: ['¡ES EL PUTO AMO!', '¡ALGO HARÉIS MAL!', '¡RATIO!'],
    hurt: ['¡FACHOSFERA!', '¡BULO!'],
    quotes: ["Blocked. Reported. Ratio'd. In that order.", "Zasca! Screenshot it. It's going straight to my pinned tweet.",
      "My boss was el puto amo. I'm just el puto zasca.", "They brought Milei to cheer you up? Something you're doing wrong."],
    lose: ["I'm not losing. I'm live-tweeting my defeat. Different.", 'Okay, that was an "error". Like the Milei thing.'],
  },
  // ── Tanda de diciembre de 2026 (fuentes en docs/humor.md, 1.13-1.18) ──
  ayuso: {
    stage: 'sol', name: 'ISABEL DÍAZ AYUSO', short: 'I. AYUSO', color: '#d9262e', blurb: 'Freedom, cañas and fruit', fem: true,
    maxHp: 100, walkF: 2.6, walkB: 2.1, jumpV: 11.8, jumpX: 4.0, pushW: 46, hurtShrink: 0.2,
    moves: moveset('fast', [7, 11, 9, 10]),
    specials: {
      // «Me gusta la fruta» (2023): naranja en parábola
      n: { name: 'I like fruit', anim: 'fruta', ai: 'zone', shout: ['¡ME GUSTA LA FRUTA!', '¡FRUTA!'],
        proj: { sheet: 'ayuso_fx', anim: 'fruta', speed: 4.6, vy: 6.4, grav: 0.3, y: 0.85, hit: HIT(8, { level: 'high' }) },
        seq: THROW(3) },
      // Adelante: «comunismo o libertad» (2021), carga con pancarta
      f: { name: 'Communism or freedom', anim: 'libertad', ai: 'rush', damage: 12, level: 'mid', chip: 2, speed: 6.2,
        hitstun: 20, blockstun: 14, push: 8, shout: ['¡COMUNISMO O LIBERTAD!', '¡LIBERTAD!'], seq: CHARGE(2) },
      // Abajo: la caña en la terraza → recupera vida
      d: { name: 'Terrace caña', anim: 'cana', ai: 'any', cooldown: 900, shout: ['¡LIBERTAD ES UNA CAÑA!', '¡UNA CAÑA, POR FAVOR!'],
        effect: { type: 'heal', amount: 6 },
        seq: [[0, 2], [1, 10], [2, 14, 'E'], [3, 14, 'E'], [4, 14, 'E'], [5, 6]] },
      // Atrás: «Sánchez teme pasar de La Moncloa a Soto del Real» (campaña del 29N): cae una celda
      b: { name: 'Soto del Real', anim: 'soto', ai: 'any', cooldown: 600,
        shout: (g, me, opp) => (opp && opp.def.id === 'sanchez' ? 'DE MONCLOA A SOTO' : '¡A SOTO DEL REAL!'),
        assist: { kind: 'drop', sheet: 'ayuso_fx', anim: 'celda', warn: 30,
          hit: HIT(14, { level: 'high', knockdown: true, chip: 3, blockstun: 20, push: 4 }) },
        seq: [[0, 2], [1, 8], [2, 10, 'B'], [3, 10], [4, 10], [5, 4]] },
    },
    taunts: ['¡NO VOTÉIS POR CORREO!', 'DEL SOCIALISMO SE SALE', '¡ESTO ES MADRID!'],
    hurt: ['¡ES UNA FARSA!', '¡TRAMPAS!'],
    rivals: { sanchez: 'SE VA PORQUE NO PUEDE', feijoo: '¡VERSO SUELTO!' },
    quotes: ["Sánchez left because he couldn't take it anymore. Neither could you.", 'Communism or freedom? You picked K.O.',
      'Freedom is a caña on a terrace. After beating you.', 'From Moncloa to Soto del Real. From the ring to the floor.'],
    lose: ["Don't trust the postal vote. Or this result.", 'I need a caña. A big one. On a terrace.'],
  },
  rufian: {
    stage: 'hemiciclo', name: 'GABRIEL RUFIÁN', short: 'G. RUFIÁN', color: '#f39c12', blurb: 'Leaving in 18 months (since 2015)',
    maxHp: 106, walkF: 2.5, walkB: 2.0, jumpV: 11.6, jumpX: 3.9, pushW: 52, hurtShrink: 0.2,
    moves: moveset('fast', [7, 11, 9, 10]),
    specials: {
      // «Una humilde impresora republicana» (tribuna del Congreso, 2017)
      n: { name: 'Humble printer', anim: 'impresora', ai: 'zone', shout: ['¡HUMILDE IMPRESORA!', '¡A IMPRIMIR!'],
        proj: { sheet: 'rufian_fx', anim: 'impresora', speed: 4.4, vy: 6, grav: 0.32, y: 0.9,
          hit: HIT(10, { level: 'high', knockdown: true, chip: 2 }) },
        seq: THROW(3) },
      // Adelante: las esposas que sacó deseando la detención de «M. Rajoy» → dejan al rival clavado
      f: { name: 'Handcuffs', anim: 'esposas', ai: 'zone',
        shout: (g, me, opp) => (opp && opp.def.id === 'rajoy' ? 'PARA M. RAJOY' : '¡UNAS ESPOSAS!'),
        proj: { sheet: 'rufian_fx', anim: 'esposas', speed: 6.8, y: 0.72, hit: HIT(6, { hitstun: 46, blockstun: 10, push: 2 }) },
        seq: THROW(3) },
      // Abajo: «en 18 meses dejaré mi escaño» (2015). Se da la vuelta para irse... y si le pegas, sigue aquí
      d: { name: '18 months', anim: 'dieciocho', ai: 'close', cooldown: 240, shout: ['¡EN 18 MESES ME VOY!', '¡ME VOY, EH!'],
        counter: { shout: ['¡AÑO 11 Y AQUÍ SIGO!', '¡SIGO AQUÍ!'], hit: HIT(12, { knockdown: true, unblockable: true }) },
        seq: [[0, 2], [1, 6, 'K'], [2, 26, 'K'], [3, 6, 'H'], [4, 10], [5, 6]] },
      // Atrás: «155 monedas de plata» (su tuit de 2017 llamando Judas a Puigdemont): lluvia de monedas
      b: { name: '155 silver coins', anim: 'monedas', ai: 'zone', shout: ['¡155 MONEDAS DE PLATA!', '¡JUDAS!'],
        proj: { sheet: 'rufian_fx', anim: 'moneda', speed: 6.6, y: 0.74, multi: true, w: 8, h: 8,
          hit: HIT(3, { hitstun: 12, blockstun: 8, push: 3, chip: 0 }) },
        seq: [[0, 2], [1, 8], [2, 8], [3, 4, 'S'], [3, 4, 'S'], [3, 4, 'S'], [4, 10], [5, 8]] },
    },
    taunts: ['¡BUENA NOCHE PARA ERC!', '¡155 MONEDAS DE PLATA!', 'EN 18 MESES ME VOY'],
    hurt: ['¡EL TARADO ES OTRO!', '¡MALA NOCHE!'],
    rivals: { rajoy: 'ESPOSAS PARA M. RAJOY' },
    quotes: ['The Republic lasted 8 seconds. My seat: 11 years and counting.', "I said I'd leave Congress in 18 months. That was 2015.",
      'Whoever declared independence was the fool. I only tweet.', 'A humble republican printer. Printing your death certificate.',
      'Handcuffs for you. I keep a spare pair for M. Rajoy.'],
    lose: ["We'd be aliens if we celebrated this. So I won't.", '18 more months and I leave. Promise. Since 2015.'],
  },
  quiles: {
    stage: 'calle', name: 'VITO QUILES', short: 'V. QUILES', color: '#2a4d8f', blurb: 'Wanted. Not turning himself in.',
    maxHp: 97, walkF: 2.6, walkB: 2.1, jumpV: 12.0, jumpX: 4.1, pushW: 50, hurtShrink: 0.2,
    moves: moveset('fast', [7, 11, 9, 10]),
    specials: {
      // Pregunta incómoda con el micro: las preguntas vuelan
      n: { name: 'Awkward question', anim: 'pregunta', ai: 'zone',
        proj: { text: ['¿DIMITE?', '¿UNA PREGUNTA?', '¿POR QUÉ HUYE?', '¿Y LAS CHISTORRAS?'], speed: 5.2, y: 0.8, w: 32, h: 10, hit: HIT(6) },
        seq: [[0, 2], [1, 7], [2, 7], [3, 4, 'S'], [4, 12], [5, 8]] },
      // Adelante: emboscada en el pasillo, carga grabando con el móvil
      f: { name: 'Corridor ambush', anim: 'emboscada', ai: 'rush', damage: 9, level: 'mid', chip: 1, speed: 6.0,
        hitstun: 20, blockstun: 14, push: 7, shout: ['¡SOLO UNA PREGUNTA!', '¡ESTAMOS EN DIRECTO!'], seq: CHARGE(2) },
      // Abajo: llegan los «combativos» de su gira, móvil en alto
      d: { name: 'Combativos', anim: 'combativos', ai: 'any', cooldown: 720, shout: ['¡COMBATIVOS!', '¡MAFIA O PATRIA!'],
        assist: { kind: 'cross', sheet: 'quiles_fx', anim: 'fan', speed: 6.2, count: 3, gap: 16, ys: [0, 0, 0],
          hit: HIT(4, { hitstun: 13, blockstun: 9, push: 4, chip: 1 }) },
        seq: CALL(2) },
    },
    taunts: ['¡MAFIA O PATRIA!', '¿ME DEJA PREGUNTAR?', '¡NO ME ENTREGO!'],
    hurt: ['¡PERSECUCIÓN!', '¡CENSURA!'],
    rivals: { santaolalla: '¿Y ESE CABESTRILLO?', sanchez: 'NO ME ENTREGO, PEDRO' },
    quotes: ["Arrest warrant? I don't turn myself in. Not to a K.O. either.", 'Banned from Congress for 3 months. Not from this ring.',
      'Just one question: how does losing on camera feel?', 'Mafia or Patria? You picked the floor.'],
    lose: ['Persecution! Mafia or Patria! Like and subscribe!', "I'll appeal. On my channel. Live."],
  },
  santaolalla: {
    stage: 'plato', name: 'SARAH SANTAOLALLA', short: 'S. SANTAOLALLA', color: '#d99a1e', blurb: 'Escort withdrawn. Opinions not.', fem: true,
    maxHp: 110, walkF: 2.6, walkB: 2.1, jumpV: 11.8, jumpX: 4.0, pushW: 46, hurtShrink: 0.2,
    moves: moveset('fast', [7, 12, 10, 10]), // pega con un solo brazo... y aun así
    specials: {
      // Tertulia: pidió en directo en TVE ilegalizar Vox (2025) y no deja hablar a nadie
      n: { name: 'Talk show', anim: 'tertulia', ai: 'zone',
        proj: { text: ['¡ILEGALIZAD A VOX!', '¡FACHOSFERA!', '¡DISCURSO DE ODIO!', '¡DÉJAME HABLAR!', '¡ESO ES UN BULO!', '¡NO ME INTERRUMPAS!'],
          speed: 5.4, y: 0.78, w: 36, h: 10, hit: HIT(8) },
        seq: [[0, 2], [1, 8], [2, 4, 'S'], [3, 10], [4, 10], [5, 6]] },
      // Adelante: plantón al plató (dejó «En boca de todos» por «la encerrona») y reaparece detrás del rival
      f: { name: 'Walk-off', anim: 'planton', ai: 'any', cooldown: 300, shout: ['¡ENCERRONA!', '¡ME VOY A LA SÉPTIMA!'], effect: { type: 'teleport' },
        seq: [[0, 2, 'I'], [1, 8, 'I'], [2, 4, 'I'], [3, 6, 'IE'], [4, 6], [5, 5]] },
      // Abajo: la escolta que le puso Interior (marzo de 2026)... y que le quitó al bajar su riesgo a «bajo»
      d: { name: 'Police escort', anim: 'tertulia', ai: 'any', cooldown: 540, shout: ['¡ESCOLTA!', '¡QUE VENGA MARLASKA!'],
        assist: { kind: 'runner', sheet: 'santaolalla_fx', anim: 'escolta', hit: HIT(10, { hitstun: 22, blockstun: 16, push: 7, chip: 2 }),
          cry: ['¡PASO, PASO!', '¡APARTEN!'], leave: ['RIESGO: BAJO. ME VOY', 'ORDEN DE INTERIOR'] },
        seq: [[0, 2], [1, 6], [2, 10, 'B'], [3, 12], [4, 8], [5, 4]] },
      // Atrás: llamó «baratijas de playa» a las joyas de Zapatero (RTVE, 2026)
      b: { name: 'Beach trinkets', anim: 'baratijas', ai: 'zone',
        shout: (g, me, opp) => (opp && opp.def.id === 'zapatero' ? 'SON BARATIJAS DE PLAYA' : '¡BARATIJAS DE PLAYA!'),
        proj: { sheet: 'santaolalla_fx', anim: 'baratijas', speed: 4.6, vy: 6, grav: 0.3, y: 0.82, hit: HIT(8, { level: 'high' }) },
        seq: THROW(3) },
    },
    taunts: ['¡ILEGALIZAD A VOX!', '¡CON UNA MANO SOBRA!', '¡LA TELE DE TODOS!'],
    // «Recomendación médica»: su propia respuesta cuando dijeron en la tele que el cabestrillo era atrezo
    hurt: ['¡RECOMENDACIÓN MÉDICA!', '¡FACHOSFERA!'],
    rivals: { quiles: { text: 'RECOMENDACIÓN MÉDICA', reply: true }, zapatero: 'SON BARATIJAS DE PLAYA', abascal: '¡ILEGALIZAD A VOX!' },
    quotes: ['One arm, no escort, and still enough for you.', "Interior lowered my risk to 'low'. Yours: 'very high'.",
      "Zapatero's jewels? Beach trinkets. Like your combos.", 'I asked to ban Vox live on public TV. You, I just banned from standing.',
      'Let me finish... There. Finished. You.'],
    lose: ['This was an ambush. A whole encerrona. Call Interior.', "I'll analyse this defeat on my new show. Ratings pending."],
  },
  montero: {
    name: 'IRENE MONTERO', short: 'I. MONTERO', color: '#8e3fb5', blurb: 'Cashier, minister, cashier again', fem: true,
    stage: 'super',
    maxHp: 98, walkF: 2.6, walkB: 2.1, jumpV: 11.8, jumpX: 4.0, pushW: 46, hurtShrink: 0.2,
    moves: moveset('fast', [7, 11, 9, 10]),
    specials: {
      // «¡Todes!», «portavozas» (2018) y el «machirulo» que le soltó al dueño de un súper (2025)
      n: { name: 'Todes!', anim: 'todes', ai: 'zone',
        proj: { text: ['¡TODES!', '¡PORTAVOZAS!', '¡ELLES!', '¡CUERPES!', '¡MACHIRULO!', '¡HERMANES!'], speed: 5.2, y: 0.8, w: 30, h: 10, hit: HIT(7),
          onHit: { silence: 150, say: ['¡CANCELADE!', 'PRIVILEGIO DETECTADO', '¡MICROAGRESIÓN!', 'REEDUCACIÓN: 3 H'] } }, // la palabra te cancela
        seq: [[0, 2], [1, 8], [2, 4, 'S'], [3, 10], [4, 10], [5, 6]] },
      // Adelante: la lectora de la caja. «De cajera a ministra» (2020) y «póngase a estudiar» (al juez que la llamó
      // «cajera del Mercadona», 2024). Al dar, le pone precio al rival
      f: { name: 'Checkout scanner', anim: 'escaner', ai: 'zone', shout: ['¡DE CAJERA A MINISTRA!', '¡PÓNGASE A ESTUDIAR!'],
        proj: { sheet: 'montero_fx', anim: 'laser', speed: 11, y: 0.88, w: 22, h: 6, hit: HIT(7, { hitstun: 16 }),
          onHit: { say: ['PIIIP · 3 %', 'PIIIP · SIN VOTOS', '¿QUIERE BOLSA?', 'PIIIP · CADUCADO'] } },
        seq: [[0, 2], [1, 7], [2, 6], [3, 4, 'S'], [4, 12], [5, 8]] },
      // Abajo: «asumiré el mandato de las urnas» (29N) → le cae una urna al rival
      d: { name: 'Mandate of the urns', anim: 'urna', ai: 'any', cooldown: 540, shout: ['¡MANDATO DE LAS URNAS!', '¡NI EL 3 %!'],
        assist: { kind: 'drop', sheet: 'montero_fx', anim: 'urna', warn: 30,
          hit: HIT(14, { level: 'high', knockdown: true, chip: 3, blockstun: 20, push: 4 }) },
        seq: [[0, 2], [1, 8], [2, 10, 'B'], [3, 10], [4, 10], [5, 4]] },
      // Atrás: el selfi del viaje oficial a Nueva York (2022, en Falcon y con asesoras): el flash ciega al rival
      b: { name: 'Official selfie', anim: 'selfie', ai: 'close', cooldown: 600, shout: ['¡SELFI EN NUEVA YORK!', '¡VIAJE OFICIAL!'],
        effect: { type: 'laugh', range: 260, dur: 90, say: ['¡MIS OJOS!', '¿QUIÉN PAGA ESTO?', '¡FLASH OFICIAL!'] },
        seq: [[0, 2], [1, 8], [2, 8], [3, 6, 'E'], [4, 10], [5, 6]] },
    },
    taunts: ['¡PÓNGASE A ESTUDIAR!', '¿QUIERE BOLSA?', '¡DECONSTRÚYETE!', 'SÍ SE PUEDE (NO)'],
    hurt: ['¡MICROAGRESIÓN!', '¡CULPA DE SUMAR!', '¡MACHIRULO!'],
    quotes: ['Cashier, minister, cashier again. Career goals.', 'Below 3% in Madrid. 100% in this ring. Make it make sense.',
      'A Falcon to New York was work. This beating? Also work.', 'Judge, go study. You, go to checkout 3.',
      'Todes against me, and I still won. Portavoza out.', 'You lost because of the patriarchy. And my kick. Mostly my kick.',
      'Your defeat passed the gender-impact report. Approved. Invoiced.'],
    lose: ['I accept the mandate of the urns. And of your fists.', "Sumar's fault. The judges' fault. Never mine."],
  },
  // Pablo Motos vuelve (estaba en old/motos_data.js): mismos especiales, con sus frases de docs/humor.md 1.10
  motos: {
    name: 'PABLO MOTOS', short: 'P. MOTOS', color: '#f2c200', blurb: 'Small, but on platform shoes', stage: 'hormiguera',
    maxHp: 104, walkF: 2.8, walkB: 2.3, jumpV: 12.4, jumpX: 4.3, pushW: 46, hurtShrink: 0.2,
    moves: moveset('fast', [7, 11, 10, 10]),
    specials: {
      // Experimento: matraz en parábola que explota
      n: { name: 'Experiment', anim: 'matraz', ai: 'zone', shout: ['¡ESTO ES CIENCIA!', '¡EXPERIMENTO!'],
        proj: { sheet: 'motos_fx', anim: 'matraz', speed: 4, vy: 7, grav: 0.34, y: 0.8, hit: HIT(9, { level: 'high' }),
          explode: { sheet: 'motos_fx', anim: 'boom', hit: HIT(9, { knockdown: true }) } },
        seq: THROW(3) },
      // Adelante: se desliza por el suelo (pasa por debajo de los proyectiles)
      f: { name: 'Slide', anim: 'deslizar', ai: 'rush', damage: 9, level: 'low', crouch: true, knockdown: true, chip: 1, speed: 7.2,
        hitstun: 0, blockstun: 14, push: 6, shout: ['¡EXCLUSIVA O NADA!', '¡QUE PASE EL SIGUIENTE!'],
        seq: [[0, 2], [1, 4], [2, 6, 'C'], [3, 6, 'C'], [4, 6, 'C'], [5, 10]] },
      // Abajo: alzas → más grande y más fuerte un rato
      d: { name: 'Heel lifts', anim: 'alzas', ai: 'any', cooldown: 840, shout: '¡ALZAS ACTIVADAS!',
        effect: { type: 'buff', dur: 600, scale: 1.2, dmg: 1.3 }, seq: EFFECT(2) },
    },
    taunts: ['¡ESTO ES CIENCIA!', '¡EXCLUSIVA O NADA!', '¡IVA LIBROS: 21%!'],
    hurt: ['¿OTROS INTERESES?', '¡NO LO INTENTÉIS!'],
    quotes: ['I grew 5 cm this round. Science, not heel lifts.', 'You can come to El Hormiguero. Exclusively. Forever.',
      'Feijóo got easier questions. You got the flask.', 'Science experiment complete: you fall down.'],
    lose: ["Book VAT is 21%... it's 4%? Sorry, sorry. Again.", "Hard to believe there aren't other interests behind this."],
  },
};

// ── Modo historia: para llegar a Pedro Sánchez hay que tumbar antes a su bando. Si juegas con Sánchez, resistes en La Moncloa ──
const STORY = {
  // Bando de cada luchador según su posición pública: cada bando tiene su historia y sus malos.
  // 'der': derecha y centro derecha → van a por Sánchez · 'izq': su bando → resisten contra Feijóo · 'pueblo': famosos sin partido → contra todos y, al final, Sánchez
  side: { feijoo: 'der', ayuso: 'der', rajoy: 'der', abascal: 'der', quiles: 'der', trump: 'der',
    sanchez: 'izq', zapatero: 'izq', puente: 'izq', iglesias: 'izq', montero: 'izq', rufian: 'izq', santaolalla: 'izq',
    chiquito: 'pueblo', belen: 'pueblo', wild: 'pueblo', xokas: 'pueblo', motos: 'pueblo' },
  routes: {
    der: { boss: 'sanchez', bossStage: 'cloacas', ladder: ['santaolalla', 'montero', 'rufian', 'puente', 'zapatero'], spare: ['iglesias'],
      pro: 'main', end: 'endMain', win: 'win' },
    izq: { boss: 'feijoo', bossStage: 'hemiciclo', ladder: ['quiles', 'ayuso', 'rajoy', 'abascal'], spare: ['trump'],
      pro: 'rev', end: 'endRev', win: 'winRev' },
    pueblo: { boss: 'sanchez', bossStage: 'cloacas', ladder: ['quiles', 'montero', 'rufian', 'ayuso', 'zapatero'], spare: ['abascal', 'iglesias'],
      pro: 'pueblo', end: 'endMain', win: 'win' },
  },
  // escenario de cada rival en la historia; si no está aquí, el escenario propio del rival (FIGHTERS[id].stage)
  stage: {},
  prologue: {
    main: ['ROAD TO LA MONCLOA', 'To reach Pedro Sánchez you must first beat his whole team. They are loyal to him. Mostly to the salary.'],
    camp: ['PROLOGUE · BETRAYAL', 'You were part of his "progressive majority". Now you want his chair. Very progressive of you.'],
    rev: ['PROLOGUE · RESISTANCE', 'Your side lost the 29N, but you are still "en funciones". The right wants La Moncloa, and Feijóo only needs Vox. Resist.'],
    pueblo: ['PROLOGUE · THE PEOPLE VS EVERYONE', 'You belong to no party: they all annoy you. Some raise your taxes, the others want your vote. Today, one by one. And at the end, the man in charge.'],
  },
  intro: {
    santaolalla: ['CHAPTER {n} · THE PEOPLE\'S TV', 'Sarah Santaolalla is waiting on set. Interior gave her an escort, then decided her risk was "low". Yours is about to be very high.'],
    montero: ['CHAPTER {n} · CHECKOUT 3', 'Irene Montero got under 3% in Madrid and is back behind the till. Lose and she charges you 3%. More than she got.'],
    rufian: ['CHAPTER {n} · THE TENANT', 'Gabriel Rufián promised to leave Congress in 18 months. That was 2015. Evict him. Bring a printer.'],
    puente: ['CHAPTER {n} · BLOCKED', "Óscar Puente has already blocked you, reported you and ratio'd you. Now he wants it in person."],
    zapatero: ['CHAPTER {n} · THE JEWELLER\'S', 'Zapatero welcomes you to a Moncloa full of jewels. Every single one a "personal gift". Allegedly.'],
    iglesias: ['CHAPTER {n} · THE SUBSCRIPTION', 'Pablo Iglesias went from 69 seats to 2 borrowed ones. He will fight you live. Subscribe to watch.'],
    sanchez: ['FINAL CHAPTER · THE SEWERS', 'Pedro Sánchez lost the 29N and quit as party leader "for coherence"... but he is still acting PM. The plumbers are on duty. End this.'],
    quiles: ['CHAPTER {n} · THE CORRIDOR', 'Vito Quiles has an arrest warrant and a microphone. Only one of them works.'],
    ayuso: ['CHAPTER {n} · FREEDOM', 'Ayuso has a cell booked in Soto del Real for someone she will not name. If you lose, she lends it to you.'],
    rajoy: ['CHAPTER {n} · THE LONG LUNCH', 'Mariano Rajoy interrupts his sobremesa to fight you. It is the neighbour who chooses the mayor. And the winner.'],
    abascal: ['CHAPTER {n} · THE RECONQUEST', 'Abascal does not do interviews. He does horse charges. And corks.'],
    trump: ['CHAPTER {n} · TARIFFS', 'Trump called Spain a "wasted cause". He has come to collect the 5%. In person.'],
    feijoo: ['FINAL CHAPTER · THE INVESTITURE', 'Feijóo won the 29N. He only needs Vox... and to beat you. Calladito.'],
  },
  // Viñeta (art/story/<img>.jpg) y diálogo antes de cada combate. 'opp' = el rival · 'you' = tu luchador · 'nar' = narrador
  img: { main: 'pro_main', camp: 'pro_main', rev: 'pro_rev', pueblo: 'pro_main', endMain: 'end_main', endRev: 'end_rev' },
  lines: {
    santaolalla: [['opp', 'Antes de nada: esto es una encerrona. Lo denunciaré en directo, en la tele que pagas tú.'],
      ['you', 'Si aún no he dicho nada.'], ['opp', 'La tertulia ya ha decidido. ¡Escolta!'],
      ['nar', '(La escolta no viene. Interior le bajó el riesgo a «bajo».)']],
    montero: [['opp', 'Bienvenide a MERCADEMOS. ¿Tienes la tarjeta de socie?'], ['you', 'Solo vengo a pelear.'],
      ['opp', 'Antes, rellena el informe de impacto de género de tus patadas. Son 40 páginas. Y una subvención.'],
      ['opp', 'Son 3 euros. Ah, no, perdona: el 3 % es lo que saqué yo en Madrid.'],
      ['opp', '¿Quieres bolsa? Para cómo te va a quedar la cara, mejor dos.']],
    rufian: [['opp', 'Esto va a ser rápido. En 18 meses me voy.'], ['you', 'Eso lo dijiste en 2015.'],
      ['opp', 'Y la República duró 8 segundos. Cada uno tiene sus plazos.'],
      ['opp', 'Toma, una humilde impresora republicana. Ya puedes imprimir tu esquela.']],
    puente: [['opp', 'Te he bloqueado, te he reportado y te he hecho ratio.'], ['you', 'Pero si no tengo redes sociales.'],
      ['opp', 'Pues algo estarás haciendo mal. ¡Zasca!']],
    zapatero: [['opp', 'Pasa, pasa. No mires las joyas: son un regalo personal.'], ['you', '¿Todas?'],
      ['opp', 'Todas. Presuntamente. Hablemos con talante... antes de que llegue el juez.']],
    iglesias: [['opp', 'Esta pelea va en directo en mi canal. Suscríbete, que lo pide la gente.'], ['you', '¿Cuántos escaños os quedan?'],
      ['opp', 'Dos. Prestados. El cielo se toma por asalto... y por suscripción.']],
    sanchez: [['opp', 'Has llegado hasta aquí. Mis fontaneros te tenían localizado desde el capítulo 1.'], ['you', 'Perdiste el 29N.'],
      ['opp', 'Perdí, sí. Pero sigo en funciones. Por coherencia y responsabilidad.'],
      ['opp', '¿El informe de la UCO? No sé qué es una chistorra. Yo soy más de jamón.']],
    quiles: [['opp', '¡Una pregunta! ¿Por qué huyen ustedes?'], ['you', 'El que tiene una orden de detención eres tú.'],
      ['opp', 'Persecución. Mafia o patria. Dale a like y comparte.']],
    ayuso: [['opp', 'Te he reservado una celda en Soto del Real. Con vistas. Y otra al lado para tu jefe.'], ['you', 'Calma y normalidad.'],
      ['opp', 'Libertad es tomarse una caña viéndote caer. ¡Me gusta la fruta!']],
    rajoy: [['opp', 'Es el vecino el que elige al alcalde, y es el alcalde el que quiere que sean los vecinos el alcalde.'],
      ['you', '¿Qué?'], ['opp', 'Pues eso. Que estoy de sobremesa. Vamos a acabar rapidito.']],
    abascal: [['opp', 'No doy entrevistas. Doy patadas. Y tapones de corcho.'], ['you', 'En el debate de la tele pública bien que viniste.'],
      ['opp', '4,8 millones me vieron. Gracias, «dictador».']],
    trump: [['opp', 'Spain is a wasted cause. Pay the 5%. Now.'], ['you', 'Calma y normalidad.'],
      ['opp', 'Tariff on your face. Tremendous tariff. Many people are saying.']],
    feijoo: [['opp', 'Gané el 29N. Solo me falta Vox... y tumbarte a ti.'], ['you', 'Ganaste, sí. Pero sin Vox no gobiernas ni la escalera.'],
      ['opp', 'Usted, calladito. ¿Subo o bajo? Subo. Creo.']],
  },
  win: ['Pedro Sánchez defeated. He will call it "lawfare". The UCO will call it "a report". You can call it "victory".',
    'Sánchez is down. He will not take his seat, "for coherence". The plumbers are updating their CVs.'],
  winRev: ['You are still acting PM. Manual de resistencia, chapter 3. The plumbers send their regards.'],
  lose: ['The polls saw it coming. Try again: in Spain, nobody resigns.', 'Defeated. Blame the fachosfera, the media and the referee. Then retry.'],
};

// Nombre corto de cada especial, para los botones (orden: n f d b)
const SP_ES = {
  sanchez: ['MALETÍN', 'FONTANEROS', 'BRONCANO'],
  abascal: ['ESCOPETA', 'A CABALLO', 'TORO'],
  feijoo: ['CALLADITO', '¿SUBO O BAJO?', 'GAVIOTAS', 'PULPO'],
  iglesias: ['COLETA', 'A LOS CIELOS', 'CHALÉ'],
  chiquito: ['¡FISTRO!', 'AL ATAQUERL', 'BAILECITO'],
  belen: ['GRITO', 'BOLSAZO', 'POLLO'],
  zapatero: ['JOYAS', 'TALANTE', 'RESCATE'],
  rajoy: ['VASO', 'PASEÍTO', 'SOBREMESA'],
  trump: ['GORRA', 'GOLF', 'MURO'],
  wild: ['MICRO', 'MODO BESTIA', 'CONSPIRACIÓN'],
  xokas: ['TECLADO', 'RABIETA', 'BANEO'],
  puente: ['TUIT', 'ZASCA', 'BLOQUEO'],
  ayuso: ['FRUTA', 'LIBERTAD', 'CAÑITA', 'A SOTO'],
  rufian: ['IMPRESORA', 'ESPOSAS', '18 MESES', 'MONEDAS'],
  quiles: ['PREGUNTA', 'EMBOSCADA', 'COMBATIVOS'],
  santaolalla: ['TERTULIA', '¡ME VOY!', 'ESCOLTA', 'BARATIJAS'],
  montero: ['¡TODES!', 'ESCÁNER', 'URNAS', 'SELFI'],
  motos: ['CIENCIA', 'BARRIDA', 'ALZAS'],
};
// Completa cada personaje y calcula arranque / activos / recuperación de cada golpe
for (const id in FIGHTERS) {
  const d = FIGHTERS[id];
  Object.assign(d, { id, sprite: id, portrait: `art/${id}/portrait.webp` });
  d.specials = d.specials || {};
  ['n', 'f', 'd', 'b'].forEach((k, i) => { if (d.specials[k]) d.specials[k].es = (SP_ES[id] || [])[i] || d.specials[k].name; });
  const all = Object.values(d.moves).concat(Object.values(d.specials));
  for (const m of all) {
    let t = 0, first = -1, last = -1;
    m.steps = m.seq.map(([fr, dur, flag, anim]) => { const s = { fr, dur, flag: flag || '', anim, t0: t }; t += dur; return s; });
    m.total = t;
    m.steps.forEach(s => { if (/[AC]/.test(s.flag)) { if (first < 0) first = s.t0; last = s.t0 + s.dur; } });
    m.startup = first < 0 ? t : first;
    m.active = first < 0 ? 0 : last - first;
    m.recovery = t - (first < 0 ? t : last);
  }
}
