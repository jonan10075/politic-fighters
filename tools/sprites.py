"""Convierte imágenes/GIF generados con IA en sprites de juego.

Uso:
  python sprites.py info  <imagen>                 -> tamaño, fotogramas, bbox
  python sprites.py frames <imagen> <carpeta> [--cols N] [--key]   -> separa fotogramas en PNG con alfa
  python sprites.py build <config.json>             -> hoja de sprites + JSON para el juego

Pasos de build por animación:
  1. Lee los fotogramas (PNG con alfa, o tira/rejilla de N columnas, o GIF).
  2. Quita el fondo si hace falta (color de las esquinas, relleno desde los bordes).
  3. Recorta, escala a la altura del personaje en el juego y alinea por los pies.
  4. Reduce a una paleta común del personaje para que los colores no parpadeen.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageSequence


# ---------------- lectura ----------------
def load_frames(path, cols=None, rows=1):
    im = Image.open(path)
    frames = []
    if getattr(im, 'is_animated', False):
        for fr in ImageSequence.Iterator(im):
            frames.append(fr.convert('RGBA'))
    else:
        im = im.convert('RGBA')
        if cols:
            w, h = im.size
            cw, ch = w / cols, h / rows
            for r in range(rows):
                for c in range(cols):
                    frames.append(im.crop((round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch))))
        else:
            frames.append(im)
    return frames


def key_background(img, tol=48):
    """Quita el fondo: todo lo conectado con el borde que sea transparente, del color del
    fondo o claro y sin color (blancos y grises con manchas o degradado). El relleno se
    detiene en el contorno oscuro del personaje, así la camisa blanca no se toca."""
    from scipy import ndimage
    a = np.array(img).astype(np.int32)
    rgb, alpha = a[..., :3], a[..., 3]
    opaque = alpha >= 128
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    ob = border[border[:, 3] >= 128][:, :3]
    if (~opaque).mean() > 0.3:
        return img  # ya viene sin fondo desde la generación: no se toca
    bg = np.median(ob, axis=0) if len(ob) else np.array([255, 255, 255])
    diff = np.abs(rgb - bg).sum(axis=2)
    sat = rgb.max(axis=2) - rgb.min(axis=2)
    lum = rgb.mean(axis=2)
    cand = (~opaque) | (diff < tol) | ((sat < 30) & (lum > 150))
    lab, _ = ndimage.label(cand)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    mask = np.isin(lab, edge[edge > 0])
    print('  AVISO: se ha tenido que quitar fondo en un fotograma', flush=True)
    a[mask, 3] = 0
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def clean_alpha(img, thr=128, keep=0.02):
    """Alfa binaria y fuera motas: solo quedan las piezas grandes del personaje."""
    from scipy import ndimage
    a = np.array(img)
    solid = a[..., 3] >= thr
    lab, n = ndimage.label(solid)
    if n > 1:
        sizes = ndimage.sum(solid, lab, range(1, n + 1))
        good = np.zeros(n + 1, bool)
        good[1:] = sizes >= sizes.max() * keep
        solid = good[lab]
    a[..., 3] = np.where(solid, 255, 0)
    return Image.fromarray(a, 'RGBA')


def bbox(img):
    a = np.array(img)[..., 3]
    ys, xs = np.nonzero(a)
    if len(xs) == 0:
        return None
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def heel_x(img):
    """X del talón trasero (píxel opaco más a la izquierda en la franja de los pies)."""
    a = np.array(img)[..., 3]
    x0, y0, x1, y1 = bbox(img)
    band = a[int(y1 - (y1 - y0) * 0.06):y1]
    ys, xs = np.nonzero(band)
    return float(xs.min()) if len(xs) else float(x0)


def anchor_x(img):
    """X estable del cuerpo: mediana de los píxeles opacos en la franja del torso."""
    a = np.array(img)[..., 3]
    b = bbox(img)
    x0, y0, x1, y1 = b
    hgt = y1 - y0
    band = a[int(y0 + hgt * 0.22):int(y0 + hgt * 0.5)]
    ys, xs = np.nonzero(band)
    if len(xs) == 0:
        return (x0 + x1) / 2
    return float(np.median(xs))


# ---------------- paleta ----------------
def build_palette(images, colors=40):
    """Paleta común a partir de varios fotogramas (solo píxeles opacos)."""
    px = []
    for im in images:
        a = np.array(im)
        px.append(a[a[..., 3] > 0][:, :3])
    px = np.concatenate(px)
    if len(px) > 200000:
        px = px[np.random.default_rng(1).choice(len(px), 200000, replace=False)]
    strip = Image.fromarray(px.reshape(1, -1, 3).astype(np.uint8), 'RGB')
    pal_img = strip.quantize(colors=colors, method=Image.Quantize.MEDIANCUT)
    return pal_img


def apply_palette(img, pal_img):
    a = np.array(img)
    rgb = Image.fromarray(a[..., :3], 'RGB').quantize(palette=pal_img, dither=Image.Dither.NONE).convert('RGB')
    out = np.array(rgb)
    return Image.fromarray(np.dstack([out, a[..., 3]]), 'RGBA')


# ---------------- build ----------------
def build(cfg_path):
    cfg_path = Path(cfg_path)
    cfg = json.loads(cfg_path.read_text(encoding='utf-8'))
    base = cfg_path.parent
    target_h = cfg['height']            # altura del personaje en píxeles del juego
    pad = 4
    anims = {}
    processed = {}
    ref_height = None
    for name, a in cfg['animations'].items():
        frames = load_frames(base / a['file'], a.get('cols'), a.get('rows', 1))
        if a.get('pick'):
            frames = [frames[i] for i in a['pick']]
        frames = [clean_alpha(key_background(f, a.get('tol', 48))) for f in frames]
        # escala: la altura del primer fotograma (en guardia) debe medir target_h
        ref = a.get('ref_frame', 0)
        rb = bbox(frames[ref])
        src_h = rb[3] - rb[1]
        scale_by = a.get('scale_by', cfg.get('scale_by', 'height'))
        if processed and scale_by == 'head':
            # misma escala que la guardia midiendo la cabeza (vale para saltos, agachados, golpes)
            from headscale import head_template, anim_scale
            if 'tmpl' not in cfg:
                first = next(iter(processed.values()))[0]['img']
                cfg['tmpl'] = head_template(first, target_h)
            crops = [f.crop(bbox(f)) for f in frames]
            scale, res = anim_scale(crops, cfg['tmpl'], target_h / src_h)
            print(f'  {name}: escala por cabeza {scale:.4f} (por altura sería {target_h / src_h:.4f}) '
                  f'acierto {max(s for _, s in res):.2f}', flush=True)
        elif scale_by == 'lying':
            # tumbado: la longitud del cuerpo en el suelo ~ su altura de pie
            lb = bbox(frames[a.get('lying_frame', -1)])
            scale = target_h * a.get('lying_len', 1.0) / (lb[2] - lb[0])
            print(f'  {name}: escala por cuerpo tumbado {scale:.4f}', flush=True)
        elif a.get('match'):
            # escala para que el fotograma de referencia mida lo mismo que un fotograma ya
            # procesado de otra animación (p. ej. patada baja agachada = agachado)
            m_anim, m_fr = a['match']
            goal_h = processed[m_anim][m_fr]['img'].height
            scale = goal_h / src_h
        else:
            scale = target_h * a.get('height_scale', 1.0) / src_h
        scale *= a.get('scale_mul', 1.0)  # ajuste fino a ojo si hace falta
        # Anclaje: 'torso' (el cuerpo no se desplaza) o 'heel' (el talón de atrás queda fijo).
        # En modo 'heel' se compensa con el fotograma de referencia para que todas las
        # animaciones coincidan con el torso al cambiar de una a otra.
        mode = a.get('anchor', 'torso')
        heel_off = anchor_x(frames[ref]) - heel_x(frames[ref]) if mode == 'heel' else 0
        out = []
        for f in frames:
            b = bbox(f)
            if b is None:
                continue
            ax = heel_x(f) + heel_off if mode == 'heel' else anchor_x(f)
            fy1 = b[3]
            crop = f.crop(b)
            w, h = crop.size
            nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
            small = crop.resize((nw, nh), Image.Resampling.LANCZOS)
            small = clean_alpha(small, 140)
            out.append({'img': small, 'ax': (ax - b[0]) * scale, 'foot': 0})
        processed[name] = out
        anims[name] = a
    # paleta común
    # Colores: por defecto se dejan tal como los da el generador (en bruto). Solo se reduce a una paleta
    # común si la configuración pide "quantize": true.
    pal = build_palette([fr['img'] for fr in sum(processed.values(), [])], cfg.get('colors', 40)) if cfg.get('quantize') else None
    # hoja de sprites en filas por animación
    rows = []
    sheet_w = 0
    for name, out in processed.items():
        rw = sum(fr['img'].width + pad for fr in out)
        rh = max(fr['img'].height for fr in out) + pad
        rows.append((name, out, rw, rh))
        sheet_w = max(sheet_w, rw)
    sheet_h = sum(r[3] for r in rows)
    sheet = Image.new('RGBA', (sheet_w, sheet_h), (0, 0, 0, 0))
    meta = {'height': target_h, 'animations': {}}
    y = 0
    for name, out, rw, rh in rows:
        x = 0
        fr_meta = []
        lift = anims[name].get('lift', {})  # px de juego que se eleva un fotograma (p. ej. galope en el aire)
        for k, fr in enumerate(out):
            im = apply_palette(fr['img'], pal) if pal else fr['img']
            sheet.paste(im, (x, y))
            fm = {'x': x, 'y': y, 'w': im.width, 'h': im.height,
                  'ax': round(fr['ax'], 1), 'ay': im.height + int(lift.get(str(k), 0))}
            # zona de golpe: franja más adelantada del dibujo (puño o pie extendido),
            # en coordenadas del juego: x hacia delante desde el ancla, y hacia arriba desde los pies
            al = np.array(im)[..., 3] > 0
            cols = np.nonzero(al.any(axis=0))[0]
            if len(cols):
                mx = cols.max()
                s = max(6, round(target_h * 0.13))
                rows_ = np.nonzero(al[:, max(0, mx - s):mx + 1].any(axis=1))[0]
                fm['front'] = [round(mx - s - fr['ax'], 1), round(mx + 1 - fr['ax'], 1),
                               int(im.height - rows_.max() - 1), int(im.height - rows_.min())]
            fr_meta.append(fm)
            x += im.width + pad
        a = anims[name]
        meta['animations'][name] = {'frames': fr_meta, 'durations': a.get('durations'),
                                    'loop': a.get('loop', False)}
        y += rh
    out_png = base / cfg['out']
    sheet.save(out_png)
    (base / cfg['out']).with_suffix('.json').write_text(json.dumps(meta, indent=1), encoding='utf-8')
    # También como JS para poder abrir el juego con doble clic (file:// no permite fetch de JSON)
    sid = cfg.get('id', Path(cfg['out']).stem)
    (base / cfg['out']).with_suffix('.js').write_text(
        f"window.SPRITES = window.SPRITES || {{}};\nSPRITES[{json.dumps(sid)}] = {json.dumps(meta)};\n", encoding='utf-8')
    print('ok', out_png, sheet.size, {k: len(v) for k, v in processed.items()})


def cmd_info(path):
    im = Image.open(path)
    n = getattr(im, 'n_frames', 1)
    print(path, im.size, im.mode, 'frames:', n, 'durations:',
          [fr.info.get('duration') for fr in ImageSequence.Iterator(im)] if n > 1 else '-')
    f = load_frames(path)[0]
    print('bbox frame0:', bbox(clean_alpha(key_background(f))))


def cmd_frames(path, outdir, cols=None, key=False):
    outdir = Path(outdir)
    outdir.mkdir(parents=True, exist_ok=True)
    for i, f in enumerate(load_frames(path, cols)):
        if key:
            f = key_background(f)
        f.save(outdir / f'f{i:02d}.png')
    print('frames saved to', outdir)


if __name__ == '__main__':
    c = sys.argv[1]
    if c == 'info':
        cmd_info(sys.argv[2])
    elif c == 'frames':
        cols = None
        if '--cols' in sys.argv:
            cols = int(sys.argv[sys.argv.index('--cols') + 1])
        cmd_frames(sys.argv[2], sys.argv[3], cols, '--key' in sys.argv)
    elif c == 'build':
        build(sys.argv[2])
