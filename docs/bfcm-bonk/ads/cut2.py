"""Real cut-outs from bonkgolf.com product photos, no AI and no model download.
Photoroom PNG/WebP photos already carry an alpha channel: crop to it. White-background JPGs: GrabCut from a rect
plus a white threshold (studio photos on pure white). Writes assets/cut/<handle>-<i>.png (RGBA, cropped).
Run: python cut2.py handle[:i] ..."""
import json, os, sys, io, urllib.request
import numpy as np, cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
DST = os.path.join(HERE, 'assets', 'cut'); os.makedirs(DST, exist_ok=True)
CAT = json.load(open(os.path.join(os.environ['SCRATCH'], 'dl', 'products.json')))['products']


def fetch(url):
    req = urllib.request.Request(url + ('&' if '?' in url else '?') + 'width=1600', headers={'User-Agent': 'Mozilla/5.0'})
    return Image.open(io.BytesIO(urllib.request.urlopen(req).read()))


def crop_alpha(im, pad=6):
    a = np.array(im)[..., 3]
    ys, xs = np.where(a > 10)
    if not len(ys): return None
    return im.crop((max(0, xs.min() - pad), max(0, ys.min() - pad), xs.max() + pad, ys.max() + pad))


def cut_white(im):
    img = cv2.cvtColor(np.array(im.convert('RGB')), cv2.COLOR_RGB2BGR)
    h, w = img.shape[:2]
    s = 900 / max(h, w); sm = cv2.resize(img, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
    # background = the median of the four corners (white or flat studio grey); foreground = far from it
    corners = np.concatenate([sm[:20, :20].reshape(-1, 3), sm[:20, -20:].reshape(-1, 3), sm[-20:, :20].reshape(-1, 3), sm[-20:, -20:].reshape(-1, 3)])
    bgc = np.median(corners, axis=0)
    dist = np.linalg.norm(sm.astype(np.float32) - bgc, axis=2)
    dist_full = None
    gray = np.where(dist < 14, 255, 0).astype(np.uint8)  # 255 = background-like
    nonwhite = (dist > 22).astype(np.uint8)
    ys, xs = np.where(nonwhite)
    rect = (max(0, xs.min() - 4), max(0, ys.min() - 4), min(sm.shape[1] - 1, xs.max() + 4) - max(0, xs.min() - 4), min(sm.shape[0] - 1, ys.max() + 4) - max(0, ys.min() - 4))
    mask = np.zeros(sm.shape[:2], np.uint8)
    bg, fg = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(sm, mask, rect, bg, fg, 5, cv2.GC_INIT_WITH_RECT)
    m = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    m[gray > 246] = 0
    n, lbl, stats, _ = cv2.connectedComponentsWithStats(m)
    if n > 1:
        keep = np.zeros_like(m); big = stats[1:, cv2.CC_STAT_AREA].max()
        for i in range(1, n):
            if stats[i, cv2.CC_STAT_AREA] > 0.02 * big: keep[lbl == i] = 255
        m = keep
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    # the soft studio floor shadow is neutral light grey: drop it, keep the hat, then refill enclosed holes (logo cells)
    mx = sm.max(axis=2).astype(np.int16); mn = sm.min(axis=2).astype(np.int16)
    neutral_light = ((mx - mn) < 14) & (mx > 150)
    m[neutral_light] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
    n, lbl, stats, _ = cv2.connectedComponentsWithStats(m)
    if n > 1:
        keep = np.zeros_like(m); big = stats[1:, cv2.CC_STAT_AREA].max()
        for i in range(1, n):
            if stats[i, cv2.CC_STAT_AREA] > 0.02 * big: keep[lbl == i] = 255
        m = keep
    ff = m.copy(); hh, ww = ff.shape
    flood = np.zeros((hh + 2, ww + 2), np.uint8)
    inv = cv2.bitwise_not(ff); cv2.floodFill(inv, flood, (0, 0), 0)   # inv now holds only the enclosed holes
    m = cv2.bitwise_or(m, inv)
    a = cv2.resize(m, (w, h), interpolation=cv2.INTER_LINEAR)
    a = cv2.erode(a, np.ones((5, 5), np.uint8))
    a = cv2.GaussianBlur(a, (5, 5), 1.2)
    # defringe: pull the background colour back out of the semi-transparent edge pixels
    af = a.astype(np.float32)[..., None] / 255.0
    rgb = img.astype(np.float32)
    edge = (af > 0.02) & (af < 0.98)
    fixed = np.clip((rgb - (1 - af) * bgc[None, None, :]) / np.maximum(af, 0.02), 0, 255)
    rgb = np.where(edge, fixed, rgb)
    rgba = cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_BGR2BGRA); rgba[..., 3] = a
    out = Image.fromarray(cv2.cvtColor(rgba, cv2.COLOR_BGRA2RGBA))
    return crop_alpha(out)


def main(keys):
    for k in keys:
        handle, _, i = k.partition(':'); i = int(i or 0)
        p = next(p for p in CAT if p['handle'] == handle)
        im = fetch(p['images'][i]['src'])
        a = np.array(im.convert('RGBA'))[..., 3]
        if (a < 250).mean() > 0.05:
            out = crop_alpha(im.convert('RGBA')); how = 'alpha'
        else:
            out = cut_white(im); how = 'white'
        name = f'{handle}-{i}.png'
        out.save(os.path.join(DST, name)); print(how, name, out.size)


if __name__ == '__main__':
    main(sys.argv[1:])
