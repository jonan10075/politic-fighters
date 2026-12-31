"""Mide la escala de cada animación comparando la cabeza con la de la guardia (plantilla).

La cabeza mide lo mismo en todas las poses, así que sirve de referencia para que el
personaje no cambie de tamaño entre animaciones (al saltar, agacharse, recibir...).
"""
import cv2
import numpy as np
from PIL import Image


def on_grey(img):
    """RGBA -> gris sobre fondo gris medio (para comparar sin depender del alfa)."""
    a = np.array(img).astype(np.float32)
    al = a[..., 3:4] / 255.0
    rgb = a[..., :3] * al + 128.0 * (1 - al)
    return cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_RGB2GRAY)


def head_template(img_small, target_h):
    """Recorta la cabeza (zona superior) del fotograma de guardia ya escalado."""
    a = np.array(img_small)[..., 3] > 0
    top_rows = a[:max(3, round(target_h * 0.05))]
    ys, xs = np.nonzero(top_rows)
    cx = int(np.mean(xs))
    hw = round(target_h * 0.11)
    hh = round(target_h * 0.17)
    x0 = max(0, cx - hw)
    crop = img_small.crop((x0, 0, min(img_small.width, cx + hw), hh))
    return on_grey(crop)


def best_scale(frame_crop, tmpl, k0, lo=0.65, hi=1.5, steps=60):
    """Escala k (píxeles finales por píxel original) que mejor encaja la plantilla de la cabeza.
    Devuelve (k, puntuación)."""
    src = on_grey(frame_crop)
    th, tw = tmpl.shape
    best = (k0, -1.0)
    for k in np.linspace(k0 * lo, k0 * hi, steps):
        h = max(th + 2, round(src.shape[0] * k))
        w = max(tw + 2, round(src.shape[1] * k))
        small = cv2.resize(src, (w, h), interpolation=cv2.INTER_AREA)
        region = small[:max(th + 2, int(h * 0.6))]  # la cabeza está en la parte de arriba
        if region.shape[0] < th or region.shape[1] < tw:
            continue
        r = cv2.matchTemplate(region, tmpl, cv2.TM_CCOEFF_NORMED)
        s = float(r.max())
        if s > best[1]:
            best = (float(k), s)
    return best


def anim_scale(frames_crops, tmpl, k0, min_score=0.45):
    """Escala de una animación: mediana de los fotogramas donde la cabeza se reconoce bien."""
    res = [best_scale(c, tmpl, k0) for c in frames_crops]
    top = max(s for _, s in res)
    good = [k for k, s in res if s >= max(min_score, top - 0.1)]
    if not good:
        good = [max(res, key=lambda r: r[1])[0]]
    return float(np.median(good)), res
