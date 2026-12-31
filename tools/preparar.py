"""Mete en el juego los dibujos y las músicas que se han creado con IA.

  python tools/preparar.py luchador <id> [--altura 168]   art/<id>/originales/*.png           → hoja, retrato y repaso
  python tools/preparar.py proyectil <id> [--alto 30]     art/<id>_fx/originales/*.png        → lo que lanza el luchador
  python tools/preparar.py escenario <id>                 art/stage/originales/<id>.png|jpg   → fondo y miniatura
  python tools/preparar.py escenario <id> --recortar      lo mismo con un dibujo menos apaisado: usa la franja de abajo
  python tools/preparar.py musica <id>                    art/musica/originales/<id>.mp3      → canción del escenario
  python tools/preparar.py musica <id> --de sol           la canción de un escenario que ya existe, para el tuyo
  python tools/preparar.py logo                           art/originales/logo.png             → logotipo de la portada
  python tools/preparar.py solo <id> <id> [--escenarios <id>]   deja solo tus luchadores y escenarios, sin modo historia

Hace falta: pip install pillow numpy scipy opencv-python-headless
Los originales no se tocan nunca. Los nombres de los archivos y las rejillas están en GUIA_PARA_TU_IA.md.
"""
import base64
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sprites

RAIZ = Path(__file__).resolve().parent.parent
ART = RAIZ / 'art'

# animación: columnas, filas y cómo se mide para que el luchador no cambie de tamaño
BASE = {
    'idle': dict(cols=3, rows=2, loop=True, anchor='heel', durations=[8] * 6, scale_by='height'),
    'walk': dict(cols=4, rows=2, loop=True, anchor='torso', durations=[5] * 8, scale_by='height'),
    'punch': dict(cols=3, rows=2, anchor='heel', durations=[2, 3, 3, 9, 5, 4], scale_by='height'),
    'kick': dict(cols=4, rows=2, anchor='heel', durations=[3, 4, 3, 4, 9, 4, 4, 4], scale_by='height'),
    'hit': dict(cols=3, rows=2, anchor='torso', ref_frame=5, durations=[4, 8, 6, 6, 6, 6], scale_by='height'),
    'crouch': dict(cols=4, rows=1, anchor='torso', scale_by='height'),
    'block': dict(cols=3, rows=1, anchor='heel', scale_by='height'),
    'jump': dict(cols=3, rows=2, anchor='torso', scale_by='head'),
    'jumpkick': dict(cols=2, rows=2, anchor='torso', scale_by='match', match=['jump', 3]),
    'lowkick': dict(cols=3, rows=2, anchor='torso', scale_by='match', match=['crouch', 3]),
    'knockdown': dict(cols=3, rows=2, anchor='torso', scale_by='lying', lying_frame=5, lying_len=1.0),
    'getup': dict(cols=3, rows=2, anchor='torso', scale_by='lying', lying_frame=0, lying_len=1.0),
    'win': dict(cols=3, rows=2, anchor='heel', scale_by='height'),
}
DE_SERIE = set('sanchez abascal feijoo iglesias chiquito belen zapatero rajoy trump wild xokas puente ayuso rufian quiles santaolalla montero motos '
               'broncano fontanero fx musica stage story voz congreso hemiciclo moncloa plato sol cloacas carcel revuelto podcast super hormiguera '
               'galapagar oval calle stream zasca'.split())
ESPECIAL = dict(cols=3, rows=2, anchor='heel', scale_by='height')


def fin(*lineas):
    print(*lineas, sep='\n')
    sys.exit(1)


def limpio(i):
    if not re.fullmatch(r'[a-z][a-z0-9]*(_fx)?', i):
        fin(f'«{i}» no vale como nombre: solo minúsculas y números, sin espacios ni tildes (por ejemplo: panadera).')
    if i.removesuffix('_fx') in DE_SERIE:
        fin(f'«{i}» ya lo usa el juego original. Elige otro nombre para no borrar nada.')
    return i


