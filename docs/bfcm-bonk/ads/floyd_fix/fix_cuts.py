"""Fixed cut-outs -> ADS/assets/cut_fix/<name>.png (originals untouched). Real photo pixels only.
fill_tees: enclosed holes in the alpha (tees removed as 'white background') are filled; their pixels come
from the same studio photo (assets/<name>.jpg, registered to the cut). smooth_edge: removes stair-step /
frayed mask edges. underbill: cleans the ragged cut line under the bill."""
import os, sys
from reg import *
from scipy.ndimage import grey_opening, gaussian_filter1d
FIX = ADS + 'assets/cut_fix/'; os.makedirs(FIX, exist_ok=True)

def holes_of(a, thr=128):
    m = (a > thr).astype(np.uint8) * 255; h, w = m.shape
    pad = cv2.copyMakeBorder(255 - m, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=255)
    cv2.floodFill(pad, None, (0, 0), 0)
    return pad[1:-1, 1:-1] > 0

def fill_tees(c, n):
    s = load_src(n); M, inl = register(c, s)
    h, w = c.shape[:2]
    src = cv2.warpAffine(s, cv2.invertAffineTransform(M), (w, h), flags=cv2.INTER_CUBIC, borderValue=(255, 255, 255))[..., ::-1]
    hole = holes_of(c[..., 3])
    reg_ = cv2.dilate(hole.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))) > 0
    wgt = cv2.GaussianBlur(reg_.astype(np.float32), (0, 0), 2.0); wgt = np.maximum(wgt, hole.astype(np.float32))
    out = c.astype(np.float32)
    out[..., :3] = out[..., :3] * (1 - wgt[..., None]) + src.astype(np.float32) * wgt[..., None]
    out[..., 3] = np.maximum(out[..., 3], reg_.astype(np.float32) * 255 * (wgt > 0.01))
    out[..., 3][reg_] = 255
    print(n, 'tee pixels restored', int(hole.sum()), 'inliers', inl)
    return np.clip(out, 0, 255).astype(np.uint8)