def repasa(p, cols, rows):
    """Avisos sobre una rejilla recién creada. No cambia nada: si algo está mal, se vuelve a pedir el dibujo."""
    a = np.array(Image.open(p).convert('RGBA'))[..., 3] >= 128
    h, w = a.shape
    if a.mean() > .7:
        return ['trae fondo: pídelo otra vez con fondo transparente']
    malas = []
    for r in range(rows):
        for c in range(cols):
            x = a[round(r * h / rows):round((r + 1) * h / rows), round(c * w / cols):round((c + 1) * w / cols)]
            n = r * cols + c + 1
            if x.mean() < .01:
                malas.append(f'el dibujo {n} está vacío')
            elif max(x[0].mean(), x[-1].mean(), x[:, 0].mean(), x[:, -1].mean()) > .03:
                malas.append(f'el dibujo {n} toca el borde de su casilla')
    return malas


def pon_en_la_pagina(i):
    """Añade la hoja del luchador a index.html, una sola vez."""
    p = RAIZ / 'index.html'
    t = p.read_bytes().decode('utf-8')
    if f'art/{i}/{i}.js' in t:
        return
    m = list(re.finditer(r'<script src="art/\w+/\w+\.js(\?v=\d+)?" onerror="this\.remove\(\)"></script>\r?\n', t))[-1]
    p.write_bytes((t[:m.start()] + f'<script src="art/{i}/{i}.js{m.group(1) or ""}" onerror="this.remove()"></script>\n' + t[m.start():]).encode('utf-8'))
    print(f'index.html: añadida la hoja de {i}')


def monta(i, cfg):
    d = ART / i
    f = d / f'{i}.config.json'
    f.write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding='utf-8')
    sprites.build(f)
    Image.open(d / f'{i}.png').save(d / f'{i}.webp', 'WEBP', quality=90, alpha_quality=100, method=5)
    pon_en_la_pagina(i)


def hoja_repaso(i):
    """Todas las animaciones juntas, con la guardia delante: así se ve si alguna sale grande, pequeña o cambiada."""
    d = ART / i
    A = json.loads((d / f'{i}.json').read_text(encoding='utf-8'))['animations']
    hoja = Image.open(d / f'{i}.png')
    corta = lambda f: hoja.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
    filas = [(n, [corta(A['idle']['frames'][0])] + [corta(f) for f in a['frames']]) for n, a in A.items()]
    alto = max(im.height for _, L in filas for im in L) + 40
    out = Image.new('RGB', (max(sum(im.width + 8 for im in L) for _, L in filas) + 100, alto * len(filas)), (70, 78, 96))
    dib = ImageDraw.Draw(out)
    for r, (n, L) in enumerate(filas):
        suelo = r * alto + alto - 12
        dib.line([(0, suelo - L[0].height), (out.width, suelo - L[0].height)], fill=(255, 220, 0))
        dib.line([(0, suelo), (out.width, suelo)], fill=(150, 160, 180))
        dib.text((6, r * alto + 6), n, fill=(255, 255, 0))
        x = 95
        for im in L:
            out.paste(im, (x, suelo - im.height), im)
            x += im.width + 8
    out.save(d / 'repaso.png')
    print(f'Mira art/{i}/repaso.png: la primera figura de cada fila es la guardia y la línea amarilla, su altura.')


def luchador(i, altura):
    d = ART / i
    o = d / 'originales'
    if not o.is_dir():
        fin(f'No existe la carpeta art/{i}/originales. Créala y guarda ahí los dibujos.')
    faltan = [n for n in BASE if not (o / f'{n}.png').exists()] + ([] if (o / 'retrato.png').exists() else ['retrato'])
    if faltan:
        fin(f'A {i} le faltan estos dibujos en art/{i}/originales: ' + ', '.join(f'{n}.png' for n in faltan))
    extra = sorted(p.stem for p in o.glob('*.png') if p.stem not in BASE and p.stem not in ('base', 'retrato'))
    anims = {n: dict(q) for n, q in BASE.items()} | {n: dict(ESPECIAL) for n in extra}
    avisos = {n: repasa(o / f'{n}.png', q['cols'], q['rows']) for n, q in anims.items()}
    for n, L in avisos.items():
        print(f'  {n}: ' + ('bien' if not L else 'REPETIR, ' + '; '.join(L)))
    if any('fondo' in ' '.join(L) or 'vacío' in ' '.join(L) for L in avisos.values()):
        fin('No se monta hasta tener bien esos dibujos.')
    ajustes = json.loads((o / 'ajustes.json').read_text(encoding='utf-8')) if (o / 'ajustes.json').exists() else {}
    for n, q in anims.items():
        q['file'] = f'originales/{n}.png'
        q.update(ajustes.get(n, {}))
    monta(i, {'id': i, 'out': f'{i}.png', 'height': altura, 'scale_by': 'head', 'animations': anims})
    Image.open(o / 'retrato.png').convert('RGB').resize((256, 256), Image.Resampling.LANCZOS).save(d / 'portrait.webp', 'WEBP', quality=90, method=5)
    hoja_repaso(i)
    if 'special' not in extra:
        print('AVISO: no está special.png (el gesto de lanzar). Sin él, su primer ataque especial no sale.')
    if not (ART / f'{i}_fx').is_dir():
        print(f'AVISO: falta lo que lanza, en art/{i}_fx/originales. Hasta entonces, su primer ataque especial no sale.')
    print(f'{i}: listo. Falta escribir su ficha en js/data.js.')


def proyectil(i, alto):
    i = i if i.endswith('_fx') else i + '_fx'
    o = ART / i / 'originales'
    L = sorted(o.glob('*.png'))
    if not L:
        fin(f'No hay dibujos en art/{i}/originales.')
    for p in L:
        malas = repasa(p, 2, 2)
        print(f'  {p.stem}: ' + ('bien' if not malas else 'REPETIR, ' + '; '.join(malas)))
    monta(i, {'id': i, 'out': f'{i}.png', 'height': alto, 'animations': {
        p.stem: dict(file=f'originales/{p.name}', cols=2, rows=2, loop=True, anchor='torso', scale_by='height') for p in L}})
    print(f'{i}: listo. En js/data.js se usa así: proj: {{ sheet: \'{i}\', anim: \'{L[0].stem}\', … }}')


def escenario(i, recortar=False):
    p = next((q for e in ('png', 'jpg', 'jpeg', 'webp') if (q := ART / 'stage/originales' / f'{i}.{e}').exists()), None)
    if not p:
        fin(f'No encuentro art/stage/originales/{i}.png (ni .jpg).')
    im = Image.open(p).convert('RGB')
    if recortar and im.width / im.height < 2.7:
        im = im.crop((0, im.height - round(im.width * 720 / 2048), im.width, im.height))
    prop = im.width / im.height
    if not 2.7 <= prop <= 3:
        fin(f'El fondo mide {im.width}×{im.height}. Tiene que ser muy apaisado, de 2,84 a 1 (por ejemplo 3072×1088). Pídelo otra vez con ese tamaño o añade --recortar para usar la franja de abajo.')
    im.resize((2048, 720), Image.Resampling.LANCZOS).save(ART / 'stage' / f'{i}_hd.webp', 'WEBP', quality=88, method=5)
    im.resize((300, 106), Image.Resampling.LANCZOS).save(ART / 'stage/thumb' / f'{i}.jpg', quality=86)
    print(f'{i}: listo. Falta añadirlo a STAGES (js/game.js) y ponerle nombre, stage_{i}, en js/i18n.js.')


def musica(i, de=None):
    if de:
        o = ART / 'musica' / f'esc_{de}.js'
        if not o.exists():
            fin(f'No existe la canción de «{de}».')
        (ART / 'musica' / f'esc_{i}.js').write_text(o.read_text(encoding='utf-8').replace(f"MUSIC['esc_{de}']", f"MUSIC['esc_{i}']", 1), encoding='utf-8')
        print(f'esc_{i}.js: listo, con la canción de «{de}».')
        return
    p = ART / 'musica/originales' / f'{i}.mp3'
    if not p.exists():
        fin(f'No encuentro art/musica/originales/{i}.mp3')
    if shutil.which('ffprobe'):
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(p)], capture_output=True, text=True, check=True).stdout)
    else:
        dur = 3600.0    # sin ffprobe: el juego recorta solo a lo que dure la canción
    meta = {'loop': True, 'len': dur, 'data': base64.b64encode(p.read_bytes()).decode('ascii')}
    (ART / 'musica' / f'esc_{i}.js').write_text(f"window.MUSIC = window.MUSIC || {{}}; MUSIC['esc_{i}'] = {json.dumps(meta)};\n", encoding='utf-8')
    print(f'esc_{i}.js: listo ({p.stat().st_size / 1e6:.1f} MB). Suena sola en el escenario «{i}».')