def decontam(c, a_new):
    """edge pixels take the colour of the nearest solid hat pixel (no background halo)"""
    solid = (a_new > 0.97).astype(np.uint8)
    solid = cv2.erode(solid, np.ones((3, 3), np.uint8))
    band = (a_new > 0.003) & (solid == 0)
    near = cv2.dilate(band.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    ys, xs = np.where(near); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgb = np.ascontiguousarray(c[y0:y1, x0:x1, :3])
    msk = ((solid[y0:y1, x0:x1] == 0)).astype(np.uint8) * 255
    inp = cv2.inpaint(rgb, msk, 4, cv2.INPAINT_TELEA)
    out = c.copy(); sub = out[y0:y1, x0:x1, :3]
    b = band[y0:y1, x0:x1]; sub[b] = inp[b]
    return out

def smooth_edge(c, sigma=3.0, feather=1.1, rect=None):
    a = c[..., 3].astype(np.float32) / 255
    b = (a > 0.5).astype(np.float32)
    sm = (cv2.GaussianBlur(b, (0, 0), sigma) > 0.5).astype(np.float32)
    an = cv2.GaussianBlur(sm, (0, 0), feather)
    if rect is not None:
        x0, y0, x1, y1 = rect; keep = a.copy(); keep[y0:y1, x0:x1] = an[y0:y1, x0:x1]; an = keep
    out = decontam(c, an); out[..., 3] = np.clip(an * 255, 0, 255).astype(np.uint8)
    return out

def underbill(c, x0, x1, ytop, ybot, drop_light=None, win=161, sig=10):
    """per column, the first transparent row below ytop is the cut line under the bill: remove downward spikes
    (opening of the profile), smooth it, and rebuild a soft edge there."""
    a = c[..., 3].astype(np.float32) / 255
    if drop_light is not None:
        rgb = c[..., :3].astype(np.float32); lum = rgb.mean(2); sat = rgb.max(2) - rgb.min(2)
        z = np.zeros_like(a, bool); z[ytop:ybot, x0:x1] = True
        a[z & (lum > drop_light) & (sat < 40)] = 0
    prof = np.full(x1 - x0, ybot, np.float32)
    for i, x in enumerate(range(x0, x1)):
        col = a[ytop:ybot, x] < 0.5
        if col.any(): prof[i] = ytop + np.argmax(col)
    p2 = grey_opening(prof, size=win)
    p2 = gaussian_filter1d(p2, sig, mode='nearest')
    yy = np.arange(a.shape[0])[:, None].astype(np.float32)
    ramp = np.clip((p2[None, :] - yy) / 2.5 + 0.5, 0, 1)   # 1 above the line, 0 below, ~2.5px soft
    # blend the edit in from the sides so the bill tips are untouched
    side = np.ones(x1 - x0, np.float32); t = 40
    side[:t] = np.linspace(0, 1, t); side[-t:] = np.linspace(1, 0, t)
    an = a.copy()
    seg = an[ytop:ybot, x0:x1]
    newseg = np.minimum(np.where(yy[ytop:ybot] < p2[None, :] - 6, seg, 1.0), ramp[ytop:ybot]) 
    newseg = np.where(yy[ytop:ybot] < p2[None, :] - 6, seg, newseg)
    an[ytop:ybot, x0:x1] = seg * (1 - side) + newseg * side
    out = decontam(c, an); out[..., 3] = np.clip(an * 255, 0, 255).astype(np.uint8)
    return out

def save(n, c): Image.fromarray(c, 'RGBA').save(FIX + n + '.png'); print('wrote', FIX + n + '.png')

if __name__ == '__main__':
    todo = sys.argv[1:]
    if 'twilight-1' in todo: save('twilight-1', fill_tees(load_cut('twilight-1'), 'twilight-1'))
    if 'dunes-day-1' in todo: save('dunes-day-1', fill_tees(load_cut('dunes-day-1'), 'dunes-day-1'))
    if 'smoke-show-1' in todo: save('smoke-show-1', smooth_edge(fill_tees(load_cut('smoke-show-1'), 'smoke-show-1'), sigma=3.5))

def underbill2(c, x0, x1, ytop, ybot, drop=None, deg=4, soft=2.0, upper=False):
    """robust smooth arch through the cut line under the bill; everything below it goes transparent."""
    a = c[..., 3].astype(np.float32) / 255
    if drop is not None:
        dx0, dx1, dy0, thr = drop
        rgb = c[..., :3].astype(np.float32); lum = rgb.mean(2); sat = rgb.max(2) - rgb.min(2)
        z = np.zeros_like(a, bool); z[dy0:ybot, dx0:dx1] = True
        kill = z & (lum > thr) & (sat < 60)
        kill = cv2.dilate(kill.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        a[kill & z] = 0
    xs = np.arange(x0, x1); prof = np.full(len(xs), np.nan, np.float32)
    for i, x in enumerate(xs):
        col = a[ytop:ybot, x] < 0.5
        if col.any(): prof[i] = ytop + np.argmax(col)
    ok = ~np.isnan(prof); X = (xs - xs.mean()) / (xs.std())
    for _ in range(8):
        p = np.polyfit(X[ok], prof[ok], deg); fit = np.polyval(p, X)
        r = prof - fit; sd = max(2.0, np.nanstd(r[ok]))
        ok = ~np.isnan(prof) & ((r < 0.5 * sd) if upper else (np.abs(r) < 1.5 * sd))
    line = np.polyval(p, X)
    yy = np.arange(a.shape[0], dtype=np.float32)[:, None]
    keep = np.clip((line[None, :] - yy) / soft + 0.5, 0, 1)
    side = np.ones(len(xs), np.float32); t = 30
    side[:t] = np.linspace(0, 1, t); side[-t:] = np.linspace(1, 0, t)
    seg = a[:, x0:x1]
    cutseg = np.where(yy >= ytop, np.minimum(seg, keep), seg)
    a[:, x0:x1] = seg * (1 - side) + cutseg * side
    # soften any holes left by the light-pixel drop
    a = np.where((a < 1) & (a > 0), cv2.GaussianBlur(a, (0, 0), 1.0), a)
    out = decontam(c, a); out[..., 3] = np.clip(a * 255, 0, 255).astype(np.uint8)
    return out

if __name__ == '__main__':
    if 'pure-copy-0' in sys.argv[1:]: save('pure-copy-0', underbill2(load_cut('pure-copy-0'), 170, 1160, 720, 1043, upper=True))
    if 'cool-clutch-0' in sys.argv[1:]: save('cool-clutch-0', smooth_edge(underbill2(load_cut('cool-clutch-0'), 170, 1210, 720, 1002, drop=(280, 1100, 790, 120)), sigma=2.0, feather=1.4))