def logo():
    p = ART / 'originales/logo.png'
    if not p.exists():
        fin('No encuentro art/originales/logo.png')
    im = Image.open(p).convert('RGBA')
    im = im.crop(im.getbbox())
    im.thumbnail((1200, 800), Image.Resampling.LANCZOS)
    im.save(ART / 'logo.webp', 'WEBP', quality=92, alpha_quality=100, method=5)
    print('art/logo.webp: listo.')


def solo(ids, escenarios):
    """Deja en el juego solo los luchadores y escenarios indicados, y quita el modo historia del menú."""
    if len(ids) < 2:
        fin('Hacen falta al menos dos luchadores.')
    for i in ids:
        if not (ART / i / f'{i}.js').exists():
            fin(f'«{i}» todavía no está montado.')
    for e in escenarios:
        if not (ART / 'stage' / f'{e}_hd.webp').exists():
            fin(f'El escenario «{e}» todavía no está montado.')
    se_quedan = {*ids, *(f'{i}_fx' for i in ids), 'fx', 'broncano', 'fontanero'}
    p, g = RAIZ / 'index.html', RAIZ / 'js/game.js'
    t, j = p.read_bytes().decode('utf-8'), g.read_bytes().decode('utf-8')
    t = re.sub(r'<script src="art/(\w+)/\1\.js[^\n]*\n', lambda m: m.group(0) if m.group(1) in se_quedan else '', t)
    t = re.sub(r'(<link rel="icon" href="art/)\w+(/portrait\.webp">)', rf'\g<1>{ids[0]}\2', t)
    if escenarios:
        j = re.sub(r'const STAGES = \[[^\]]*\]', 'const STAGES = [' + ', '.join(f"'{e}'" for e in escenarios) + ']', j)
    if 'data-mode="story"' in t:    # el menú va por posición: al quitar un botón hay que renumerarlo
        t = re.sub(r'[ \t]*<button data-mode="story"[^\n]*\n', '', t).replace('<button data-mode="cpu"', '<button data-mode="cpu" class="sel"')
        for a, b in (('if (this.menuSel === 3)', 'if (this.menuSel === 2)'), ("['story', 'cpu', '2p'][this.menuSel]", "['cpu', '2p'][this.menuSel]"),
                     ('(this.menuSel + (mi.down ? 1 : 3)) % 4', '(this.menuSel + (mi.down ? 1 : 2)) % 3')):
            if j.count(a) != 1:
                fin('js/game.js ha cambiado y no se puede ajustar el menú solo. No se ha tocado nada.')
            j = j.replace(a, b)
    p.write_bytes(t.encode('utf-8'))
    g.write_bytes(j.encode('utf-8'))
    print('Listo: solo ' + ', '.join(ids) + (' en ' + ', '.join(escenarios) if escenarios else '') + ', sin modo historia. No se ha borrado ningún dibujo.')


if __name__ == '__main__':
    a = sys.argv[1:]
    op = lambda n, d: int(a[a.index(n) + 1]) if n in a else d
    if a == ['logo']:
        logo()
        sys.exit()
    if len(a) < 2 or a[0] not in ('luchador', 'proyectil', 'escenario', 'musica', 'solo'):
        fin(__doc__)
    if a[0] == 'solo':
        k = a.index('--escenarios') if '--escenarios' in a else len(a)
        solo(a[1:k], a[k + 1:])
        sys.exit()
    i = limpio(a[1])
    if a[0] == 'luchador':
        luchador(i, op('--altura', 168))
    elif a[0] == 'proyectil':
        proyectil(i, op('--alto', 30))
    elif a[0] == 'escenario':
        escenario(i, '--recortar' in a)
    else:
        musica(i, a[a.index('--de') + 1] if '--de' in a else None)
